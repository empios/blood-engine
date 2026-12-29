// Host viewport for blood-engine pure software 3D pipeline (M3D1 ABI v1 in web/lab3d.wasm).
// Zero WebGL, zero bundlers, zero external dependencies — pure Canvas 2D painter rasterizer.

const M3D_MAGIC = 0x4d334431; // "M3D1"
const SNAP_CAP = 12650;
const MESH_CAP = 20000;
const MODE_NAMES = ["Teren FBM", "Woksele 3D", "Ekstruzja 2D→3D", "Prymitywy", "Ruiny + Flora", "Mapa BLVL"];

function rgbaHex(c) {
  const r = (c >>> 24) & 0xff;
  const g = (c >>> 16) & 0xff;
  const b = (c >>> 8) & 0xff;
  return `rgb(${r},${g},${b})`;
}

class Lab3dHost {
  constructor() {
    this.canvas = document.getElementById("canvas-3d");
    this.ctx = this.canvas.getContext("2d");
    this.statWasm = document.getElementById("stat-wasm");
    this.statVerts = document.getElementById("stat-verts");
    this.statTris = document.getElementById("stat-tris");
    this.statDrawn = document.getElementById("stat-drawn");
    this.statSeed = document.getElementById("stat-seed");
    this.statCrc = document.getElementById("stat-crc");
    this.statusEl = document.getElementById("l3d-status");
    this.btnWire = document.getElementById("btn-wire");
    this.btnSpin = document.getElementById("btn-spin");
    this.rngHeight = document.getElementById("rng-height");
    this.rngOct = document.getElementById("rng-oct");
    this.fileBlvl = document.getElementById("file-blvl");

    this.mode = 0;
    this.seed = 1337;
    this.yaw = 0.65;
    this.pitch = 0.56;
    this.dist = 23.0;
    this.wireframe = true;
    this.autoRotate = true;
    this.dragging = false;
    this.lastX = 0;
    this.lastY = 0;
    this.lastTs = 0;
    this.snap = null;
  }

  async init() {
    this._bindEvents();
    const [wasmRes, infoRes] = await Promise.all([
      fetch("./lab3d.wasm"),
      fetch("./lab3d-build-info.json").catch(() => null),
    ]);
    if (!wasmRes.ok) throw new Error(`HTTP ${wasmRes.status}`);
    if (infoRes && infoRes.ok) {
      const bi = await infoRes.json();
      this.statWasm.textContent = `${(bi.rawBytes / 1024).toFixed(1)} KiB / ${(bi.gzipBytes / 1024).toFixed(1)} KiB gz`;
    }
    const { instance } = await WebAssembly.instantiate(await wasmRes.arrayBuffer(), {});
    this.ex = instance.exports;
    if (typeof this.ex.__wasm_call_ctors === "function") this.ex.__wasm_call_ctors();
    if ((this.ex.l3d_abi_version() >>> 0) !== 1) throw new Error("ABI mismatch (expected M3D1 v1)");

    this.snapPtr = this.ex.blood_alloc(SNAP_CAP * 4, 16) >>> 0;
    this.meshPtr = this.ex.blood_alloc(MESH_CAP * 4, 16) >>> 0;
    this.handle = this.ex.l3d_init(this.seed >>> 0, 0);
    this._refresh();
    this.lastTs = performance.now();
    requestAnimationFrame((t) => this._loop(t));
  }

  _setMode(mode, newSeed = this.seed) {
    this.mode = mode;
    this.seed = newSeed >>> 0;
    if (mode === 0) { this.dist = 23.0; this.pitch = 0.56; }
    else if (mode === 1) { this.dist = 17.5; this.pitch = 0.52; }
    else if (mode === 2) { this.dist = 22.0; this.pitch = 0.68; }
    else if (mode === 4) { this.dist = 17.0; this.pitch = 0.44; }
    else { this.dist = 14.5; this.pitch = 0.45; }
    document.querySelectorAll(".l3d-mode-btn").forEach((b) => {
      b.setAttribute("aria-pressed", String(Number(b.dataset.mode) === mode));
    });
    this.ex.l3d_set_mode(this.handle, mode, this.seed, 0);
    this.ex.l3d_set_param(this.handle, Number(this.rngHeight.value), Number(this.rngOct.value));
    this.ex.l3d_set_camera(this.handle, Math.round(this.yaw * 1000) | 0, Math.round(this.pitch * 1000) | 0, Math.round(this.dist * 100));
    this._refresh();
    this.statusEl.textContent = `Tryb: ${MODE_NAMES[mode]} · seed ${this.seed}`;
  }

  _pushCamera() {
    if (!this.ex || !this.handle) return;
    this.ex.l3d_set_camera(
      this.handle,
      Math.round(this.yaw * 1000) | 0,
      Math.round(this.pitch * 1000) | 0,
      Math.round(this.dist * 100)
    );
    this._refresh();
  }

  async _importBlvl(file) {
    if (!file || !this.ex || !this.handle) return;
    const bytes = new Uint8Array(await file.arrayBuffer());
    const ptr = this.ex.blood_alloc(bytes.length, 4) >>> 0;
    try {
      new Uint8Array(this.ex.memory.buffer, ptr, bytes.length).set(bytes);
      const tris = this.ex.l3d_load_blvl(this.handle, ptr, bytes.length) >>> 0;
      if (tris === 0) {
        this.statusEl.textContent = `Błąd: odrzucono ${file.name} (zły nagłówek BLVL lub FNV-1a).`;
        return;
      }
      this.mode = 5;
      this.dist = 28.0;
      this.pitch = 0.62;
      document.querySelectorAll(".l3d-mode-btn").forEach((b) => b.setAttribute("aria-pressed", "false"));
      this._refresh();
      this.statusEl.textContent = `Zaimportowano ${file.name} → ${tris} trójkątów 3D (FNV-1a OK).`;
    } finally {
      this.ex.blood_free(ptr, bytes.length);
    }
  }

  _exportObj() {
    if (!this.ex || !this.handle) return;
    const len = this.ex.l3d_mesh_len(this.handle) >>> 0;
    if (len < 2 || len > MESH_CAP) return;
    this.ex.l3d_mesh_ptr(this.handle, this.meshPtr, MESH_CAP);
    const u = new Uint32Array(this.ex.memory.buffer, this.meshPtr, len);
    const f = new Float32Array(this.ex.memory.buffer, this.meshPtr, len);
    const vc = u[0] >>> 0;
    const tc = u[1] >>> 0;
    const lines = [
      `# Exported from blood-engine lab-3d (mode=${MODE_NAMES[this.mode]}, seed=${this.seed})`,
      `o blood_mesh_${this.mode}_${this.seed}`,
    ];
    let off = 2;
    for (let i = 0; i < vc; i++) {
      lines.push(`v ${f[off].toFixed(4)} ${f[off + 1].toFixed(4)} ${f[off + 2].toFixed(4)}`);
      off += 3;
    }
    for (let t = 0; t < tc; t++) {
      lines.push(`f ${(u[off] >>> 0) + 1} ${(u[off + 1] >>> 0) + 1} ${(u[off + 2] >>> 0) + 1}`);
      off += 3;
    }
    const blob = new Blob([lines.join("\n") + "\n"], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `blood3d-${this.mode}-${this.seed}.obj`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    this.statusEl.textContent = `Wyeksportowano .obj (${vc} wierzchołków, ${tc} trójkątów).`;
  }

  _bindEvents() {
    document.querySelectorAll(".l3d-mode-btn").forEach((b) => {
      b.addEventListener("click", () => this._setMode(Number(b.dataset.mode)));
    });
    document.getElementById("btn-blvl").addEventListener("click", () => this.fileBlvl.click());
    this.fileBlvl.addEventListener("change", async () => {
      await this._importBlvl(this.fileBlvl.files?.[0]);
      this.fileBlvl.value = "";
    });
    document.getElementById("btn-seed").addEventListener("click", () => {
      this._setMode(this.mode === 5 ? 0 : this.mode, (Math.random() * 0xffffffff) >>> 0);
    });
    this.btnWire.addEventListener("click", () => {
      this.wireframe = !this.wireframe;
      this.btnWire.setAttribute("aria-pressed", String(this.wireframe));
    });
    this.btnSpin.addEventListener("click", () => {
      this.autoRotate = !this.autoRotate;
      this.btnSpin.setAttribute("aria-pressed", String(this.autoRotate));
    });
    document.getElementById("btn-obj").addEventListener("click", () => this._exportObj());
    const onParam = () => {
      if (!this.ex || !this.handle) return;
      this.ex.l3d_set_param(this.handle, Number(this.rngHeight.value), Number(this.rngOct.value));
      this._refresh();
    };
    this.rngHeight.addEventListener("input", onParam);
    this.rngOct.addEventListener("input", onParam);

    this.canvas.addEventListener("pointerdown", (e) => {
      this.dragging = true;
      this.autoRotate = false;
      this.btnSpin.setAttribute("aria-pressed", "false");
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.canvas.setPointerCapture?.(e.pointerId);
    });
    this.canvas.addEventListener("pointermove", (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.yaw -= dx * 0.008;
      this.pitch = Math.max(0.12, Math.min(1.32, this.pitch + dy * 0.007));
      this._pushCamera();
    });
    window.addEventListener("pointerup", () => { this.dragging = false; });
    this.canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.dist = Math.max(6.0, Math.min(50.0, this.dist + e.deltaY * 0.015));
      this._pushCamera();
    }, { passive: false });

    window.addEventListener("keydown", (e) => {
      if (e.key === "1") this._setMode(0);
      else if (e.key === "2") this._setMode(1);
      else if (e.key === "3") this._setMode(2);
      else if (e.key === "4") this._setMode(3);
      else if (e.key === "5") this._setMode(4);
      else if (e.key === "r" || e.key === "R") this._setMode(this.mode === 5 ? 0 : this.mode, (Math.random() * 0xffffffff) >>> 0);
      else if (e.key === "w" || e.key === "W") this.btnWire.click();
      else if (e.key === "a" || e.key === "A") this.btnSpin.click();
    });
  }

  _refresh() {
    const len = this.ex.l3d_snapshot_len(this.handle) >>> 0;
    if (len < 12 || len > SNAP_CAP) return;
    this.ex.l3d_snapshot_ptr(this.handle, this.snapPtr, SNAP_CAP);
    const u = new Uint32Array(this.ex.memory.buffer, this.snapPtr, len);
    const f = new Float32Array(this.ex.memory.buffer, this.snapPtr, len);
    if ((u[0] >>> 0) !== M3D_MAGIC) return;

    const verts = u[3] >>> 0;
    const tris = u[4] >>> 0;
    const drawn = u[5] >>> 0;
    const naive = u[6] >>> 0;
    const crc = (BigInt(u[10] >>> 0) << 32n) | BigInt(u[9] >>> 0);

    this.snap = { verts, tris, drawn, naive, crc, u, f };
    const saved = naive > tris ? ` (−${Math.round((1 - tris / naive) * 100)}% HF)` : "";
    this.statVerts.textContent = String(verts);
    this.statTris.textContent = `${tris}${saved}`;
    this.statDrawn.textContent = `${drawn} / ${tris}`;
    this.statSeed.textContent = String(this.seed);
    this.statCrc.textContent = crc.toString(16).padStart(16, "0").slice(0, 10);
  }

  _render() {
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    const bg = ctx.createRadialGradient(W * 0.5, H * 0.36, 40, W * 0.5, H * 0.5, W * 0.65);
    bg.addColorStop(0, "#121e1a");
    bg.addColorStop(1, "#060a08");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle tactical horizon reticle
    ctx.strokeStyle = "rgba(154, 184, 168, 0.06)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, H * 0.5 + 0.5); ctx.lineTo(W, H * 0.5 + 0.5);
    ctx.moveTo(W * 0.5 + 0.5, 0); ctx.lineTo(W * 0.5 + 0.5, H);
    ctx.stroke();

    const s = this.snap;
    if (!s) return;
    const { f, u, drawn } = s;
    ctx.lineJoin = "round";
    for (let i = 0; i < drawn; i++) {
      const o = 12 + i * 7;
      ctx.beginPath();
      ctx.moveTo(f[o], f[o + 1]);
      ctx.lineTo(f[o + 2], f[o + 3]);
      ctx.lineTo(f[o + 4], f[o + 5]);
      ctx.closePath();
      const fill = rgbaHex(u[o + 6] >>> 0);
      ctx.fillStyle = fill;
      ctx.fill();
      if (this.wireframe) {
        ctx.strokeStyle = "rgba(10, 16, 13, 0.45)";
        ctx.lineWidth = 0.75;
        ctx.stroke();
      }
    }

    // Minimalist HUD corner label inside canvas
    ctx.font = '700 12px "Chakra Petch", sans-serif';
    ctx.fillStyle = "#e2a03f";
    ctx.fillText(`TRYB: ${MODE_NAMES[this.mode].toUpperCase()}`, 18, 28);
    ctx.font = '600 11px "Kode Mono", monospace';
    ctx.fillStyle = "#9aa898";
    ctx.fillText("PURE BLOOD M3D1 SOFTWARE PIPELINE · ZERO WEBGL · PAINTER SORT + LAMBERT", 18, 46);
  }

  _loop(ts) {
    const dtMs = Math.min(33, Math.max(8, Math.round(ts - this.lastTs)));
    this.lastTs = ts;
    if (this.ex && this.handle && this.autoRotate && !this.dragging) {
      this.yaw = (this.yaw + dtMs * 0.00042) % (Math.PI * 2);
      this.ex.l3d_step(this.handle, dtMs, 1);
      this._refresh();
    }
    this._render();
    requestAnimationFrame((t) => this._loop(t));
  }
}

new Lab3dHost().init().catch((err) => {
  const el = document.getElementById("l3d-status");
  if (el) el.textContent = `Błąd ładowania lab3d.wasm: ${err.message}`;
  console.error(err);
});
