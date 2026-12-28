import fs from "node:fs";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const wasmBytes = fs.readFileSync(path.join(__dirname, "sektor_hs.wasm"));

const SNAP_MAGIC = 0x42534c34; // "BSL4"
const ACT = {
  START_MATCH: 0,
  PLAY_CARD: 1,
  ATTACK: 2,
  USE_PROTOCOL: 3,
  END_TURN: 4,
  AI_STEP: 5,
  RESTART: 6,
  MOVE_UNIT: 7,
  OVERDRIVE: 8,
};

function readSnap(ex, h, ptr) {
  const need = ex.hs_snapshot_len(h) >>> 0;
  assert.ok(need >= 145 && need <= 1024, `bad snapshot len ${need}`);
  assert.equal(ex.hs_snapshot_ptr(h, ptr, 1024) >>> 0, need);
  const u = new Uint32Array(ex.memory.buffer, ptr, need);
  assert.equal(u[0] >>> 0, SNAP_MAGIC);
  assert.equal(u[1] >>> 0, 2);

  const tiles = [];
  for (let c = 0; c < 5; c++) {
    const w = u[44 + c] >>> 0;
    tiles.push({ bio: w & 0xf, fire: (w >>> 4) & 0xf, dropKind: (w >>> 8) & 0xff });
  }
  const readLane = (start) => {
    const arr = [];
    for (let c = 0; c < 5; c++) {
      const b = start + c * 8;
      const flags = u[b + 7] & 0xff;
      arr.push({
        col: c,
        uid: u[b] >>> 0,
        kind: u[b + 1] >>> 0,
        atk: u[b + 2] >>> 0,
        hp: u[b + 3] >>> 0,
        inf: u[b + 6] >>> 0,
        present: (flags & 1) !== 0,
        isBarrier: (flags & 2) !== 0,
        canAct: (flags & 16) !== 0,
      });
    }
    return arr;
  };
  const pLane = readLane(64);
  const eLane = readLane(104);
  const logCount = u[144] >>> 0;
  const handLen = u[21] >>> 0;
  const offHand = 145 + logCount * 3;
  const pHand = [];
  for (let i = 0; i < handLen; i++) {
    pHand.push({ uid: u[offHand + i * 2] >>> 0, kind: u[offHand + i * 2 + 1] >>> 0 });
  }
  return {
    phase: u[2] >>> 0,
    turn: u[3] >>> 0,
    pHp: u[5] >>> 0,
    ap: u[7] >>> 0,
    reserveAp: u[8] >>> 0,
    overload: u[9] >>> 0,
    lockedAp: u[10] >>> 0,
    protocolUsed: u[11] === 1,
    noise: u[13] >>> 0,
    breach: u[14] >>> 0,
    eHp: u[15] >>> 0,
    deckLen: u[20] >>> 0,
    handLen,
    graveLen: u[22] >>> 0,
    totalCards: u[23] >>> 0,
    boardCards: u[24] >>> 0,
    checksum: (BigInt(u[31] >>> 0) << 32n) | BigInt(u[30] >>> 0),
    previewValid: u[49] >>> 0,
    tiles,
    pLane,
    eLane,
    pHand,
    logCount,
  };
}

function assertInv(s, ctx) {
  assert.equal(s.deckLen + s.handLen + s.boardCards + s.graveLen, s.totalCards, `${ctx}: card conservation`);
  assert.ok(s.pHp <= 30 && s.eHp <= 30, `${ctx}: hero hp bounds`);
  assert.ok(s.ap <= 10 && s.reserveAp <= 2 && s.overload <= 4 && s.lockedAp <= 4, `${ctx}: AP/overload bounds`);
  assert.ok(s.noise <= 10 && s.breach <= 10, `${ctx}: noise/breach bounds`);
  assert.ok(s.handLen <= 8 && s.logCount <= 8, `${ctx}: hand/log bounds`);
  for (let c = 0; c < 5; c++) {
    assert.ok(!(s.tiles[c].bio > 0 && s.tiles[c].fire > 0), `${ctx}: col ${c} bio*fire==0`);
    assert.ok(s.pLane[c].inf <= 3 && s.eLane[c].inf <= 3, `${ctx}: inf bounds`);
    if (s.pLane[c].present) assert.ok(s.pLane[c].hp > 0);
    if (s.eLane[c].present) assert.ok(s.eLane[c].hp > 0);
  }
}

const { instance } = await WebAssembly.instantiate(wasmBytes, {});
const ex = instance.exports;
if (typeof ex.__wasm_call_ctors === "function") ex.__wasm_call_ctors();
assert.equal(ex.hs_abi_version() >>> 0, 2);
const ptr = ex.blood_alloc(1024 * 4, 16) >>> 0;

let totalSteps = 0;
for (let seed = 1; seed <= 12; seed++) {
  const h = ex.hs_init(seed * 4099, 0x42534c34);
  assert.ok(h !== 0n);
  assert.equal(ex.hs_step(h, ACT.START_MATCH, 0, 0) >>> 0, 1);

  for (let step = 0; step < 140; step++) {
    ex.hs_tick(h, 16);
    const s = readSnap(ex, h, ptr);
    assertInv(s, `seed=${seed} step=${step}`);
    if (s.phase === 3 || s.phase === 4) break;

    if (s.phase === 1) {
      let acted = false;
      // Verify hs_preview runs cleanly without mutating checksum.
      const csBefore = BigInt.asUintN(64, ex.hs_checksum(h));
      ex.hs_preview(h, 1, 0, 2);
      assert.equal(BigInt.asUintN(64, ex.hs_checksum(h)), csBefore);
      ex.hs_preview(h, 0, 0, 0);

      for (let i = 0; i < s.pHand.length && !acted; i++) {
        for (let c = 0; c < 5; c++) {
          if ((ex.hs_step(h, ACT.PLAY_CARD, i, c) >>> 0) === 1) { acted = true; break; }
        }
      }
      if (!acted) {
        for (let c = 0; c < 5; c++) {
          if (s.pLane[c].present && s.pLane[c].canAct) {
            if ((ex.hs_step(h, ACT.ATTACK, c, 0) >>> 0) === 1) { acted = true; break; }
          }
        }
      }
      if (!acted && !s.protocolUsed && s.ap >= 2) {
        if ((ex.hs_step(h, ACT.USE_PROTOCOL, 255, 0) >>> 0) === 1) acted = true;
      }
      if (!acted && seed % 3 === 0 && s.overload < 2 && s.turn <= 2) {
        if ((ex.hs_step(h, ACT.OVERDRIVE, 0, 0) >>> 0) === 1) acted = true;
      }
      if (!acted) {
        assert.equal(ex.hs_step(h, ACT.END_TURN, 0, 0) >>> 0, 1);
      }
    } else if (s.phase === 2) {
      assert.equal(ex.hs_step(h, ACT.AI_STEP, 0, 0) >>> 0, 1);
    }
    ex.hs_clear_events(h);
    totalSteps += 1;
  }

  const finalCs = BigInt.asUintN(64, ex.hs_checksum(h));
  const finalSnap = readSnap(ex, h, ptr);
  assertInv(finalSnap, `seed=${seed} final`);
  assert.equal(finalSnap.checksum, finalCs);

  // Full deterministic replay check inside WASM.
  const rlen = ex.hs_replay_begin(h) >>> 0;
  assert.ok(rlen > 0);
  for (let i = 0; i < rlen; i++) {
    assert.equal(ex.hs_replay_step(h, i) >>> 0, 1);
    ex.hs_tick(h, 16);
  }
  assert.equal(BigInt.asUintN(64, ex.hs_checksum(h)), finalCs, `replay mismatch seed=${seed}`);
  assert.equal(ex.hs_destroy(h) >>> 0, 1);
}

ex.blood_free(ptr, 1024 * 4);
console.log(`BSL4 SMOKE OK: 12 matches + replays verified (${totalSteps} steps, bio*fire==0, preview pure, zero traps)`);
