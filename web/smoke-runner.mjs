import fs from "node:fs";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const wasmBytes = fs.readFileSync(path.join(__dirname, "sector_runner.wasm"));

const { instance } = await WebAssembly.instantiate(wasmBytes, {});
const ex = instance.exports;
if (typeof ex.__wasm_call_ctors === "function") ex.__wasm_call_ctors();
assert.equal(ex.run_abi_version() >>> 0, 2);

const ptr = ex.blood_alloc(1536 * 4, 16) >>> 0;
const h = ex.run_init(1337, 0x52554e33);
assert.ok(h !== 0n);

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
assert.ok(need >= 440 && need <= 1536, `unexpected snap len ${need}`);
assert.equal(ex.run_snapshot_ptr(h, ptr, 1536) >>> 0, need);
const u = new Uint32Array(ex.memory.buffer, ptr, need);
const f = new Float32Array(ex.memory.buffer, ptr, need);
assert.equal(u[0] >>> 0, 0x52554e33);
assert.equal(u[1] >>> 0, 2);
assert.ok(Number.isFinite(f[7]) && Number.isFinite(f[8]));

// Verify raycasted flashlight polygon vertex count sits cleanly at end of snapshot.
let off = 30 + (u[4] * u[5]);
off += 1 + u[off] * 6;
off += 1 + u[off] * 4;
off += 1 + u[off] * 5;
const coneCount = u[off] >>> 0;
assert.equal(coneCount, 25, `expected 25 raycast cone vertices, got ${coneCount}`);
for (let k = 0; k < coneCount * 2; k++) {
  assert.ok(Number.isFinite(f[off + 1 + k]));
}

const finalCs = BigInt.asUintN(64, ex.run_checksum(h));
// Verify SaveBuf quick-load restores exact tick-120 checksum!
assert.notEqual(finalCs, savedCs);
assert.equal(ex.run_load(h) >>> 0, 1);
assert.equal(BigInt.asUintN(64, ex.run_checksum(h)), savedCs, "SaveBuf quick-load checksum mismatch");

// Full deterministic ReplayTape verification!
const rlen = ex.run_replay_begin(h) >>> 0;
assert.equal(rlen, 240);
for (let i = 0; i < rlen; i++) {
  assert.equal(ex.run_replay_step(h, i) >>> 0, 1);
}
assert.equal(BigInt.asUintN(64, ex.run_checksum(h)), finalCs, "Sector Runner replay checksum mismatch");
assert.equal(ex.run_destroy(h) >>> 0, 1);
ex.blood_free(ptr, 1536 * 4);
console.log(`RUNNER v3 SMOKE OK: 240 ticks + 25-ray shadows + SaveBuf F5/F9 + ReplayTape verified (cs=${finalCs.toString(16).slice(0, 12)})`);
