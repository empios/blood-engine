// Thin Canvas 2D host for blood-engine Studio (games/engine-editor/).
// Every dock, split handle, TreeView row, Inspector control, toolbar button, and 3D viewport
// is driven straight from pure Blood BUI1 (op codes 1..20) + M3D1 (ABI v1) buffers!
import { decodeBuiSnapshot, renderBuiStream, FONT_DISPLAY, FONT_MONO } from "./ui/blood-ui.js";

const BUI_CAP = 2048;
const M3D_CAP = 12650;
const M3D_MAGIC = 0x4d334431;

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
  14: "SCENETREE (BUI1)",
  15: "INSPEKTOR (BUI1)",
  16: "KONSOLA / PROFILER",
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
  100: "Gotowe. Kliknij węzeł w TreeView lub na scenie 3D. Przeciągaj krawędzie SplitPane i wartości w Inspektorze.",
  101: "Dodano nowy węzeł 3D (zapisano na stosie UndoStack).",
  102: "Usunięto zaznaczony węzeł (UNDO przywróci go bitowo).",
  103: "Cofnięto ostatnią komendę (UNDO).",
  104: "Ponowiono komendę (REDO).",
  105: "Tryb PLAY aktywny: animacja węzłów NF_BOB_ANIM. STOP przywróci stan przed uruchomieniem.",
  106: "STOP: przywrócono stan sceny sprzed uruchomienia PLAY (1:1 CRC).",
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
    this.pointerDown = false;
    this.lastTs = 0;
    this.bui = null;
    this.m3d = null;
    this.meta = null;
  }

  async init() {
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
    this.meta = {
      playing: (mu[0] >>> 0) !== 0,
      paused: (mu[1] >>> 0) !== 0,
      selectedId: mu[2] >>> 0,
      nodeCount: mu[3] >>> 0,
      undoLen: mu[4] >>> 0,
      redoLen: mu[5] >>> 0,
      fog: (mu[6] >>> 0) !== 0,
      wire: (mu[7] >>> 0) !== 0,
      vpX: mf[8], vpY: mf[9], vpW: mf[10], vpH: mf[11],
      crc: (BigInt(mu[13] >>> 0) << 32n) | BigInt(mu[12] >>> 0),
      msgId: mu[14] >>> 0,
      meshTris: mu[15] >>> 0,
    };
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
      this.ex.ed_load_bscn(this.handle, ptr, bytes.length);
      this._pull();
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
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        this.ex.ed_action(this.handle, e.shiftKey ? 16 : 15, 0);
        this._pull();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        this.ex.ed_action(this.handle, 16, 0);
        this._pull();
      } else if (e.key === " ") {
        e.preventDefault();
        this.ex.ed_action(this.handle, 1, 0);
        this._pull();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        this.ex.ed_action(this.handle, 14, 0);
        this._pull();
      }
    });
    document.getElementById("btn-save-bscn").addEventListener("click", () => this._saveBscn());
    document.getElementById("btn-load-bscn").addEventListener("click", () => this.fileEl.click());
    this.fileEl.addEventListener("change", async () => {
      await this._loadBscn(this.fileEl.files?.[0]);
      this.fileEl.value = "";
    });
  }

  _render() {
    const ctx = this.ctx;
    const m = this.meta;
    if (!m || !this.bui) return;

    ctx.fillStyle = "#060908";
    ctx.fillRect(0, 0, 1280, 720);

    // 1. Center live 3D viewport (M3D1 + Fog3D clipped cleanly to SplitPane rect)
    ctx.save();
    ctx.beginPath();
    ctx.rect(m.vpX, m.vpY, m.vpW, m.vpH);
    ctx.clip();
    const bg = ctx.createRadialGradient(
      m.vpX + m.vpW * 0.5, m.vpY + m.vpH * 0.36, 20,
      m.vpX + m.vpW * 0.5, m.vpY + m.vpH * 0.5, m.vpW * 0.72
    );
    bg.addColorStop(0, m.playing ? "#122119" : "#111b17");
    bg.addColorStop(1, "#060a08");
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
          ctx.strokeStyle = "rgba(8, 13, 11, 0.42)";
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }
      }
    }

    ctx.font = `700 11.5px ${FONT_DISPLAY}`;
    ctx.fillStyle = m.playing ? "#4bc48a" : "#e2a03f";
    ctx.fillText(
      m.playing ? (m.paused ? "PLAY // PAUZA" : "PLAY // SYMULACJA 60 HZ") : "EDIT // VIEWPORT 3D (LPM: ORBIT/WYBÓR · SCROLL: ZOOM)",
      m.vpX + 14, m.vpY + 22
    );
    ctx.restore();

    // 2. Entire studio UI (toolbar, SplitPanes, TreeView, Inspector, bottom dock) from pure Blood BUI1!
    renderBuiStream(ctx, this.bui.cmds, LABELS);

    // 3. Dynamic console / profiler readout inside bottom dock
    const consY = Math.round(m.vpY + m.vpH + 6);
    ctx.font = `600 11.5px ${FONT_MONO}`;
    ctx.fillStyle = "#b4beb1";
    ctx.textBaseline = "middle";
    ctx.fillText(MSGS[m.msgId] || "", 14, consY + 46);
    ctx.fillStyle = "#9aa898";
    ctx.fillText(
      `Węzły: ${m.nodeCount} · Zaznaczony: #${m.selectedId} · Trójkąty: ${m.meshTris} · Undo/Redo: ${m.undoLen}/${m.redoLen} · Fog3D: ${m.fog ? "ON" : "OFF"} · BSCN CRC: ${m.crc.toString(16).padStart(16, "0").slice(0, 10)}`,
      14, consY + 68
    );
    ctx.textBaseline = "alphabetic";
  }

  _loop(ts) {
    const dt = Math.min(33, Math.max(8, Math.round(ts - this.lastTs)));
    this.lastTs = ts;
    if (this.ex && this.handle && this.meta && this.meta.playing && !this.meta.paused) {
      this.ex.ed_step(this.handle, dt);
      this._pull();
    }
    this._render();
    requestAnimationFrame((t) => this._loop(t));
  }
}

new StudioHost().init().catch((err) => {
  const el = document.getElementById("st-wasm");
  if (el) el.textContent = `BŁĄD: ${err.message}`;
});
