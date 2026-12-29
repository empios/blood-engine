// Thin Canvas 2D host for blood-engine Studio (games/engine-editor/).
// Every dock, split handle, TreeView row, Inspector control, toolbar button, and 3D viewport
// is driven straight from pure Blood BUI1 (op codes 1..20) + M3D1 (ABI v1) buffers,
// styled with the sculpted DDxHS v2 skin and paired with a Determinism Chronometer tape!
import { decodeBuiSnapshot, renderBuiStream, FONT_DISPLAY, FONT_MONO } from "./ui/blood-ui.js";

const BUI_CAP = 2048;
const M3D_CAP = 12650;
const M3D_MAGIC = 0x4d334431;
const ACT_PLAY = 1;
const ACT_DELETE = 14;
const ACT_UNDO = 15;
const ACT_REDO = 16;

const LABELS = {
  1: "▶ PLAY",
  2: "■ STOP",
  3: "❚❚ PAUZA",
  4: "STEP",
  5: "+ BOX",
  6: "+ SOSNA",
  7: "+ ŁUK",
  8: "+ KULA",
  9: "USUŃ",
  10: "UNDO",
  11: "REDO",
  12: "MGŁA",
  13: "SIATKA",
  14: "SCENETREE // BUI1",
  15: "INSPEKTOR // BUI1",
  16: "KRONIKA / PROFILER",
  20: "POS X",
  21: "POS Y",
  22: "POS Z",
  23: "SCALE",
  24: "Widoczny",
  25: "Animuj (PLAY)",
  30: "Amber #E2A03F",
  31: "Bio #4BC48A",
  32: "Steel #55645E",
  33: "Danger #E8645A",
  34: "Bone #DFD9C5",
  40: "Root (Scena)",
  41: "Box3D",
  42: "PineTree3D",
  43: "Archway3D",
  44: "Sphere3D",
  45: "Cylinder3D",
};

const MSGS = {
  100: "Gotowe. Kliknij węzeł w TreeView lub na scenie 3D. Przeciągaj krawędzie SplitPane i wartości.",
  101: "Dodano nowy węzeł 3D (zapisano na taśmie UndoStack).",
  102: "Usunięto zaznaczony węzeł (UNDO przywróci go bitowo).",
  103: "Cofnięto ostatnią komendę (UNDO).",
  104: "Ponowiono komendę (REDO).",
  105: "PLAY aktywny: symulacja 60 Hz. STOP przywróci bitową pieczęć sprzed uruchomienia.",
  106: "STOP: przywrócono stan sceny sprzed PLAY (1:1 FNV-1a CRC).",
  107: "Wyeksportowano plik sceny .bscn (FNV-1a).",
  108: "Wczytano scenę .bscn (FNV-1a OK).",
  109: "BŁĄD: odrzucono plik .bscn (zły magic/długość lub suma FNV-1a).",
  110: "Zaznaczono węzeł (Raycast / SceneTree).",
};

function rgbaHex(c) {
  return `rgb(${(c >>> 24) & 0xff},${(c >>> 16) & 0xff},${(c >>> 8) & 0xff})`;
}

class StudioHost {
  constructor() {
    this.canvas = document.getElementById("studio-canvas");
    this.ctx = this.canvas.getContext("2d");
    this.sizeEl = document.getElementById("st-wasm");
    this.fileEl = document.getElementById("file-bscn");
    this.sealEl = document.getElementById("st-seal");
    this.sealTextEl = document.getElementById("st-seal-text");
    this.phaseBadgeEl = document.getElementById("st-phase-badge");
    this.crcLabelEl = document.getElementById("st-crc-label");
    this.crcValEl = document.getElementById("st-crc-val");
    this.tapeEl = document.getElementById("st-tape");
    this.tapeSummaryEl = document.getElementById("st-tape-summary");
    this.nodesEl = document.getElementById("st-nodes");
    this.trisEl = document.getElementById("st-tris");
    this.fogEl = document.getElementById("st-fog");
    this.torchEl = document.getElementById("st-torch");
    this.liveEl = document.getElementById("st-live");

    this.pointerDown = false;
    this.lastTs = 0;
    this.bui = null;
    this.m3d = null;
    this.meta = null;
    this.torch = 0.82;
    this.wasPlaying = false;
    this.prePlayCrc = 0n;
    this.restoreFlashUntil = 0;
    this.tapeSig = "";
  }

  async init() {
    this._syncTorch();
    this._setupToolbarFallback();
    const [wasmRes, infoRes] = await Promise.all([
      fetch("./engine_editor.wasm"),
      fetch("./studio-build-info.json").catch(() => null),
    ]);
    if (!wasmRes.ok) throw new Error(`HTTP ${wasmRes.status}`);
    if (infoRes && infoRes.ok) {
      const bi = await infoRes.json();
      this.sizeEl.textContent = `${(bi.rawBytes / 1024).toFixed(1)} KiB / ${(bi.gzipBytes / 1024).toFixed(1)} KiB gz`;
    }
    const { instance } = await WebAssembly.instantiate(await wasmRes.arrayBuffer(), {});
    this.ex = instance.exports;
    if (typeof this.ex.__wasm_call_ctors === "function") this.ex.__wasm_call_ctors();
    if ((this.ex.ed_abi_version() >>> 0) !== 1) throw new Error("Studio ABI mismatch");

    this.buiPtr = this.ex.blood_alloc(BUI_CAP * 4, 16) >>> 0;
    this.m3dPtr = this.ex.blood_alloc(M3D_CAP * 4, 16) >>> 0;
    this.metaPtr = this.ex.blood_alloc(16 * 4, 16) >>> 0;
    this.handle = this.ex.ed_init(1337, 0);
    this._pull();
    this._bind();
    this.lastTs = performance.now();
    requestAnimationFrame((t) => this._loop(t));
  }

  _announce(msg) {
    if (this.liveEl) this.liveEl.textContent = msg;
  }

  _setupToolbarFallback() {
    const bar = document.getElementById("st-toolbar");
    if (!bar || ("focusGroup" in HTMLElement.prototype)) return;
    const items = Array.from(bar.querySelectorAll("a, button"));
    items.forEach((b, i) => { b.tabIndex = i === 0 ? 0 : -1; });
    bar.addEventListener("focusin", ({ target }) => {
      if (items.includes(target)) items.forEach((b) => { b.tabIndex = b === target ? 0 : -1; });
    });
    bar.addEventListener("keydown", (e) => {
      const idx = items.indexOf(document.activeElement);
      if (idx === -1) return;
      const rtl = getComputedStyle(bar).direction === "rtl";
      const step = e.key === "ArrowRight" ? (rtl ? -1 : 1) : e.key === "ArrowLeft" ? (rtl ? 1 : -1) : 0;
      if (step !== 0) {
        e.preventDefault();
        items[(idx + step + items.length) % items.length].focus();
      } else if (e.key === "Home") {
        e.preventDefault();
        items[0].focus();
      } else if (e.key === "End") {
        e.preventDefault();
        items[items.length - 1].focus();
      }
    });
  }

  _syncTorch() {
    if (!this.torchEl) return;
    const v = Math.max(0, Math.min(100, Number(this.torchEl.value)));
    this.torch = v / 100;
    this.torchEl.style.setProperty("--attr-min", this.torchEl.min || "0");
    this.torchEl.style.setProperty("--attr-max", this.torchEl.max || "100");
    this.torchEl.style.setProperty("--control-value", String(v));
    this.torchEl.setAttribute("aria-valuetext", `${v} procent jasności pochodni`);
    document.documentElement.style.setProperty("--dd-torch", (0.28 + this.torch * 0.72).toFixed(3));
    document.documentElement.style.setProperty("--dd-torch-warm", this.torch.toFixed(3));
  }

  _pull() {
    const bl = this.ex.ed_bui_len(this.handle) >>> 0;
    if (bl >= 4 && bl <= BUI_CAP) {
      this.ex.ed_bui_ptr(this.handle, this.buiPtr, BUI_CAP);
      this.bui = decodeBuiSnapshot(
        new Uint32Array(this.ex.memory.buffer, this.buiPtr, bl),
        new Float32Array(this.ex.memory.buffer, this.buiPtr, bl)
      );
    }
    const ml = this.ex.ed_m3d_len(this.handle) >>> 0;
    if (ml >= 12 && ml <= M3D_CAP) {
      this.ex.ed_m3d_ptr(this.handle, this.m3dPtr, M3D_CAP);
      const u = new Uint32Array(this.ex.memory.buffer, this.m3dPtr, ml);
      const f = new Float32Array(this.ex.memory.buffer, this.m3dPtr, ml);
      if ((u[0] >>> 0) === M3D_MAGIC) this.m3d = { u, f, drawn: u[5] >>> 0, tris: u[4] >>> 0, flags: u[11] >>> 0 };
    }
    this.ex.ed_meta_ptr(this.handle, this.metaPtr, 16);
    const mu = new Uint32Array(this.ex.memory.buffer, this.metaPtr, 16);
    const mf = new Float32Array(this.ex.memory.buffer, this.metaPtr, 16);
    const playing = (mu[0] >>> 0) !== 0;
    const crc = (BigInt(mu[13] >>> 0) << 32n) | BigInt(mu[12] >>> 0);

    if (!this.wasPlaying && playing) {
      this.prePlayCrc = this.meta ? this.meta.crc : crc;
    } else if (this.wasPlaying && !playing) {
      if (crc === this.prePlayCrc) {
        this.restoreFlashUntil = performance.now() + 2600;
        this._announce("STOP przywrócił bitowo identyczny stan sceny 1:1 CRC.");
      }
    }
    this.wasPlaying = playing;

    this.meta = {
      playing,
      paused: (mu[1] >>> 0) !== 0,
      selectedId: mu[2] >>> 0,
      nodeCount: mu[3] >>> 0,
      undoLen: mu[4] >>> 0,
      redoLen: mu[5] >>> 0,
      fog: (mu[6] >>> 0) !== 0,
      wire: (mu[7] >>> 0) !== 0,
      vpX: mf[8], vpY: mf[9], vpW: mf[10], vpH: mf[11],
      crc,
      msgId: mu[14] >>> 0,
      meshTris: mu[15] >>> 0,
    };
    this._updateChronometer();
  }

  _updateChronometer() {
    const m = this.meta;
    if (!m) return;
    const fullHex = m.crc.toString(16).padStart(16, "0");
    this.crcValEl.textContent = fullHex.slice(0, 12);
    this.nodesEl.textContent = String(m.nodeCount);
    this.trisEl.textContent = String(m.meshTris);
    this.fogEl.textContent = m.fog ? "ON" : "OFF";
    this.tapeSummaryEl.textContent = `Undo ${m.undoLen} · Redo ${m.redoLen}`;

    const restored = !m.playing && performance.now() < this.restoreFlashUntil;
    if (m.playing) {
      const diverged = m.crc !== this.prePlayCrc;
      this.sealEl.dataset.mode = "live";
      this.sealTextEl.textContent = m.paused ? "Pauza · Live" : (diverged ? "Play · Δ Live" : "Play · 1:1");
      this.crcLabelEl.textContent = diverged
        ? `Δ od pieczęci ${this.prePlayCrc.toString(16).padStart(16, "0").slice(0, 6)}`
        : "BSCN FNV-1a (zgodny)";
      this.phaseBadgeEl.dataset.phase = "enemy";
      this.phaseBadgeEl.textContent = m.paused ? "PLAY // PAUZA" : "PLAY // 60 HZ";
    } else if (restored) {
      this.sealEl.dataset.mode = "restored";
      this.sealTextEl.textContent = "1:1 Przywrócono";
      this.crcLabelEl.textContent = "Pieczęć FNV-1a zgodna";
      this.phaseBadgeEl.dataset.phase = "end";
      this.phaseBadgeEl.textContent = "CRC 1:1 OK";
    } else {
      this.sealEl.dataset.mode = "edit";
      this.sealTextEl.textContent = "Edit · Pieczęć";
      this.crcLabelEl.textContent = "BSCN FNV-1a CRC";
      this.phaseBadgeEl.dataset.phase = "player";
      this.phaseBadgeEl.textContent = "BUI1 · M3D1 · BSCN";
    }

    const sig = `${m.undoLen}:${m.redoLen}:${m.playing ? 1 : 0}`;
    if (sig !== this.tapeSig && this.tapeEl) {
      this.tapeSig = sig;
      this.tapeEl.replaceChildren();
      const maxPast = Math.min(m.undoLen, 20);
      const maxFuture = Math.min(m.redoLen, 16);
      for (let i = maxPast; i >= 1; i--) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = i === m.undoLen ? "st-notch is-origin" : "st-notch";
        btn.title = `Cofnij o ${i} komend${i === 1 ? "ę" : ""}`;
        btn.setAttribute("aria-label", btn.title);
        btn.disabled = m.playing;
        btn.addEventListener("click", () => this._scrubDelta(-i));
        this.tapeEl.appendChild(btn);
      }
      const head = document.createElement("button");
      head.type = "button";
      head.className = "st-notch is-head";
      head.dataset.play = String(m.playing);
      head.title = m.playing ? "Aktywna klatka PLAY" : "Bieżący stan sceny";
      head.setAttribute("aria-label", head.title);
      head.setAttribute("aria-current", "step");
      this.tapeEl.appendChild(head);
      for (let i = 1; i <= maxFuture; i++) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "st-notch is-redo";
        btn.title = `Ponów o ${i} komend${i === 1 ? "ę" : ""}`;
        btn.setAttribute("aria-label", btn.title);
        btn.disabled = m.playing;
        btn.addEventListener("click", () => this._scrubDelta(i));
        this.tapeEl.appendChild(btn);
      }
    }
  }

  _scrubDelta(delta) {
    if (!this.ex || !this.meta || this.meta.playing) return;
    const steps = Math.abs(delta);
    const act = delta < 0 ? ACT_UNDO : ACT_REDO;
    for (let i = 0; i < steps; i++) this.ex.ed_action(this.handle, act, 0);
    this._pull();
    this._announce(`${delta < 0 ? "Cofnięto" : "Ponowiono"} ${steps} kroków na taśmie determinizmu.`);
  }

  _canvasPos(e) {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1279, Math.round(((e.clientX - r.left) / r.width) * 1280))),
      y: Math.max(0, Math.min(719, Math.round(((e.clientY - r.top) / r.height) * 720))),
    };
  }

  _saveBscn() {
    const len = this.ex.ed_bscn_len(this.handle) >>> 0;
    if (len < 32) return;
    const ptr = this.ex.blood_alloc(len, 4) >>> 0;
    try {
      this.ex.ed_bscn_ptr(this.handle, ptr, len);
      const bytes = new Uint8Array(this.ex.memory.buffer, ptr, len).slice();
      const url = URL.createObjectURL(new Blob([bytes], { type: "application/octet-stream" }));
      const a = document.createElement("a");
      a.href = url; a.download = "scene.bscn";
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      this._announce(`Zapisano scene.bscn (${len} bajtów).`);
    } finally {
      this.ex.blood_free(ptr, len);
    }
  }

  async _loadBscn(file) {
    if (!file) return;
    const bytes = new Uint8Array(await file.arrayBuffer());
    const ptr = this.ex.blood_alloc(bytes.length, 4) >>> 0;
    try {
      new Uint8Array(this.ex.memory.buffer, ptr, bytes.length).set(bytes);
      const count = this.ex.ed_load_bscn(this.handle, ptr, bytes.length) >>> 0;
      this._pull();
      this._announce(count > 0 ? `Wczytano scenę .bscn (${count} węzłów).` : "Odrzucono uszkodzony plik .bscn.");
    } finally {
      this.ex.blood_free(ptr, bytes.length);
    }
  }

  _bind() {
    this.canvas.addEventListener("pointerdown", (e) => {
      this.pointerDown = true;
      const p = this._canvasPos(e);
      this.canvas.setPointerCapture?.(e.pointerId);
      this.ex.ed_pointer(this.handle, p.x, p.y, 1);
      this._pull();
    });
    this.canvas.addEventListener("pointermove", (e) => {
      const p = this._canvasPos(e);
      this.ex.ed_pointer(this.handle, p.x, p.y, this.pointerDown ? 1 : 0);
      this._pull();
    });
    window.addEventListener("pointerup", (e) => {
      if (!this.pointerDown) return;
      this.pointerDown = false;
      const p = this._canvasPos(e);
      this.ex.ed_pointer(this.handle, p.x, p.y, 0);
      this._pull();
    });
    this.canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      const p = this._canvasPos(e);
      this.ex.ed_wheel(this.handle, p.x, p.y, Math.round(e.deltaY) | 0);
      this._pull();
    }, { passive: false });
    window.addEventListener("keydown", (e) => {
      const tag = (document.activeElement?.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea") return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        this.ex.ed_action(this.handle, e.shiftKey ? ACT_REDO : ACT_UNDO, 0);
        this._pull();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        this.ex.ed_action(this.handle, ACT_REDO, 0);
        this._pull();
      } else if (e.key === " " && tag !== "button" && tag !== "a") {
        e.preventDefault();
        this.ex.ed_action(this.handle, ACT_PLAY, 0);
        this._pull();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        this.ex.ed_action(this.handle, ACT_DELETE, 0);
        this._pull();
      }
    });
    document.getElementById("btn-save-bscn").addEventListener("click", () => this._saveBscn());
    document.getElementById("btn-load-bscn").addEventListener("click", () => this.fileEl.click());
    this.fileEl.addEventListener("change", async () => {
      await this._loadBscn(this.fileEl.files?.[0]);
      this.fileEl.value = "";
    });
    if (this.torchEl) {
      this.torchEl.addEventListener("input", () => this._syncTorch());
    }
    const copyBtn = document.getElementById("btn-copy-crc");
    if (copyBtn) {
      copyBtn.addEventListener("click", async () => {
        if (!this.meta) return;
        const hex = this.meta.crc.toString(16).padStart(16, "0");
        try {
          await navigator.clipboard.writeText(hex);
          this._announce(`Skopiowano CRC ${hex}`);
        } catch {
          this._announce("Nie udało się skopiować CRC.");
        }
      });
    }
  }

  _drawCornerBrackets(ctx, x, y, w, h) {
    const l = 14;
    ctx.strokeStyle = "rgba(236, 197, 117, 0.58)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 8 + l); ctx.lineTo(x + 8, y + 8); ctx.lineTo(x + 8 + l, y + 8);
    ctx.moveTo(x + w - 8 - l, y + 8); ctx.lineTo(x + w - 8, y + 8); ctx.lineTo(x + w - 8, y + 8 + l);
    ctx.moveTo(x + 8, y + h - 8 - l); ctx.lineTo(x + 8, y + h - 8); ctx.lineTo(x + 8 + l, y + h - 8);
    ctx.moveTo(x + w - 8 - l, y + h - 8); ctx.lineTo(x + w - 8, y + h - 8); ctx.lineTo(x + w - 8, y + h - 8 - l);
    ctx.stroke();
  }

  _render() {
    const ctx = this.ctx;
    const m = this.meta;
    if (!m || !this.bui) return;

    ctx.fillStyle = "#0a0705";
    ctx.fillRect(0, 0, 1280, 720);

    // 1. Center live 3D viewport (M3D1 + Fog3D + candlelit torch vignette clipped cleanly to SplitPane rect)
    ctx.save();
    ctx.beginPath();
    ctx.rect(m.vpX, m.vpY, m.vpW, m.vpH);
    ctx.clip();
    const t = this.torch;
    const bg = ctx.createRadialGradient(
      m.vpX + m.vpW * 0.5, m.vpY + m.vpH * 0.34, 18,
      m.vpX + m.vpW * 0.5, m.vpY + m.vpH * 0.52, m.vpW * 0.78
    );
    const r0 = Math.round(28 + t * 24);
    const g0 = Math.round(20 + t * (m.playing ? 18 : 13));
    const b0 = Math.round(14 + t * 6);
    bg.addColorStop(0, `rgb(${r0},${g0},${b0})`);
    bg.addColorStop(1, "#070503");
    ctx.fillStyle = bg;
    ctx.fillRect(m.vpX, m.vpY, m.vpW, m.vpH);

    if (this.m3d) {
      const { f, u, drawn } = this.m3d;
      ctx.lineJoin = "round";
      for (let i = 0; i < drawn; i++) {
        const o = 12 + i * 7;
        ctx.beginPath();
        ctx.moveTo(m.vpX + f[o], m.vpY + f[o + 1]);
        ctx.lineTo(m.vpX + f[o + 2], m.vpY + f[o + 3]);
        ctx.lineTo(m.vpX + f[o + 4], m.vpY + f[o + 5]);
        ctx.closePath();
        ctx.fillStyle = rgbaHex(u[o + 6] >>> 0);
        ctx.fill();
        if (m.wire) {
          ctx.strokeStyle = "rgba(10, 7, 5, 0.45)";
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }
      }
    }

    // Subtle candlelit warmth wash synced to Torch slider
    const vig = ctx.createRadialGradient(
      m.vpX + m.vpW * 0.5, m.vpY + m.vpH * 0.45, m.vpW * 0.25,
      m.vpX + m.vpW * 0.5, m.vpY + m.vpH * 0.5, m.vpW * 0.72
    );
    vig.addColorStop(0, `rgba(236, 174, 82, ${(t * 0.05).toFixed(3)})`);
    vig.addColorStop(1, `rgba(0, 0, 0, ${(0.55 - t * 0.28).toFixed(3)})`);
    ctx.fillStyle = vig;
    ctx.fillRect(m.vpX, m.vpY, m.vpW, m.vpH);

    this._drawCornerBrackets(ctx, m.vpX, m.vpY, m.vpW, m.vpH);

    ctx.font = `700 11px "Cinzel", ${FONT_DISPLAY}`;
    ctx.fillStyle = m.playing ? "#55d48e" : "#ecc575";
    ctx.fillText(
      m.playing ? (m.paused ? "PLAY // PAUZA" : "PLAY // SYMULACJA 60 HZ") : "EDIT // VIEWPORT 3D (ORBIT · PICK · SCROLL)",
      m.vpX + 26, m.vpY + 24
    );
    ctx.restore();

    // 2. Entire studio UI (toolbar, SplitPanes, TreeView, Inspector, bottom dock) from pure Blood BUI1 (DDxHS skin)!
    renderBuiStream(ctx, this.bui.cmds, LABELS, null, "dd");

    // 3. Dynamic chronicle / profiler readout inside bottom dock
    const consY = Math.round(m.vpY + m.vpH + 6);
    ctx.font = `600 11.5px "Kode Mono", ${FONT_MONO}`;
    ctx.fillStyle = "#e7d5b0";
    ctx.textBaseline = "middle";
    ctx.fillText(MSGS[m.msgId] || "", 16, consY + 46);
    ctx.fillStyle = "#ac9874";
    ctx.fillText(
      `Węzły: ${m.nodeCount} · Zaznaczony: #${m.selectedId} · Trójkąty: ${m.meshTris} · Undo/Redo: ${m.undoLen}/${m.redoLen} · Fog3D: ${m.fog ? "ON" : "OFF"} · BSCN CRC: ${m.crc.toString(16).padStart(16, "0").slice(0, 12)}`,
      16, consY + 68
    );
    ctx.textBaseline = "alphabetic";
  }

  _loop(ts) {
    const dt = Math.min(33, Math.max(8, Math.round(ts - this.lastTs)));
    this.lastTs = ts;
    if (this.ex && this.handle && this.meta && this.meta.playing && !this.meta.paused) {
      this.ex.ed_step(this.handle, dt);
      this._pull();
    } else if (this.meta && this.restoreFlashUntil > 0 && ts >= this.restoreFlashUntil) {
      this.restoreFlashUntil = 0;
      this._updateChronometer();
    }
    this._render();
    requestAnimationFrame((t) => this._loop(t));
  }
}

new StudioHost().init().catch((err) => {
  const el = document.getElementById("st-wasm");
  if (el) el.textContent = `BŁĄD: ${err.message}`;
});
