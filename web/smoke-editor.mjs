import fs from "node:fs";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const wasmBytes = fs.readFileSync(path.join(__dirname, "engine_editor.wasm"));

const { instance } = await WebAssembly.instantiate(wasmBytes, {});
const ex = instance.exports;
if (typeof ex.__wasm_call_ctors === "function") ex.__wasm_call_ctors();
assert.equal(ex.ed_abi_version() >>> 0, 1);

const buiCap = 2048;
const m3dCap = 12650;
const buiPtr = ex.blood_alloc(buiCap * 4, 16) >>> 0;
const m3dPtr = ex.blood_alloc(m3dCap * 4, 16) >>> 0;
const metaPtr = ex.blood_alloc(16 * 4, 16) >>> 0;

const h = ex.ed_init(1337, 0);
assert.ok(h !== 0n);

// Verify BUI1 contains editor op codes 16..20 and M3D1 renders starter diorama
const buiLen = ex.ed_bui_len(h) >>> 0;
assert.ok(buiLen > 14 && buiLen <= buiCap, `unexpected BUI1 len ${buiLen}`);
ex.ed_bui_ptr(h, buiPtr, buiCap);
const bu = new Uint32Array(ex.memory.buffer, buiPtr, buiLen);
assert.equal(bu[0] >>> 0, 0x42554931, "expected BUI1 magic");
const ops = new Set();
for (let i = 0; i < (bu[3] >>> 0); i++) ops.add(bu[4 + i * 10] >>> 0);
for (const req of [16, 17, 18, 19, 20]) assert.ok(ops.has(req), `missing BUI1 op ${req}`);

const m3dLen = ex.ed_m3d_len(h) >>> 0;
assert.ok(m3dLen >= 12 && m3dLen <= m3dCap);
ex.ed_m3d_ptr(h, m3dPtr, m3dCap);
const mu = new Uint32Array(ex.memory.buffer, m3dPtr, m3dLen);
assert.equal(mu[0] >>> 0, 0x4d334431, "expected M3D1 magic");
const drawn0 = mu[5] >>> 0;
assert.ok(drawn0 > 120, `expected >120 drawn tris, got ${drawn0}`);

// Add node -> Undo -> Redo
const cs0 = BigInt.asUintN(64, ex.ed_checksum(h));
const sceneBefore = ex.ed_scene_checksum(h);
assert.equal(ex.ed_action(h, 10, 0) >>> 0, 8, "ADD_BOX should increase node count to 8");
assert.equal(ex.ed_action(h, 15, 0) >>> 0, 7, "UNDO should revert to 7");
assert.equal(ex.ed_scene_checksum(h), sceneBefore, "Undo restores document despite redo history");
assert.equal(ex.ed_action(h, 16, 0) >>> 0, 8, "REDO should restore 8");

// Play -> Step -> Stop restores bit-exact checksum
const prePlay = BigInt.asUintN(64, ex.ed_checksum(h));
ex.ed_action(h, 1, 0); // PLAY
assert.equal(ex.ed_step(h, 32) >>> 0, 1);
ex.ed_action(h, 1, 0); // STOP
assert.equal(BigInt.asUintN(64, ex.ed_checksum(h)), prePlay, "STOP must restore exact pre-Play state");

// Export BSCN v1 bytes -> tamper reject -> valid round-trip
const bLen = ex.ed_bscn_len(h) >>> 0;
assert.equal(bLen, 32 + 8 * 48);
const bPtr = ex.blood_alloc(bLen, 4) >>> 0;
ex.ed_bscn_ptr(h, bPtr, bLen);
const bCopy = new Uint8Array(ex.memory.buffer, bPtr, bLen).slice();
bCopy[40] ^= 1;
new Uint8Array(ex.memory.buffer, bPtr, bLen).set(bCopy);
assert.equal(ex.ed_load_bscn(h, bPtr, bLen) >>> 0, 0, "tampered BSCN must be rejected");
bCopy[40] ^= 1;
new Uint8Array(ex.memory.buffer, bPtr, bLen).set(bCopy);
assert.equal(ex.ed_load_bscn(h, bPtr, bLen) >>> 0, 8, "valid BSCN must load 8 nodes");

ex.ed_meta_ptr(h, metaPtr, 16);
const meta = new Uint32Array(ex.memory.buffer, metaPtr, 16);
assert.equal(meta[3] >>> 0, 8);
assert.equal(ex.ed_destroy(h) >>> 0, 1);
ex.blood_free(bPtr, bLen);
ex.blood_free(metaPtr, 16 * 4);
ex.blood_free(buiPtr, buiCap * 4);
ex.blood_free(m3dPtr, m3dCap * 4);
console.log(`STUDIO SMOKE OK: BUI1(${bu[3]} cmds, ops 16..20) + M3D1(${drawn0}d) + Undo/Redo + Play/Stop + BSCN(${bLen}B, FNV-1a OK) (cs=${cs0.toString(16).slice(0, 12)})`);
