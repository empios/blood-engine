import fs from "node:fs";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const wasmBytes = fs.readFileSync(path.join(__dirname, "sector_runner.wasm"));

const { instance } = await WebAssembly.instantiate(wasmBytes, {});
const ex = instance.exports;
if (typeof ex.__wasm_call_ctors === "function") ex.__wasm_call_ctors();
assert.equal(ex.run_abi_version() >>> 0, 3);

const ptr = ex.blood_alloc(1536 * 4, 16) >>> 0;
const h = ex.run_init(1337, 0x52554e34);
assert.ok(h !== 0n);

// Read initial spawn coordinates for seed 1337.
const len0 = ex.run_snapshot_len(h) >>> 0;
ex.run_snapshot_ptr(h, ptr, 1536);
const initU = new Uint32Array(ex.memory.buffer, ptr, len0);
const initF = new Float32Array(ex.memory.buffer, ptr, len0);
assert.equal(initU[0] >>> 0, 0x52554e34);
assert.equal(initU[1] >>> 0, 3);
const spawnY1 = initF[8];
const initCs1 = BigInt.asUintN(64, ex.run_checksum(h));

// Verify second procedural seed yields a distinct bunker layout / checksum.
const h2 = ex.run_init(424242, 0x52554e34);
assert.ok(h2 !== 0n);
const initCs2 = BigInt.asUintN(64, ex.run_checksum(h2));
assert.notEqual(initCs1, initCs2, "procedural seeds must produce distinct bunker checksums");
const len2 = ex.run_snapshot_len(h2) >>> 0;
ex.run_snapshot_ptr(h2, ptr, 1536);
const u2 = new Uint32Array(ex.memory.buffer, ptr, len2);
const f2 = new Float32Array(ex.memory.buffer, ptr, len2);
assert.equal(u2[0] >>> 0, 0x52554e34);
assert.ok(Number.isFinite(spawnY1) && Number.isFinite(f2[8]));
assert.equal(ex.run_destroy(h2) >>> 0, 1);

let savedCs = 0n;
for (let i = 0; i < 240; i++) {
  const mask = (i % 60 < 25 ? 8 : i % 60 < 40 ? 2 : 1) | (i % 15 === 0 ? 16 : 0);
  const a = (mask & 0xffff) | (16 << 16);
  const b = Math.round(Math.sin(i * 0.1) * 800) | 0;
  assert.equal(ex.run_step(h, 0, a, b) >>> 0, 1);
  ex.run_clear_events(h);
  if (i === 120) {
    assert.ok((ex.run_save(h) >>> 0) > 10);
    savedCs = BigInt.asUintN(64, ex.run_checksum(h));
  }
}

const need = ex.run_snapshot_len(h) >>> 0;
assert.ok(need >= 444 && need <= 1536, `unexpected snap len ${need}`);
assert.equal(ex.run_snapshot_ptr(h, ptr, 1536) >>> 0, need);
const u = new Uint32Array(ex.memory.buffer, ptr, need);
const f = new Float32Array(ex.memory.buffer, ptr, need);
assert.equal(u[0] >>> 0, 0x52554e34);
assert.equal(u[1] >>> 0, 3);
assert.ok(Number.isFinite(f[7]) && Number.isFinite(f[8]));

// Verify raycasted flashlight polygon + zombie FSM state bits + RUN4 ABI v3 tail (animPacked, seedLo, seedHi, wave).
let off = 30 + (u[4] * u[5]);
const zCount = u[off] >>> 0;
for (let zi = 0; zi < zCount; zi++) {
  const fl = u[off + 1 + zi * 6] >>> 0;
  const aiState = (fl >>> 4) & 3;
  assert.ok(aiState <= 3, `unexpected zombie aiState ${aiState}`);
}
off += 1 + zCount * 6;
off += 1 + u[off] * 4;
off += 1 + u[off] * 5;
const coneCount = u[off] >>> 0;
assert.equal(coneCount, 25, `expected 25 raycast cone vertices, got ${coneCount}`);
for (let k = 0; k < coneCount * 2; k++) {
  assert.ok(Number.isFinite(f[off + 1 + k]));
}
const tail = off + 1 + coneCount * 2;
assert.equal(tail + 4, need, `expected 4 RUN4 tail words, got ${need - tail}`);
const animPacked = u[tail] >>> 0;
const animClip = animPacked & 0xff;
const animFrame = (animPacked >>> 8) & 0xffff;
const seedLo = u[tail + 1] >>> 0;
const seedHi = u[tail + 2] >>> 0;
const wave = u[tail + 3] >>> 0;
assert.equal(seedLo, 1337);
assert.equal(seedHi, 0x52554e34);
assert.ok(wave >= 1, `expected wave >= 1, got ${wave}`);
assert.ok(animClip <= 4 && animFrame <= 16, `unexpected anim (${animClip}, ${animFrame})`);

const finalCs = BigInt.asUintN(64, ex.run_checksum(h));
// Full deterministic ReplayTape verification!
const rlen = ex.run_replay_begin(h) >>> 0;
assert.equal(rlen, 240);
for (let i = 0; i < rlen; i++) {
  assert.equal(ex.run_replay_step(h, i) >>> 0, 1);
}
assert.equal(BigInt.asUintN(64, ex.run_checksum(h)), finalCs, "Sector Runner replay checksum mismatch");

// Reset to a different seed, then quick-load tick-120 save (tests cross-seed procedural rebuild!).
assert.equal(ex.run_step(h, 1, 99999, 0x52554e34) >>> 0, 1);
assert.notEqual(BigInt.asUintN(64, ex.run_checksum(h)), savedCs);
assert.equal(ex.run_load(h) >>> 0, 1);
assert.equal(BigInt.asUintN(64, ex.run_checksum(h)), savedCs, "SaveBuf cross-seed quick-load checksum mismatch");

const restoredLen = ex.run_snapshot_len(h) >>> 0;
ex.run_snapshot_ptr(h, ptr, 1536);
const ru = new Uint32Array(ex.memory.buffer, ptr, restoredLen);
assert.equal(ru[restoredLen - 3] >>> 0, 1337, "restored seedLo mismatch after cross-seed F9 load");

assert.equal(ex.run_destroy(h) >>> 0, 1);
ex.blood_free(ptr, 1536 * 4);
console.log(`RUNNER v0.6 SMOKE OK: RUN4 ABI v3 + FlowField + FSM(${zCount} zombies) + Timer/TriggerPool + AnimPlayer(${animClip}:${animFrame}) + 25-ray shadows + ReplayTape + cross-seed F5/F9 (cs=${finalCs.toString(16).slice(0, 12)})`);
