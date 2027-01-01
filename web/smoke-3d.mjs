import fs from "node:fs";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { encodeBlvl, TF_SOLID, TF_HAZARD, OBJ_PLAYER, OBJ_EXIT } from "./editor.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const wasmBytes = fs.readFileSync(path.join(__dirname, "lab3d.wasm"));

const { instance } = await WebAssembly.instantiate(wasmBytes, {});
const ex = instance.exports;
if (typeof ex.__wasm_call_ctors === "function") ex.__wasm_call_ctors();
assert.equal(ex.l3d_abi_version() >>> 0, 1);

const snapCap = 12650;
const meshCap = 20000;
const snapPtr = ex.blood_alloc(snapCap * 4, 16) >>> 0;
const meshPtr = ex.blood_alloc(meshCap * 4, 16) >>> 0;
const h = ex.l3d_init(1337, 0);
assert.ok(h !== 0n);

const summary = [];
for (const [mode, label] of [[0, "Terrain"], [1, "Voxel"], [2, "Extrude"], [3, "Prim"], [4, "Ruins"]]) {
  const tris = ex.l3d_set_mode(h, mode, 1337 + mode * 17, 0) >>> 0;
  assert.ok(tris > 50, `${label} expected > 50 tris, got ${tris}`);
  const len = ex.l3d_snapshot_len(h) >>> 0;
  assert.ok(len >= 12 && len <= snapCap, `${label} snap len out of range: ${len}`);
  ex.l3d_snapshot_ptr(h, snapPtr, snapCap);
  const u = new Uint32Array(ex.memory.buffer, snapPtr, len);
  const f = new Float32Array(ex.memory.buffer, snapPtr, len);
  assert.equal(u[0] >>> 0, 0x4d334431, "expected M3D1 magic");
  assert.equal(u[1] >>> 0, 1, "expected M3D1 ABI v1");
  const drawn = u[5] >>> 0;
  const naive = u[6] >>> 0;
  assert.ok(drawn > 10 && drawn <= tris, `${label} drawn ${drawn}/${tris}`);
  if (mode === 1) assert.ok(tris < naive, `Voxel must cull hidden faces (${tris} vs ${naive})`);
  for (let i = 0; i < drawn; i++) {
    const o = 12 + i * 7;
    assert.ok(Number.isFinite(f[o]) && Number.isFinite(f[o + 1]) && Number.isFinite(f[o + 2]) && Number.isFinite(f[o + 3]));
  }
  const mLen = ex.l3d_mesh_len(h) >>> 0;
  assert.ok(mLen > 10 && mLen <= meshCap, `${label} mesh len ${mLen}`);
  ex.l3d_mesh_ptr(h, meshPtr, meshCap);
  const mu = new Uint32Array(ex.memory.buffer, meshPtr, 2);
  assert.equal(mu[1] >>> 0, tris);
  summary.push(`${label}(${tris}t→${drawn}d)`);
}

// Cross-language parity check: JS editor.js encodeBlvl() -> pure Blood WASM l3d_load_blvl()!
const tiles = new Uint32Array(8 * 6);
const flags = new Uint8Array(8 * 6);
for (let x = 0; x < 8; x++) { tiles[x] = 1; flags[x] = TF_SOLID; }
tiles[2 * 8 + 3] = 2; flags[2 * 8 + 3] = TF_HAZARD;
const { bytes } = encodeBlvl(8, 6, 48, tiles, flags, [
  { kind: OBJ_PLAYER, x: 96, y: 144, w: 30, h: 44, param: 0 },
  { kind: OBJ_EXIT, x: 336, y: 240, w: 48, h: 48, param: 1 },
]);
const bPtr = ex.blood_alloc(bytes.length, 4) >>> 0;
new Uint8Array(ex.memory.buffer, bPtr, bytes.length).set(bytes);
const blvlTris = ex.l3d_load_blvl(h, bPtr, bytes.length) >>> 0;
assert.ok(blvlTris > 80, `expected BLVL extruded tris > 80, got ${blvlTris}`);
// Corrupt 1 byte -> WASM FNV-1a rejects!
const bad = bytes.slice(); bad[40] ^= 1;
new Uint8Array(ex.memory.buffer, bPtr, bad.length).set(bad);
assert.equal(ex.l3d_load_blvl(h, bPtr, bad.length) >>> 0, 0, "tampered BLVL must be rejected");
ex.blood_free(bPtr, bytes.length);

// Orbit + auto-rotate step check
assert.ok((ex.l3d_step(h, 16, 1) >>> 0) > 10);

// Fog3D toggle + live screen raycast + CSG voxel carve & block placement check
const hitPtr = ex.blood_alloc(10 * 4, 16) >>> 0;
ex.l3d_set_mode(h, 1, 42, 0);
assert.equal(ex.l3d_set_fog(h, 0) >>> 0, 0);
assert.equal(ex.l3d_set_fog(h, 1) >>> 0, 1);
const crcBefore = BigInt.asUintN(64, ex.l3d_checksum(h));
assert.equal(ex.l3d_raycast(h, 640, 360) >>> 0, 1, "expected center ray to hit voxel bunker");
ex.l3d_hit_ptr(h, hitPtr, 10);
const hu = new Uint32Array(ex.memory.buffer, hitPtr, 10);
assert.equal(hu[0] >>> 0, 1);
const carved = ex.l3d_sculpt_at(h, 640, 360, 185, 0) >>> 0;
assert.ok(carved > 0, `expected carved voxels > 0, got ${carved}`);
const crcAfter = BigInt.asUintN(64, ex.l3d_checksum(h));
assert.notEqual(crcAfter, crcBefore, "CSG carve must mutate mesh checksum");
ex.l3d_sculpt_at(h, 520, 300, 100, 1);

const cs = BigInt.asUintN(64, ex.l3d_checksum(h));
assert.equal(ex.l3d_destroy(h) >>> 0, 1);
ex.blood_free(hitPtr, 10 * 4);
ex.blood_free(meshPtr, meshCap * 4);

// Both camera paths must reconstruct byte-identical M3D1, even on direct pointer reads.
const cpu = ex.l3d_init(37, 0), gpu = ex.l3d_init(37, 0);
function snapshot(session) {
  const size = ex.l3d_snapshot_ptr(session, snapPtr, snapCap);
  assert.ok(size >= 12 && size <= snapCap);
  return new Uint32Array(ex.memory.buffer, snapPtr, size).slice();
}
for (const mode of [0,1,2,3,4]) {
  for (const session of [cpu,gpu]) ex.l3d_set_mode(session,mode,37,0);
  ex.l3d_set_camera(cpu,-500,550,1800);
  assert.equal(ex.l3d_gpu_set_camera(gpu,-500,550,1800),1);
  assert.equal(ex.l3d_checksum(gpu),ex.l3d_checksum(cpu));
  for (const dt of [0,8,16,33,500]) {
    ex.l3d_step(cpu,dt,1);
    assert.equal(ex.l3d_gpu_step(gpu,dt),1);
  }
  assert.deepEqual(snapshot(gpu),snapshot(cpu));
  ex.l3d_step(cpu,16,1);
  ex.l3d_gpu_step(gpu,16);
  assert.equal(ex.l3d_snapshot_len(gpu),ex.l3d_snapshot_len(cpu));
  assert.deepEqual(snapshot(gpu),snapshot(cpu));
}
// Exercise changes that can read or replace a deferred software frame.
const level = ex.blood_alloc(bytes.length,4);
new Uint8Array(ex.memory.buffer,level,bytes.length).set(bytes);
for (const session of [cpu,gpu]) {
  ex.l3d_set_mode(session,1,42,0);
  if (session === cpu) ex.l3d_step(session,16,1);
  else ex.l3d_gpu_step(session,16);
  assert.equal(ex.l3d_raycast(session,640,360),1);
  assert.ok(ex.l3d_sculpt_at(session,640,360,185,0)>0);
}
assert.deepEqual(snapshot(gpu),snapshot(cpu));
ex.l3d_step(cpu,16,1);
ex.l3d_gpu_step(gpu,16);
for (const session of [cpu,gpu]) assert.equal(ex.l3d_load_blvl(session,level,bytes.length),blvlTris);
assert.deepEqual(snapshot(gpu),snapshot(cpu));
ex.blood_free(level,bytes.length);
if (process.argv.includes("--bench")) {
  for (const session of [cpu,gpu]) ex.l3d_set_mode(session,0,37,0);
  for (const [label,step] of [["M3D1",()=>ex.l3d_step(cpu,16,1)],["GPU",()=>ex.l3d_gpu_step(gpu,16)]]) {
    const times=[];
    for (let i=0;i<11;i++) {
      const start=performance.now();
      for (let j=0;j<100;j++) step();
      if (i>=2) times.push(performance.now()-start);
    }
    console.log(label, times.sort((a,b)=>a-b)[4].toFixed(4),"ms / 100 camera updates");
  }
  assert.deepEqual(snapshot(gpu),snapshot(cpu));
}
ex.l3d_destroy(cpu);
ex.l3d_destroy(gpu);
ex.blood_free(snapPtr, snapCap * 4);
console.log(`LAB 3D SMOKE OK: M3D1 ABI v1 + ${summary.join(" · ")} + BLVL→3D(${blvlTris}t, FNV-1a OK) + Fog3D/Raycast/CSG(-${carved}v) (cs=${cs.toString(16).slice(0, 12)})`);
