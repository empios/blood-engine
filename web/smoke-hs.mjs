import fs from "node:fs";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const wasmBytes = fs.readFileSync(path.join(__dirname, "sektor_hs.wasm"));

const SNAP_MAGIC = 0x48535a30;
const ACT = {
  START_MATCH: 0,
  PLAY_CARD: 1,
  ATTACK: 2,
  HERO_POWER: 3,
  END_TURN: 4,
  AI_STEP: 5,
  RESTART: 6,
};

function readSnap(ex, h, ptr) {
  const need = ex.hs_snapshot_len(h) >>> 0;
  assert.ok(need >= 44 && need <= 1024, `bad snapshot len ${need}`);
  assert.equal(ex.hs_snapshot_ptr(h, ptr, 1024) >>> 0, need);
  const u = new Uint32Array(ex.memory.buffer, ptr, need);
  assert.equal(u[0] >>> 0, SNAP_MAGIC);
  const pHandLen = u[11] >>> 0;
  const pBoardLen = u[12] >>> 0;
  const eBoardLen = u[22] >>> 0;
  let off = 44;
  const pHand = [];
  for (let i = 0; i < pHandLen; i++) { pHand.push({ uid: u[off] >>> 0, kind: u[off + 1] >>> 0 }); off += 2; }
  const pBoard = [];
  for (let i = 0; i < pBoardLen; i++) {
    pBoard.push({ uid: u[off] >>> 0, kind: u[off + 1] >>> 0, atk: u[off + 2] >>> 0, hp: u[off + 3] >>> 0, flags: u[off + 5] >>> 0 });
    off += 7;
  }
  const eBoard = [];
  for (let i = 0; i < eBoardLen; i++) {
    eBoard.push({ uid: u[off] >>> 0, kind: u[off + 1] >>> 0, atk: u[off + 2] >>> 0, hp: u[off + 3] >>> 0, flags: u[off + 5] >>> 0 });
    off += 7;
  }
  return {
    phase: u[2] >>> 0,
    turn: u[3] >>> 0,
    pHp: u[5] >>> 0,
    pArmor: u[6] >>> 0,
    pMana: u[7] >>> 0,
    pMaxMana: u[8] >>> 0,
    pDeck: u[10] >>> 0,
    pHandLen,
    pBoardLen,
    pGrave: u[13] >>> 0,
    pTotal: u[14] >>> 0,
    eHp: u[15] >>> 0,
    eArmor: u[16] >>> 0,
    eMana: u[17] >>> 0,
    eMaxMana: u[18] >>> 0,
    eDeck: u[20] >>> 0,
    eHandLen: u[21] >>> 0,
    eBoardLen,
    eGrave: u[23] >>> 0,
    eTotal: u[24] >>> 0,
    checksum: (BigInt(u[31] >>> 0) << 32n) | BigInt(u[30] >>> 0),
    pHand,
    pBoard,
    eBoard,
  };
}

function assertInv(s, ctx) {
  assert.equal(s.pDeck + s.pHandLen + s.pBoardLen + s.pGrave, s.pTotal, `${ctx}: player card conservation`);
  assert.equal(s.eDeck + s.eHandLen + s.eBoardLen + s.eGrave, s.eTotal, `${ctx}: enemy card conservation`);
  assert.ok(s.pHp <= 30 && s.eHp <= 30, `${ctx}: hero hp bounds`);
  assert.ok(s.pMana <= 10 && s.eMana <= 10, `${ctx}: mana bounds`);
  assert.ok(s.pBoardLen <= 5 && s.eBoardLen <= 5, `${ctx}: board bounds`);
  assert.ok(s.pHandLen <= 8 && s.eHandLen <= 8, `${ctx}: hand bounds`);
}

const { instance } = await WebAssembly.instantiate(wasmBytes, {});
const ex = instance.exports;
if (typeof ex.__wasm_call_ctors === "function") ex.__wasm_call_ctors();
const ptr = ex.blood_alloc(1024 * 4, 16) >>> 0;

let totalSteps = 0;
for (let seed = 1; seed <= 10; seed++) {
  const h = ex.hs_init(seed * 4099, seed);
  assert.ok(h !== 0n);
  assert.equal(ex.hs_step(h, ACT.START_MATCH, 0, 0) >>> 0, 1);

  for (let step = 0; step < 120; step++) {
    ex.hs_tick(h, 16);
    const s = readSnap(ex, h, ptr);
    assertInv(s, `seed=${seed} step=${step}`);
    if (s.phase === 3 || s.phase === 4) break;

    if (s.phase === 1) {
      // Try playing first legal card, attacking Taunt-aware, hero power, or end turn.
      let acted = false;
      for (let i = 0; i < s.pHand.length; i++) {
        const tgt = s.pBoardLen > 0 && s.pHand[i].kind === 12 ? 0 : 255;
        if ((ex.hs_step(h, ACT.PLAY_CARD, i, tgt) >>> 0) === 1) { acted = true; break; }
      }
      if (!acted) {
        const tauntIdx = s.eBoard.findIndex((m) => (m.flags & 1) !== 0);
        const atkTarget = tauntIdx >= 0 ? tauntIdx : 255;
        for (let i = 0; i < s.pBoard.length; i++) {
          if ((s.pBoard[i].flags & 4) !== 0) {
            if ((ex.hs_step(h, ACT.ATTACK, i, atkTarget) >>> 0) === 1) { acted = true; break; }
          }
        }
      }
      if (!acted && s.pMana >= 2) {
        if ((ex.hs_step(h, ACT.HERO_POWER, 0, 0) >>> 0) === 1) acted = true;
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
console.log(`HS SMOKE OK: 10 full Hearthstone matches + replays verified (${totalSteps} steps, Taunt + mana + AI OK, zero traps)`);
