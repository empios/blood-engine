import { decodeBuiSnapshot } from "./bui.js";
import { labels, setupLanguage, t } from "./studio-locale.js";
import { drawPanels } from "./studio-panels.js";

const BUI_CAP = 2048;
const M3D_CAP = 12650;
const M3D_MAGIC = 0x4d334431;
const ACT_PLAY = 1;
const ACT_DELETE = 14;
const ACT_UNDO = 15;
const ACT_REDO = 16;

function rgbaHex(c) {
  return `rgb(${(c >>> 24) & 0xff},${(c >>> 16) & 0xff},${(c >>> 8) & 0xff})`;
}

class StudioHost {
  constructor() {
    this.sky = document.querySelector("#sky");
    this.art = document.querySelector("#sky-art");
    this.art.onload = () => { this.dirty = true; };
    this.sky.onclick = () => {
      this.sky.ariaPressed = String(this.sky.ariaPressed !== "true");
      this.dirty = true;
    };
    this.library = document.querySelector("#library");
    this.add = document.querySelector("#add");
    this.add.onclick = () => this.showLibrary(this.library.hidden);
    this.library.onclick = () => { if (!this.docked) this.showLibrary(false); };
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
    setupLanguage(() => {
      this.tapeSig = "";
      this._syncTorch();
      this._updateChronometer();
    });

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
    const resize = () => {
      const scale = Math.min(3, this.canvas.clientWidth * devicePixelRatio / 1280);
      this.canvas.width = Math.round(1280*scale);
      this.canvas.height = Math.round(720*scale);
      this.ctx.setTransform(this.canvas.width/1280,0,0,this.canvas.height/720,0,0);
      this.dirty = true;
    };
    new ResizeObserver(resize).observe(this.canvas);
    resize();
    this.lastTs = performance.now();
    requestAnimationFrame((t) => this._loop(t));
  }

  _announce(msg) {
    if (this.liveEl) this.liveEl.textContent = msg;
  }

  _syncTorch() {
    if (!this.torchEl) return;
    const v = Math.max(0, Math.min(100, Number(this.torchEl.value)));
    this.torch = v / 100;
    this.torchEl.style.setProperty("--attr-min", this.torchEl.min || "0");
    this.torchEl.style.setProperty("--attr-max", this.torchEl.max || "100");
    this.torchEl.style.setProperty("--control-value", String(v));
    this.torchEl.setAttribute("aria-valuetext", `${v} ${t("percent background brightness", "procent jasności tła")}`);
    this.dirty = true;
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
    const crc = BigInt.asUintN(64, this.ex.ed_scene_checksum(this.handle));

    if (!this.wasPlaying && playing) {
      this.prePlayCrc = this.meta ? this.meta.crc : crc;
    } else if (this.wasPlaying && !playing) {
      if (crc === this.prePlayCrc) {
        this.restoreFlashUntil = performance.now() + 2600;
        this._announce(t("Scene restored. FNV-1a checksums match.", "Przywrócono scenę. Suma FNV-1a zgodna."));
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
    this.dirty = true;
    this._updateChronometer();
  }

  showLibrary(open) {
    this.library.hidden = !open;
    this.add.setAttribute("aria-expanded", String(open));
  }

  _updateChronometer() {
    const m = this.meta;
    if (!m) return;
    const docked = m.vpH >= 300 + 30*m.nodeCount && m.vpX >= 190;
    if (this.docked !== docked) {
      this.docked = docked;
      this.library.classList.toggle("floating", !docked);
      this.showLibrary(docked);
    }
    const bounds = m.vpX + "/" + m.vpH;
    if (bounds !== this.bounds) {
      this.bounds = bounds;
      this.library.style.width = (m.vpX-6)/12.8+"%";
      this.library.style.bottom = (720-m.vpY-m.vpH)/7.2+"%";
    }
    for (const button of document.querySelectorAll("[data-act]")) {
      const id = Number(button.dataset.act);
      if (id === 1) { button.textContent = m.playing ? "Stop" : "Start"; button.dataset.running=String(m.playing); }
      if (id === 2) button.textContent = m.paused ? t("Resume", "Wznów") : t("Pause", "Pauza");
      if (id === 20 || id === 21) button.setAttribute("aria-pressed",id===20?m.fog:m.wire);
      button.disabled = (id===2 || id===3) ? !m.playing :
        (id>=10 && id<=16) && (m.playing || (id===15 && !m.undoLen) || (id===16 && !m.redoLen));
    }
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
      this.sealTextEl.textContent = m.paused ? t("Paused", "Pauza · Live") : (diverged ? "Play · Δ Live" : "Play · 1:1");
      this.crcLabelEl.textContent = diverged
        ? `${t("Δ from", "Δ od pieczęci")} ${this.prePlayCrc.toString(16).padStart(16, "0").slice(0, 6)}`
        : t("BSCN FNV-1a (match)", "BSCN FNV-1a (zgodny)");
      this.phaseBadgeEl.dataset.phase = "enemy";
      this.phaseBadgeEl.textContent = m.paused ? t("PLAY // PAUSED", "PLAY // PAUZA") : "PLAY // 60 HZ";
    } else if (restored) {
      this.sealEl.dataset.mode = "restored";
      this.sealTextEl.textContent = t("1:1 Restored", "1:1 Przywrócono");
      this.crcLabelEl.textContent = t("FNV-1a match", "Pieczęć FNV-1a zgodna");
      this.phaseBadgeEl.dataset.phase = "end";
      this.phaseBadgeEl.textContent = t("State verified", "Stan zgodny");
    } else {
      this.sealEl.dataset.mode = "edit";
      this.sealTextEl.textContent = t("Editing", "Edycja");
      this.crcLabelEl.textContent = t("Scene FNV-1a", "Scena FNV-1a");
      this.phaseBadgeEl.dataset.phase = "player";
      this.phaseBadgeEl.textContent = "BSCN v1";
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
        btn.title = t(`Undo · ${i}`, `Cofnij · ${i}`);
        btn.setAttribute("aria-label", btn.title);
        btn.disabled = m.playing;
        btn.addEventListener("click", () => this._scrubDelta(-i));
        this.tapeEl.appendChild(btn);
      }
      const head = document.createElement("button");
      head.type = "button";
      head.className = "st-notch is-head";
      head.dataset.play = String(m.playing);
      head.title = m.playing ? t("Active frame", "Aktywna klatka PLAY") : t("Current scene state", "Bieżący stan sceny");
      head.setAttribute("aria-label", head.title);
      head.setAttribute("aria-current", "step");
      this.tapeEl.appendChild(head);
      for (let i = 1; i <= maxFuture; i++) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "st-notch is-redo";
        btn.title = t(`Redo · ${i}`, `Ponów · ${i}`);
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
    this._announce(t(`History moved by ${delta}.`, `Przesunięto historię o ${delta}.`));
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
      this._announce(`${t("Saved scene.bscn", "Zapisano scene.bscn")} (${len} ${t("bytes", "bajtów")}).`);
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
      if (count) document.getElementById("filename").textContent=file.name;
      this._announce(count > 0 ? `${t("Loaded BSCN scene", "Wczytano scenę .bscn")} (${count} ${t("nodes", "węzłów")}).` : t("Invalid BSCN file.", "Odrzucono uszkodzony plik .bscn."));
    } finally {
      this.ex.blood_free(ptr, bytes.length);
    }
  }

  _bind() {
    document.getElementById("help").onclick = () => document.querySelector("dialog").showModal();
    for (const button of document.querySelectorAll("[data-act]")) {
      button.onclick = () => {
        this.ex.ed_action(this.handle, Number(button.dataset.act), 0);
        this._pull();
      };
    }
    this.canvas.addEventListener("pointerdown", (e) => {
      this.pointerDown = true;
      const p = this._canvasPos(e);
      this.canvas.setPointerCapture?.(e.pointerId);
      this.ex.ed_pointer(this.handle, p.x, p.y, 1);
      this._pull();
    });
    this.canvas.addEventListener("pointermove", (e) => {
      this.pointer = this._canvasPos(e);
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
      if (document.querySelector("dialog").open) return;
      const tag = (document.activeElement?.tagName || "").toLowerCase();
      if (tag === "select" || tag === "input" || tag === "textarea") return;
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
          this._announce(`${t("Copied checksum", "Skopiowano sumę")} ${hex}`);
        } catch {
          this._announce(t("Could not copy the checksum.", "Nie udało się skopiować sumy."));
        }
      });
    }
  }

  _render() {
    const ctx = this.ctx;
    const m = this.meta;
    if (!m || !this.bui) return;

    ctx.fillStyle = "#101115";
    ctx.fillRect(0, 0, 1280, 720);

    // 1. Center live 3D viewport (M3D1 + Fog3D + background clipped cleanly to SplitPane rect)
    ctx.save();
    ctx.beginPath();
    ctx.rect(m.vpX, m.vpY, m.vpW, m.vpH);
    ctx.clip();
    const t = this.torch;
    const bg = ctx.createRadialGradient(
      m.vpX + m.vpW * 0.5, m.vpY + m.vpH * 0.34, 18,
      m.vpX + m.vpW * 0.5, m.vpY + m.vpH * 0.52, m.vpW * 0.78
    );
    bg.addColorStop(0, "hsl(220 16% "+(20+25*t)+"%)");
    bg.addColorStop(1, "hsl(225 18% "+(8+12*t)+"%)");
    ctx.fillStyle = bg;
    ctx.fillRect(m.vpX, m.vpY, m.vpW, m.vpH);

    // Workspace backdrop only. Never enters the scene or the export.
    if (this.sky.ariaPressed === "true" && this.art.naturalWidth) {
      const {vpX:x,vpY:y,vpW:w,vpH:h} = m;
      const scale = Math.max(w/this.art.naturalWidth,h/this.art.naturalHeight);
      const width = this.art.naturalWidth*scale;
      ctx.globalAlpha = t * .79;
      ctx.drawImage(this.art,x+(w-width)*.83,y,width,this.art.naturalHeight*scale);
      ctx.globalAlpha = 1;
      const shade = ctx.createLinearGradient(0,y,0,y+h);
      shade.addColorStop(0,"#17121b33");
      shade.addColorStop(.7,"#100e19aa");
      shade.addColorStop(1,"#0e0e16ed");
      ctx.fillStyle = shade;
      ctx.fillRect(x,y,w,h);
    }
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

    ctx.restore();
    drawPanels(ctx,this.bui.cmds,m,labels,labels[m.msgId] || "",this.pointer);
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
    if (this.dirty) { this._render(); this.dirty=false; }
    requestAnimationFrame((t) => this._loop(t));
  }
}

new StudioHost().init().catch((err) => {
  const el = document.getElementById("st-wasm");
  if (el) el.textContent = `${t("ERROR", "BŁĄD")}: ${err.message}`;
});
