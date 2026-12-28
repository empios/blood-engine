import fs from "node:fs";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const wasmPath = path.join(__dirname, "blood_engine.wasm");
const wasmBytes = fs.readFileSync(wasmPath);

const SNAP_MAGIC = 0x424c4f44;
const ACT = {
  START_RUN: 0,
  PLAY_CARD: 1,
  END_TURN: 2,
  RESOLVE_ENEMY: 3,
  PICK_REWARD: 4,
  SKIP_REWARD: 5,
  RESTART: 6,
};

function readSnapshot(ex, handle, ptr) {
  const need = ex.be_snapshot_len(handle) >>> 0;
  assert.ok(need >= 56 && need <= 1024, `unexpected snapshot length: ${need}`);
  const written = ex.be_snapshot_ptr(handle, ptr, 1024) >>> 0;
  assert.equal(written, need);
  const u = new Uint32Array(ex.memory.buffer, ptr, need);
  assert.equal(u[0] >>> 0, SNAP_MAGIC, "snapshot magic mismatch");
  return {
    phase: u[2] >>> 0,
    encounter: u[3] >>> 0,
    turn: u[4] >>> 0,
    hp: u[6] >>> 0,
    maxHp: u[7] >>> 0,
    sanity: u[8] >>> 0,
    maxSanity: u[9] >>> 0,
    energy: u[10] >>> 0,
    maxEnergy: u[11] >>> 0,
    enemyHp: u[17] >>> 0,
    deckLen: u[29] >>> 0,
    discardLen: u[30] >>> 0,
    exiledLen: u[31] >>> 0,
    handLen: u[32] >>> 0,
    rewardLen: u[33] >>> 0,
    totalCards: u[34] >>> 0,
    checksum: (BigInt(u[41] >>> 0) << 32n) | BigInt(u[40] >>> 0),
  };
}

function assertInvariants(s, ctx) {
  const pileSum = s.deckLen + s.handLen + s.discardLen + s.exiledLen;
  assert.equal(pileSum, s.totalCards, `${ctx}: card conservation broken (${pileSum} != ${s.totalCards})`);
  assert.ok(s.hp <= 40, `${ctx}: hp out of range ${s.hp}`);
  assert.ok(s.sanity <= 30, `${ctx}: sanity out of range ${s.sanity}`);
  assert.ok(s.energy <= 6, `${ctx}: energy out of range ${s.energy}`);
  assert.ok(s.handLen <= 7, `${ctx}: handLen out of range ${s.handLen}`);
}

const { instance } = await WebAssembly.instantiate(wasmBytes, {});
const ex = instance.exports;
if (typeof ex.__wasm_call_ctors === "function") ex.__wasm_call_ctors();

assert.equal(ex.be_abi_version() >>> 0, 1, "ABI version mismatch");
const snapPtr = ex.blood_alloc(1024 * 4, 16) >>> 0;
assert.ok(snapPtr > 0, "blood_alloc failed");

// 1. Run 12 deterministic/pseudo-random matches + verify zero traps, invariants, and replay checksum equality.
let totalSteps = 0;
let totalReplays = 0;
for (let seed = 1; seed <= 12; seed++) {
  const h = ex.be_init(seed * 1337, seed);
  assert.ok(h !== 0n, "be_init returned 0");
  assert.equal(ex.be_phase(h) >>> 0, 0);

  // Illegal move on Title must be rejected without changing checksum.
  const csBefore = ex.be_checksum(h);
  assert.equal(ex.be_step(h, ACT.PLAY_CARD, 0, 0) >>> 0, 0);
  assert.equal(ex.be_checksum(h), csBefore);

  assert.equal(ex.be_step(h, ACT.START_RUN, 0, 0) >>> 0, 1);

  let prng = (seed * 2654435761) >>> 0;
  const nextRand = () => {
    prng = (Math.imul(prng, 1664525) + 1013904223) >>> 0;
    return prng;
  };

  for (let step = 0; step < 90; step++) {
    ex.be_tick(h, 16);
    const snap = readSnapshot(ex, h, snapPtr);
    assertInvariants(snap, `seed=${seed} step=${step}`);
    if (snap.phase === 4 || snap.phase === 5) break;

    if (snap.phase === 1) {
      if (snap.handLen > 0 && nextRand() % 3 !== 0) {
        const idx = nextRand() % snap.handLen;
        const csPrev = ex.be_checksum(h);
        const rc = ex.be_step(h, ACT.PLAY_CARD, idx, 0) >>> 0;
        if (rc === 0) assert.equal(ex.be_checksum(h), csPrev, "rejected move mutated checksum");
      } else {
        assert.equal(ex.be_step(h, ACT.END_TURN, 0, 0) >>> 0, 1);
      }
    } else if (snap.phase === 2) {
      // Reject PlayCard during EnemyTurn.
      const csEnemy = ex.be_checksum(h);
      assert.equal(ex.be_step(h, ACT.PLAY_CARD, 0, 0) >>> 0, 0);
      assert.equal(ex.be_checksum(h), csEnemy);
      assert.equal(ex.be_step(h, ACT.RESOLVE_ENEMY, 0, 0) >>> 0, 1);
    } else if (snap.phase === 3) {
      const choice = nextRand() % 4;
      if (choice < 3) assert.equal(ex.be_step(h, ACT.PICK_REWARD, choice, 0) >>> 0, 1);
      else assert.equal(ex.be_step(h, ACT.SKIP_REWARD, 0, 0) >>> 0, 1);
    }
    ex.be_clear_events(h);
    totalSteps += 1;
  }

  const finalCs = BigInt.asUintN(64, ex.be_checksum(h));
  const finalSnap = readSnapshot(ex, h, snapPtr);
  assertInvariants(finalSnap, `seed=${seed} final`);
  assert.equal(finalSnap.checksum, finalCs, "snapshot checksum disagrees with be_checksum");

  // Full deterministic replay check inside WASM.
  const replayLen = ex.be_replay_begin(h) >>> 0;
  assert.ok(replayLen > 0, "empty replay log");
  for (let i = 0; i < replayLen; i++) {
    const r = ex.be_replay_step(h, i) >>> 0;
    assert.equal(r, 1, `replay step ${i} failed on seed=${seed}`);
    ex.be_tick(h, 16);
    const rs = readSnapshot(ex, h, snapPtr);
    assertInvariants(rs, `seed=${seed} replay=${i}`);
  }
  const replayCs = BigInt.asUintN(64, ex.be_checksum(h));
  assert.equal(replayCs, finalCs, `replay checksum mismatch on seed=${seed}`);
  totalReplays += 1;

  // Cross-session determinism check: fresh instance with same seed & identical moves.
  assert.equal(ex.be_destroy(h) >>> 0, 1);
}

// 2. Two independent sessions with the same seed and action sequence must produce identical checksums.
const a = ex.be_init(987654, 0);
const b = ex.be_init(987654, 0);
const seq = [
  [ACT.START_RUN, 0],
  [ACT.PLAY_CARD, 0],
  [ACT.PLAY_CARD, 0],
  [ACT.END_TURN, 0],
  [ACT.RESOLVE_ENEMY, 0],
  [ACT.PLAY_CARD, 0],
];
for (const [k, arg] of seq) {
  const ra = ex.be_step(a, k, arg, 0) >>> 0;
  const rb = ex.be_step(b, k, arg, 0) >>> 0;
  assert.equal(ra, rb);
  assert.equal(ex.be_checksum(a), ex.be_checksum(b));
}
ex.be_destroy(a);
ex.be_destroy(b);
ex.blood_free(snapPtr, 1024 * 4);

console.log(`SMOKE OK: ${totalReplays} matches + full replays verified (${totalSteps} game steps, cross-session determinism OK, zero traps)`);
