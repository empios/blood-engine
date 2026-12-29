import fs from "node:fs";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const wasmBytes = fs.readFileSync(path.join(__dirname, "physics_lab.wasm"));

const { instance } = await WebAssembly.instantiate(wasmBytes, {});
const ex = instance.exports;
if (typeof ex.__wasm_call_ctors === "function") ex.__wasm_call_ctors();
assert.equal(ex.phy_abi_version() >>> 0, 1);

const snapPtr = ex.blood_alloc(1536 * 4, 16) >>> 0;
const uiPtr = ex.blood_alloc(256 * 4, 16) >>> 0;
const h = ex.phy_init(1337, 0x50485931);
assert.ok(h !== 0n);

// Step 90 frames: settle, run right, jump, double-jump, fire swept plasma bolt, spawn prop!
for (let i = 0; i < 90; i++) {
  let mask = 0;
  if (i >= 15 && i < 65) mask |= 2; // right
  if (i === 20 || i === 32) mask |= 4; // jump + double jump
  if (i === 40 || i === 60) mask |= 8; // swept bolt
  if (i === 50) mask |= 16; // spawn crate/orb
  const a = (mask & 0xffff) | (16 << 16);
  assert.equal(ex.phy_step(h, 0, a, 0) >>> 0, 1);
  ex.phy_clear_events(h);
}

const need = ex.phy_snapshot_len(h) >>> 0;
assert.ok(need >= 30 && need <= 1536, `unexpected snap len ${need}`);
ex.phy_snapshot_ptr(h, snapPtr, 1536);
const u = new Uint32Array(ex.memory.buffer, snapPtr, need);
const f = new Float32Array(ex.memory.buffer, snapPtr, need);
assert.equal(u[0] >>> 0, 0x50485931);
assert.equal(u[1] >>> 0, 1);
const bakedCount = u[4] >>> 0;
assert.equal(bakedCount, 43, `expected 43 greedy-baked static boxes (down from 130 tiles), got ${bakedCount}`);
assert.ok(Number.isFinite(f[9]) && Number.isFinite(f[10]) && Number.isFinite(f[14]) && Number.isFinite(f[15]));

// Toggle real Blood engine_ui.menu Pause Menu -> verify BUI1 draw buffer!
assert.equal(ex.phy_menu_toggle(h) >>> 0, 1);
const uiLen = ex.phy_ui_len(h) >>> 0;
assert.ok(uiLen > 16 && uiLen <= 256, `unexpected BUI1 len ${uiLen}`);
ex.phy_ui_ptr(h, uiPtr, 256);
const bu = new Uint32Array(ex.memory.buffer, uiPtr, uiLen);
assert.equal(bu[0] >>> 0, 0x42554931, "expected BUI1 magic");
assert.equal(bu[1] >>> 0, 1, "expected BUI1 ABI v1");
assert.ok((bu[3] >>> 0) >= 10, `expected >= 10 UI draw commands, got ${bu[3]}`);

// Navigate Down 3x -> Enter -> enters Settings menu (mode 2)!
ex.phy_menu_key(h, 2);
ex.phy_menu_key(h, 2);
ex.phy_menu_key(h, 2);
assert.equal(ex.phy_menu_key(h, 5) >>> 0, 2);

// Verify Settings BUI1 emits interactive SliderTrack (op 11) and adjust via KEY_RIGHT/KEY_LEFT + pointer!
const sLen = ex.phy_ui_len(h) >>> 0;
ex.phy_ui_ptr(h, uiPtr, 256);
const sbu = new Uint32Array(ex.memory.buffer, uiPtr, sLen);
const sbf = new Float32Array(ex.memory.buffer, uiPtr, sLen);
const sCount = sbu[3] >>> 0;
let slider = null;
for (let i = 0; i < sCount; i++) {
  const o = 4 + i * 10;
  if ((sbu[o] >>> 0) === 11) {
    slider = { x: sbf[o + 1], y: sbf[o + 2], w: sbf[o + 3], h: sbf[o + 4], val: sbf[o + 7] };
    break;
  }
}
assert.ok(slider, "expected BUI1 SliderTrack (op 11) in Settings menu");
assert.ok(Math.abs(slider.val - 0.75) < 0.02, `expected initial volume ~0.75, got ${slider.val}`);

// Focus first interactive widget (Slider), press Right twice (+10%), verify snapshot tail volumePct == 85!
ex.phy_menu_key(h, 2);
ex.phy_menu_key(h, 8);
ex.phy_menu_key(h, 8);
const s2Need = ex.phy_snapshot_len(h) >>> 0;
ex.phy_snapshot_ptr(h, snapPtr, 1536);
const s2u = new Uint32Array(ex.memory.buffer, snapPtr, s2Need);
assert.equal(s2u[s2Need - 1] >>> 0, 85, `expected volumePct 85 after 2x KEY_RIGHT, got ${s2u[s2Need - 1]}`);

// Pointer drag slider to ~25% and release
const dragX = Math.round(slider.x + slider.w * 0.25);
const dragY = Math.round(slider.y + slider.h * 0.5);
ex.phy_menu_pointer(h, dragX, dragY, 1);
ex.phy_menu_pointer(h, dragX, dragY, 0);
const s3Need = ex.phy_snapshot_len(h) >>> 0;
ex.phy_snapshot_ptr(h, snapPtr, 1536);
const s3u = new Uint32Array(ex.memory.buffer, snapPtr, s3Need);
const draggedPct = s3u[s3Need - 1] >>> 0;
assert.ok(draggedPct >= 20 && draggedPct <= 30, `expected volumePct ~25 after pointer drag, got ${draggedPct}`);

// Escape -> Pause (1) -> Escape -> Closed (0)!
assert.equal(ex.phy_menu_key(h, 6) >>> 0, 1);
assert.equal(ex.phy_menu_key(h, 6) >>> 0, 0);

const cs = BigInt.asUintN(64, ex.phy_checksum(h));
assert.equal(ex.phy_destroy(h) >>> 0, 1);
ex.blood_free(snapPtr, 1536 * 4);
ex.blood_free(uiPtr, 256 * 4);
console.log(`PHYSICS LAB SMOKE OK: PHY1 ABI v1 + greedy bake(${bakedCount}) + PhysicsWorld2D + swept bolts + ParticleSystem2D + CameraRig + BUI1 Menu(${bu[3]} cmds, Slider 75%->85%->${draggedPct}%) (cs=${cs.toString(16).slice(0, 12)})`);
