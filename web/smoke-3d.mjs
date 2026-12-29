import fs from "node:fs";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";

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
for (const [mode, label] of [[0, "Terrain"], [1, "Voxel"], [2, "Extrude"], [3, "Prim"]]) {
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

// Orbit + auto-rotate step check
assert.ok((ex.l3d_step(h, 16, 1) >>> 0) > 10);
const cs = BigInt.asUintN(64, ex.l3d_checksum(h));
assert.equal(ex.l3d_destroy(h) >>> 0, 1);
ex.blood_free(snapPtr, snapCap * 4);
ex.blood_free(meshPtr, meshCap * 4);
console.log(`LAB 3D SMOKE OK: M3D1 ABI v1 + ${summary.join(" · ")} (cs=${cs.toString(16).slice(0, 12)})`);
