import { RenderDevice } from "./webgl2.js";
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
    this.statHit = document.getElementById("stat-hit");
    this.statSeed = document.getElementById("stat-seed");
    this.statCrc = document.getElementById("stat-crc");
    this.statusEl = document.getElementById("l3d-status");
    this.btnWire = document.getElementById("btn-wire");
    this.btnFog = document.getElementById("btn-fog");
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
    this.fogEnabled = true;
    this.autoRotate = true;
    this.dragging = false;
    this.downX = 0;
    this.downY = 0;
    this.lastX = 0;
    this.lastY = 0;
    this.hoverX = -1;
    this.hoverY = -1;
    this.lastRayTs = 0;
    this.lastHit = null;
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
    this.hitPtr = this.ex.blood_alloc(10 * 4, 16) >>> 0;
    this.handle = this.ex.l3d_init(this.seed >>> 0, 0);
    if (new URLSearchParams(location.search).get("renderer") === "webgl2" && this.ex.l3d_gpu_step && this.ex.l3d_gpu_set_camera && this.ex.l3d_gpu_mesh) {
      try {
        this.gpu = new RenderDevice();
        this.gpuPtr = this.ex.blood_alloc(16 * 4, 16) >>> 0;
        window.addEventListener("pagehide", e => {
          if (!e.persisted) this.gpu?.dispose();
        });
      } catch (error) { console.warn(error); }
    }
    this._refresh();
    this.lastTs = performance.now();
    requestAnimationFrame((t) => this._loop(t));
  }

  _canvasPoint(e) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = Math.max(0, Math.min(this.canvas.width - 1, Math.round(((e.clientX - rect.left) / rect.width) * this.canvas.width)));
    const sy = Math.max(0, Math.min(this.canvas.height - 1, Math.round(((e.clientY - rect.top) / rect.height) * this.canvas.height)));
    return { sx, sy };
  }

  _readHit() {
    this.ex.l3d_hit_ptr(this.handle, this.hitPtr, 10);
    const u = new Uint32Array(this.ex.memory.buffer, this.hitPtr, 10);
    const f = new Float32Array(this.ex.memory.buffer, this.hitPtr, 10);
    if ((u[0] >>> 0) === 0) {
      this.lastHit = null;
      this.statHit.textContent = "—";
      return null;
    }
    const hit = { dist: f[1], tri: u[2] >>> 0, px: f[3], py: f[4], pz: f[5], nx: f[6], ny: f[7], nz: f[8], carves: u[9] >>> 0 };
    this.lastHit = hit;
    this.statHit.textContent = `${hit.dist.toFixed(1)}m #${hit.tri}`;
    return hit;
  }

  _setMode(mode, newSeed = this.seed) {
    this.mode = mode;
    this.seed = newSeed >>> 0;
    this.lastHit = null;
    this.statHit.textContent = "—";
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
    const extra = mode === 1 ? " · klik = krater CSG, Shift+klik = blok" : "";
    this.statusEl.textContent = `Tryb: ${MODE_NAMES[mode]} · seed ${this.seed}${extra}`;
  }

  _pushCamera() {
    if (!this.ex || !this.handle) return;
    const fast = this.gpu?.ready && this.snap;
    const update = fast ? this.ex.l3d_gpu_set_camera : this.ex.l3d_set_camera;
    update(
      this.handle,
      Math.round(this.yaw * 1000) | 0,
      Math.round(this.pitch * 1000) | 0,
      Math.round(this.dist * 100)
    );
    if (fast) this.pendingProjection = true;
    else this._refresh();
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
    this.btnFog.addEventListener("click", () => {
      this.fogEnabled = !this.fogEnabled;
      this.btnFog.setAttribute("aria-pressed", String(this.fogEnabled));
      if (this.ex && this.handle) {
        this.ex.l3d_set_fog(this.handle, this.fogEnabled ? 1 : 0);
        this._refresh();
      }
      this.statusEl.textContent = `Mgła odległościowa Fog3D: ${this.fogEnabled ? "WŁĄCZONA" : "WYŁĄCZONA"}.`;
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
      this.downX = e.clientX;
      this.downY = e.clientY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.canvas.setPointerCapture?.(e.pointerId);
    });
    this.canvas.addEventListener("pointermove", (e) => {
      const pt = this._canvasPoint(e);
      this.hoverX = pt.sx;
      this.hoverY = pt.sy;
      if (this.dragging) {
        const dx = e.clientX - this.lastX;
        const dy = e.clientY - this.lastY;
        if (Math.hypot(e.clientX - this.downX, e.clientY - this.downY) > 5) {
          this.autoRotate = false;
          this.btnSpin.setAttribute("aria-pressed", "false");
        }
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        this.yaw -= dx * 0.008;
        this.pitch = Math.max(0.12, Math.min(1.32, this.pitch + dy * 0.007));
        this._pushCamera();
      } else if (this.ex && this.handle) {
        const now = performance.now();
        if (now - this.lastRayTs >= 32) {
          this.lastRayTs = now;
          this.ex.l3d_raycast(this.handle, pt.sx, pt.sy);
          this._readHit();
        }
      }
    });
    this.canvas.addEventListener("pointerleave", () => {
      this.hoverX = -1;
      this.hoverY = -1;
      this.lastHit = null;
      this.statHit.textContent = "—";
    });
    this.canvas.addEventListener("pointerup", (e) => {
      if (!this.dragging) return;
      this.dragging = false;
      const moved = Math.hypot(e.clientX - this.downX, e.clientY - this.downY);
      if (moved <= 5 && this.ex && this.handle) {
        const pt = this._canvasPoint(e);
        if (this.mode === 1) {
          this.autoRotate = false;
          this.btnSpin.setAttribute("aria-pressed", "false");
          const changed = this.ex.l3d_sculpt_at(this.handle, pt.sx, pt.sy, 185, e.shiftKey ? 1 : 0) >>> 0;
          const hit = this._readHit();
          this._refresh();
          if (changed > 0) {
            this.statusEl.textContent = e.shiftKey
              ? `Dodano blok bursztynowy (edycja #${hit ? hit.carves : "?"}).`
              : `Wycięto krater CSG (−${changed} wokseli, edycja #${hit ? hit.carves : "?"}).`;
          } else {
            this.statusEl.textContent = "Brak trafienia w siatkę wokseli — kliknij bezpośrednio na blok.";
          }
        } else {
          this.ex.l3d_raycast(this.handle, pt.sx, pt.sy);
          const hit = this._readHit();
          if (hit) {
            this.statusEl.textContent = `Raycast #${hit.tri}: (${hit.px.toFixed(1)}, ${hit.py.toFixed(1)}, ${hit.pz.toFixed(1)}) · d=${hit.dist.toFixed(1)}m`;
          }
        }
      }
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
      else if (e.key === "f" || e.key === "F") this.btnFog.click();
      else if (e.key === "a" || e.key === "A") this.btnSpin.click();
    });
  }

  _refresh() {
    this.snap = null;
    const len = this.ex.l3d_snapshot_len(this.handle) >>> 0;
    if (len < 12 || len > SNAP_CAP) return;
    this.ex.l3d_snapshot_ptr(this.handle, this.snapPtr, SNAP_CAP);
    const u = new Uint32Array(this.ex.memory.buffer, this.snapPtr, len);
    const f = new Float32Array(this.ex.memory.buffer, this.snapPtr, len);
    if (u[0] !== M3D_MAGIC || u[1] !== 1 || len !== 12 + 7 * u[5]) return;

    const verts = u[3] >>> 0;
    const tris = u[4] >>> 0;
    const drawn = u[5] >>> 0;
    const naive = u[6] >>> 0;
    const crc = (BigInt(u[10] >>> 0) << 32n) | BigInt(u[9] >>> 0);
    const flags = u[11] >>> 0;

    this.pendingProjection = false;
    this.snap = { verts, tris, drawn, naive, crc, flags, u, f };
    const saved = naive > tris ? ` (−${Math.round((1 - tris / naive) * 100)}% HF)` : "";
    this.statVerts.textContent = String(verts);
    this.statTris.textContent = `${tris}${saved}`;
    this.statDrawn.textContent = `${drawn} / ${tris}`;
    this.statSeed.textContent = String(this.seed);
    this.statCrc.textContent = crc.toString(16).padStart(16, "0").slice(0, 10);
  }

  _gpuFrame(s, width, height) {
    const device = this.gpu;
    if (!device) return false;
    try {
      if (!device.begin(width, height, Math.min(2, window.devicePixelRatio || 1))) return false;
      const ex = this.ex;
      if (device.key !== s.crc) {
        const words = 3 + s.tris * 12;
        const ptr = ex.blood_alloc(words * 4, 16) >>> 0;
        try {
          if (ex.l3d_gpu_mesh(this.handle, ptr, words) !== words) throw Error("G3D1 length");
          device.upload(new Uint32Array(ex.memory.buffer, ptr, words), s.crc);
        } finally { ex.blood_free(ptr, words * 4); }
      }
      if (ex.l3d_gpu_camera(this.handle, this.gpuPtr, 16)) {
        device.draw(new Float32Array(ex.memory.buffer, this.gpuPtr, 16), this.fogEnabled, this.wireframe);
      }
      if (device.gl.isContextLost()) return false;
      this.ctx.drawImage(device.canvas, 0, 0, width, height);
      return true;
    } catch (error) {
      console.warn("WebGL2 → Canvas", error);
      device.dispose();
      this.gpu = null;
      return false;
    }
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

    if (!this.snap) return;
    const gpuActive = this._gpuFrame(this.snap, W, H);
    if (!gpuActive && this.pendingProjection) this._refresh();
    const s = this.snap;
    if (!s) return;
    if (gpuActive) this.statDrawn.textContent = this.gpu.stats.triangles + " GPU";
    else this.statDrawn.textContent = s.drawn + " / " + s.tris;
    const { drawn } = s;
    if (!gpuActive && s.u.buffer !== this.ex.memory.buffer) {
      s.u = new Uint32Array(this.ex.memory.buffer, this.snapPtr, 12 + drawn * 7);
      s.f = new Float32Array(this.ex.memory.buffer, this.snapPtr, s.u.length);
    }
    const { u, f } = s;
    ctx.lineJoin = "round";
    for (let i = 0; !gpuActive && i < drawn; i++) {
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

    // Hover raycast crosshair reticle
    if (this.lastHit && this.hoverX >= 0 && this.hoverY >= 0 && !this.dragging) {
      const cx = this.hoverX;
      const cy = this.hoverY;
      ctx.save();
      ctx.strokeStyle = this.mode === 1 ? "#e2a03f" : "#6cdba4";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, this.mode === 1 ? 14 : 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 20, cy); ctx.lineTo(cx - 6, cy);
      ctx.moveTo(cx + 6, cy); ctx.lineTo(cx + 20, cy);
      ctx.moveTo(cx, cy - 20); ctx.lineTo(cx, cy - 6);
      ctx.moveTo(cx, cy + 6); ctx.lineTo(cx, cy + 20);
      ctx.stroke();
      ctx.restore();
    }

    // Minimalist HUD corner label inside canvas
    ctx.font = '700 12px "Cinzel", Georgia, serif';
    ctx.fillStyle = "#e2a03f";
    ctx.fillText(`TRYB: ${MODE_NAMES[this.mode].toUpperCase()}${this.fogEnabled ? " · FOG3D" : ""}`, 18, 28);
    ctx.font = '600 11px "Kode Mono", monospace';
    ctx.fillStyle = "#9aa898";
    const sub = gpuActive ? `WEBGL2 · ${this.gpu.stats.drawCalls} DRAW · ${this.gpu.stats.triangles} TRI` : this.mode === 1
      ? "PURE BLOOD M3D1 + PHYSICS3D RAYCAST · KLIK = KRATER CSG · SHIFT+KLIK = BLOK"
      : "PURE BLOOD M3D1 SOFTWARE PIPELINE · ZERO WEBGL · PAINTER SORT + LAMBERT + FOG3D";
    ctx.fillText(sub, 18, 46);
    if (this.lastHit) {
      ctx.fillStyle = "#6cdba4";
      ctx.fillText(
        `HIT #${this.lastHit.tri} (${this.lastHit.px.toFixed(1)}, ${this.lastHit.py.toFixed(1)}, ${this.lastHit.pz.toFixed(1)}) · d=${this.lastHit.dist.toFixed(1)}m · n=(${this.lastHit.nx.toFixed(1)}, ${this.lastHit.ny.toFixed(1)}, ${this.lastHit.nz.toFixed(1)})`,
        18,
        H - 18
      );
    }
  }

  _loop(ts) {
    const dtMs = Math.min(33, Math.max(8, Math.round(ts - this.lastTs)));
    this.lastTs = ts;
    if (this.ex && this.handle && this.autoRotate && !this.dragging) {
      this.yaw = (this.yaw + dtMs * 0.00042) % (Math.PI * 2);
      if (this.gpu?.ready && this.snap) {
        this.ex.l3d_gpu_step(this.handle, dtMs);
        this.pendingProjection = true;
      } else {
        this.ex.l3d_step(this.handle, dtMs, 1);
        this._refresh();
      }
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
