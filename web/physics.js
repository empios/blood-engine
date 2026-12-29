import { HorrorAudio } from "./audio.js";
import { BloodCanvasUI, loadUiAssets } from "./ui/blood-ui.js";

const SNAP_MAGIC = 0x50485931; // "PHY1"
const BUI_MAGIC = 0x42554931;  // "BUI1"
const W = 1280;
const H = 720;
const FONT_MONO = '"Kode Mono", ui-monospace, monospace';
const FONT_DISPLAY = '"Chakra Petch", system-ui, sans-serif';

const LABELS = {
  1: "PAUZA // BUI1",
  2: "WZNÓW GRĘ",
  3: "RESTART ARENY",
  4: "USTAWIENIA AUDIO",
  5: "ZAMKNIJ MENU",
  6: "USTAWIENIA // AUDIO",
  7: "MUZYKA TŁA",
  8: "EFEKTY SFX",
  9: "GŁOŚNOŚĆ OGÓLNA",
  10: "POWRÓT",
};

function rgbaU32(c) {
  const r = (c >>> 24) & 0xff;
  const g = (c >>> 16) & 0xff;
  const b = (c >>> 8) & 0xff;
  const a = (c & 0xff) / 255;
  return `rgba(${r},${g},${b},${a.toFixed(3)})`;
}

class PhysicsLabHost {
  constructor() {
    this.canvas = document.getElementById("game-canvas");
    this.ctx = this.canvas.getContext("2d");
    this.audio = new HorrorAudio();
    this.cui = new BloodCanvasUI("bsl4");
    this.keys = new Set();
    this.mouse = { x: W * 0.6, y: H * 0.5 };
    this.mouseDown = false;
    this.fireQueued = false;
    this.spawnQueued = false;
    this.muted = false;
    this.snap = null;
    this.uiCmds = [];
    this.lastTs = 0;

    this.pill = document.getElementById("phy-pill");
    this.infoWasm = document.getElementById("info-wasm");
    this.infoBake = document.getElementById("info-bake");
    this.infoBodies = document.getElementById("info-bodies");
    this.infoParticles = document.getElementById("info-particles");
    this.infoChecksum = document.getElementById("info-checksum");
    this.btnMute = document.getElementById("btn-mute");
    this.btnDev = document.getElementById("btn-dev");
    this.devDrawer = document.getElementById("dev-drawer");
  }

  async init() {
    this._bindEvents();
    const [wasmRes, infoRes, uiAssets] = await Promise.all([
      fetch("./physics_lab.wasm"),
      fetch("./physics-build-info.json").catch(() => null),
      loadUiAssets("./assets/ui"),
    ]);
    this.cui.setAssets(uiAssets);
    if (!wasmRes.ok) throw new Error(`HTTP ${wasmRes.status}`);
    if (infoRes && infoRes.ok) {
      const bi = await infoRes.json();
      this.infoWasm.textContent = `WASM: ${(bi.rawBytes / 1024).toFixed(1)} KiB / ${(bi.gzipBytes / 1024).toFixed(1)} KiB gz`;
    }
    const { instance } = await WebAssembly.instantiate(await wasmRes.arrayBuffer(), {});
    this.ex = instance.exports;
    if (typeof this.ex.__wasm_call_ctors === "function") this.ex.__wasm_call_ctors();
    if ((this.ex.phy_abi_version() >>> 0) !== 1) throw new Error("ABI mismatch (expected PHY1 v1)");
    this.snapPtr = this.ex.blood_alloc(1536 * 4, 16) >>> 0;
    this.uiPtr = this.ex.blood_alloc(256 * 4, 16) >>> 0;
    this.evPtr = this.ex.blood_alloc(256 * 4, 16) >>> 0;
    this.handle = this.ex.phy_init(1337, SNAP_MAGIC);
    this._refreshAll();
    this._syncUI();
    this.lastTs = performance.now();
    requestAnimationFrame((t) => this._loop(t));
  }

  _bindEvents() {
    document.getElementById("btn-menu").addEventListener("click", (ev) => {
      ev.currentTarget.blur();
      this.audio.unlock();
      this.ex.phy_menu_toggle(this.handle);
      this._refreshAll();
      this._syncUI();
    });
    document.getElementById("btn-reset").addEventListener("click", (ev) => {
      ev.currentTarget.blur();
      this.audio.unlock();
      const s = (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0;
      this.ex.phy_step(this.handle, 1, s, SNAP_MAGIC);
      this._refreshAll();
      this._syncUI();
    });
    document.getElementById("btn-spawn").addEventListener("click", (ev) => {
      ev.currentTarget.blur();
      this.audio.unlock();
      this.spawnQueued = true;
    });
    this.btnMute.addEventListener("click", () => this._toggleMute());
    this.btnDev.addEventListener("click", () => {
      const open = this.devDrawer.hidden;
      this.devDrawer.hidden = !open;
      this.btnDev.setAttribute("aria-expanded", String(open));
    });

    window.addEventListener("keydown", (e) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " ", "Tab"].includes(e.key)) e.preventDefault();
      if (e.key === "F1") { e.preventDefault(); this.btnDev.click(); return; }
      if (e.key === "m" || e.key === "M") { this._toggleMute(); return; }
      if (e.key === "Escape" || e.key === "p" || e.key === "P") {
        this.audio.unlock();
        if (this.snap && this.snap.menuMode > 0 && e.key === "Escape") {
          this.ex.phy_menu_key(this.handle, 6);
        } else {
          this.ex.phy_menu_toggle(this.handle);
        }
        this._refreshAll();
        this._syncUI();
        return;
      }

      if (this.snap && this.snap.menuMode > 0) {
        if (e.key === "Enter" || e.key === " ") e.preventDefault();
        if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") this.ex.phy_menu_key(this.handle, 1);
        else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") this.ex.phy_menu_key(this.handle, 2);
        else if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") this.ex.phy_menu_key(this.handle, 7);
        else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") this.ex.phy_menu_key(this.handle, 8);
        else if (e.key === "Tab") this.ex.phy_menu_key(this.handle, e.shiftKey ? 4 : 3);
        else if (e.key === "Enter" || e.key === " ") this.ex.phy_menu_key(this.handle, 5);
        this._refreshAll();
        this._syncUI();
        return;
      }

      if (e.key === "f" || e.key === "F") this.fireQueued = true;
      if (e.key === "e" || e.key === "E") this.spawnQueued = true;
      this.keys.add(e.key.toLowerCase());
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.key.toLowerCase()));

    this.canvas.addEventListener("pointermove", (e) => {
      const r = this.canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - r.left) / r.width) * W;
      this.mouse.y = ((e.clientY - r.top) / r.height) * H;
      if (this.snap && this.snap.menuMode > 0) {
        this.ex.phy_menu_pointer(this.handle, Math.round(this.mouse.x), Math.round(this.mouse.y), this.mouseDown ? 1 : 0);
        if (this.mouseDown) this._refreshAll();
        else this._refreshUiCmds();
      }
    });
    this.canvas.addEventListener("pointerdown", (e) => {
      this.audio.unlock();
      const r = this.canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - r.left) / r.width) * W;
      this.mouse.y = ((e.clientY - r.top) / r.height) * H;
      this.mouseDown = true;
      if (this.snap && this.snap.menuMode > 0) {
        this.ex.phy_menu_pointer(this.handle, Math.round(this.mouse.x), Math.round(this.mouse.y), 1);
        this._refreshAll();
        this._syncUI();
        return;
      }
      if (e.button === 2) this.spawnQueued = true;
      else this.fireQueued = true;
    });
    this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    window.addEventListener("pointerup", () => {
      if (this.mouseDown && this.snap && this.snap.menuMode > 0) {
        this.ex.phy_menu_pointer(this.handle, Math.round(this.mouse.x), Math.round(this.mouse.y), 0);
        this._refreshAll();
        this._syncUI();
      }
      this.mouseDown = false;
    });
  }

  _toggleMute() {
    this.muted = !this.muted;
    this.audio.setMuted(this.muted);
    this.btnMute.setAttribute("aria-pressed", String(this.muted));
    this.btnMute.textContent = this.muted ? "Wycisz. [M]" : "Audio [M]";
  }

  _inputMask() {
    let m = 0;
    if (this.keys.has("a") || this.keys.has("arrowleft")) m |= 1;
    if (this.keys.has("d") || this.keys.has("arrowright")) m |= 2;
    if (this.keys.has("w") || this.keys.has("arrowup") || this.keys.has(" ")) m |= 4;
    if (this.fireQueued) { m |= 8; this.fireQueued = false; }
    if (this.spawnQueued) { m |= 16; this.spawnQueued = false; }
    return m;
  }

  _aimMrad() {
    if (!this.snap) return 0;
    const c = this.snap.cam;
    const wx = (this.mouse.x - W * 0.5 - c.shakeX) / c.zoom + c.x;
    const wy = (this.mouse.y - H * 0.5 - c.shakeY) / c.zoom + c.y;
    return Math.round(Math.atan2(wy - this.snap.py, wx - this.snap.px) * 1000) | 0;
  }

  _flushEvents() {
    const need = this.ex.phy_events_len(this.handle) >>> 0;
    if (need > 0 && need <= 256) {
      this.ex.phy_events_ptr(this.handle, this.evPtr, 256);
      const u = new Uint32Array(this.ex.memory.buffer, this.evPtr, need);
      const f = new Float32Array(this.ex.memory.buffer, this.evPtr, need);
      const aCount = u[0] >>> 0;
      if (this.snap && this.snap.sfxOn) {
        for (let i = 0; i < aCount; i++) {
          this.audio.playSpatial(u[2 + i * 3] >>> 0, f[3 + i * 3], f[4 + i * 3]);
        }
      }
    }
    this.ex.phy_clear_events(this.handle);
  }

  _refreshAll() {
    const need = this.ex.phy_snapshot_len(this.handle) >>> 0;
    if (need >= 28 && need <= 1536) {
      this.ex.phy_snapshot_ptr(this.handle, this.snapPtr, 1536);
      const u = new Uint32Array(this.ex.memory.buffer, this.snapPtr, need);
      const f = new Float32Array(this.ex.memory.buffer, this.snapPtr, need);
      if ((u[0] >>> 0) === SNAP_MAGIC) {
        let off = 24;
        const wallCount = u[off++] >>> 0;
        const walls = [];
        for (let i = 0; i < wallCount; i++) {
          walls.push({ x: f[off], y: f[off + 1], w: f[off + 2], h: f[off + 3] });
          off += 4;
        }
        const bodyCount = u[off++] >>> 0;
        const bodies = [];
        for (let i = 0; i < bodyCount; i++) {
          const fl = u[off] >>> 0;
          bodies.push({
            shape: (fl >>> 1) & 1,
            onGround: (fl & 4) !== 0,
            x: f[off + 1], y: f[off + 2], hw: f[off + 3], hh: f[off + 4],
            vx: f[off + 5], vy: f[off + 6], tag: u[off + 7] >>> 0,
          });
          off += 8;
        }
        const boltCount = u[off++] >>> 0;
        const bolts = [];
        for (let i = 0; i < boltCount; i++) {
          bolts.push({ px: f[off], py: f[off + 1], x: f[off + 2], y: f[off + 3] });
          off += 4;
        }
        const ptCount = u[off++] >>> 0;
        const particles = [];
        for (let i = 0; i < ptCount; i++) {
          particles.push({
            x: f[off], y: f[off + 1], size: f[off + 2],
            col: u[off + 3] >>> 0, kind: u[off + 4] >>> 0, alpha: f[off + 5],
          });
          off += 6;
        }
        const musicOn = off < need ? (u[off++] >>> 0) === 1 : true;
        const sfxOn = off < need ? (u[off++] >>> 0) === 1 : true;
        const volumePct = off < need ? (u[off++] >>> 0) : 75;

        this.snap = {
          tick: u[2] >>> 0,
          menuMode: u[3] >>> 0,
          bakedCount: u[4] >>> 0,
          score: u[5] >>> 0,
          hits: u[6] >>> 0,
          onGround: (u[7] >>> 0) === 1,
          jumpsLeft: u[8] >>> 0,
          cam: { x: f[9], y: f[10], zoom: f[11], shakeX: f[12], shakeY: f[13] },
          px: f[14], py: f[15],
          farX: f[16], farY: f[17], nearX: f[18], nearY: f[19],
          hitstop: (u[20] >>> 0) === 1,
          checksum: (BigInt(u[22] >>> 0) << 32n) | BigInt(u[21] >>> 0),
          facingLeft: (u[23] >>> 0) === 1,
          walls, bodies, bolts, particles,
          musicOn, sfxOn, volumePct,
        };
      }
    }
    this._refreshUiCmds();
  }

  _refreshUiCmds() {
    const ulen = this.ex.phy_ui_len(this.handle) >>> 0;
    this.uiCmds = [];
    if (ulen >= 4 && ulen <= 256) {
      this.ex.phy_ui_ptr(this.handle, this.uiPtr, 256);
      const u = new Uint32Array(this.ex.memory.buffer, this.uiPtr, ulen);
      const f = new Float32Array(this.ex.memory.buffer, this.uiPtr, ulen);
      if ((u[0] >>> 0) === BUI_MAGIC) {
        const cnt = u[3] >>> 0;
        let off = 4;
        for (let i = 0; i < cnt && off + 10 <= ulen; i++) {
          this.uiCmds.push({
            op: u[off] >>> 0,
            x: f[off + 1], y: f[off + 2], w: f[off + 3], h: f[off + 4],
            color: u[off + 5] >>> 0, accent: u[off + 6] >>> 0,
            val: f[off + 7], auxA: u[off + 8] >>> 0, auxB: u[off + 9] >>> 0,
          });
          off += 10;
        }
      }
    }
  }

  _syncUI() {
    const s = this.snap;
    if (!s) return;
    this.audio.setVolume(s.volumePct / 100);
    this.infoBake.textContent = `BAKE: ${s.bakedCount} static boxes`;
    this.infoBodies.textContent = `BODIES: ${s.bodies.length}`;
    this.infoParticles.textContent = `PARTICLES: ${s.particles.length}`;
    this.infoChecksum.textContent = `CRC: ${s.checksum.toString(16).slice(0, 10)}`;
    if (s.menuMode === 1) {
      this.pill.textContent = "PAUZA // BUI1";
      this.pill.dataset.phase = "title";
    } else if (s.menuMode === 2) {
      this.pill.textContent = "USTAWIENIA // BUI1";
      this.pill.dataset.phase = "title";
    } else {
      this.pill.textContent = s.hitstop ? "HITSTOP" : "60 HZ LIVE";
      this.pill.dataset.phase = "player";
    }
  }

  _loop(ts) {
    const dtMs = Math.min(33, Math.max(8, Math.round(ts - this.lastTs)));
    this.lastTs = ts;
    if (this.ex && this.handle) {
      const a = (this._inputMask() & 0xffff) | ((dtMs & 0xffff) << 16);
      this.ex.phy_step(this.handle, 0, a, this._aimMrad());
      this._flushEvents();
      this._refreshAll();
      if ((this.snap.tick % 6) === 0) this._syncUI();
    }
    this._render();
    requestAnimationFrame((t) => this._loop(t));
  }

  _renderParallax(s) {
    const ctx = this.ctx;
    // Far industrial steel hangar background
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#090f0d");
    sky.addColorStop(0.65, "#101915");
    sky.addColorStop(1, "#0b110f");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Far parallax girders (tile_w = 256)
    ctx.strokeStyle = "rgba(154,184,168,0.07)";
    ctx.lineWidth = 2;
    for (let x = s.farX; x < W + 256; x += 256) {
      ctx.beginPath();
      ctx.moveTo(x, 0); ctx.lineTo(x, H);
      ctx.moveTo(x, 120); ctx.lineTo(x + 256, 260);
      ctx.moveTo(x + 256, 120); ctx.lineTo(x, 260);
      ctx.stroke();
      // Distant amber status lamps
      ctx.fillStyle = "rgba(226,160,63,0.16)";
      ctx.fillRect(x + 120, 92, 16, 4);
    }

    // Near parallax pipes & ventilation bays (tile_w = 320)
    for (let x = s.nearX; x < W + 320; x += 320) {
      ctx.fillStyle = "rgba(18, 28, 24, 0.72)";
      ctx.fillRect(x + 36, 0, 26, H);
      ctx.fillStyle = "rgba(75, 196, 138, 0.08)";
      ctx.fillRect(x + 42, 0, 4, H);
      ctx.fillStyle = "rgba(22, 34, 29, 0.65)";
      ctx.fillRect(x + 140, 180, 120, 18);
      ctx.strokeStyle = "rgba(210,224,212,0.08)";
      ctx.strokeRect(x + 140.5, 180.5, 119, 17);
    }
  }

  _renderBuiMenu(ctx, s) {
    if (s.menuMode === 0 || this.uiCmds.length === 0) return;
    // Translucent tactical backdrop dimming live frozen physics world
    ctx.fillStyle = "rgba(5, 8, 6, 0.74)";
    ctx.fillRect(0, 0, W, H);

    // Render exact BUI1 draw commands emitted straight from Blood engine_ui (1-indexed op codes 1..15)!
    let clipDepth = 0;
    for (const c of this.uiCmds) {
      if (c.op === 10) { // ModalBackdrop
        ctx.fillStyle = rgbaU32(c.color);
        ctx.fillRect(c.x, c.y, c.w, c.h);
      } else if (c.op === 12) { // PushClip
        ctx.save();
        ctx.beginPath();
        ctx.rect(c.x, c.y, c.w, c.h);
        ctx.clip();
        clipDepth++;
      } else if (c.op === 13) { // PopClip
        if (clipDepth > 0) {
          ctx.restore();
          clipDepth--;
        }
      } else if (c.op === 1) { // PanelNineSlice
        if (c.h <= 4) {
          ctx.fillStyle = "rgba(210, 224, 212, 0.22)";
          ctx.fillRect(c.x, c.y, c.w, c.h);
        } else {
          this.cui.panel(ctx, c.x, c.y, c.w, c.h, { chamfer: 10, accentBorder: "#e2a03f" });
        }
      } else if (c.op === 2) { // FillRect (button bg / divider)
        ctx.fillStyle = rgbaU32(c.color);
        ctx.fillRect(c.x, c.y, c.w, c.h);
      } else if (c.op === 3) { // BorderRect (button edge / focus ring)
        ctx.strokeStyle = rgbaU32(c.color);
        ctx.lineWidth = c.val > 1.5 ? 2.4 : 1.2;
        ctx.strokeRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1);
      } else if (c.op === 4) { // ProgressBar
        this.cui.bar(ctx, c.x, c.y, c.w, c.h, c.val, rgbaU32(c.accent), {
          label: LABELS[c.auxB] || "POZIOM",
          valueText: `${Math.round(c.val * 100)}%`,
          segments: 16,
        });
      } else if (c.op === 11) { // SliderTrack (interactive volume / setting slider)
        this.cui.slider(ctx, c.x, c.y, c.w, c.h, c.val, rgbaU32(c.accent), {
          label: LABELS[c.auxA] || "POZIOM",
          valueText: `${Math.round(c.val * 100)}%`,
          focused: (c.auxB & 1) !== 0,
          active: (c.auxB & 2) !== 0,
          enabled: (c.auxB & 4) !== 0,
        });
      } else if (c.op === 14) { // TabPill
        ctx.fillStyle = rgbaU32(c.color);
        ctx.fillRect(c.x, c.y, c.w, c.h);
        ctx.strokeStyle = rgbaU32(c.accent);
        ctx.lineWidth = c.val > 0.5 ? 2 : 1;
        ctx.strokeRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1);
        if (c.val > 0.5) {
          ctx.fillStyle = rgbaU32(c.accent);
          ctx.fillRect(c.x, c.y + c.h - 3, c.w, 3);
        }
      } else if (c.op === 15) { // TextCaret
        ctx.fillStyle = rgbaU32(c.color);
        ctx.fillRect(c.x, c.y, c.w, c.h);
      } else if (c.op === 5) { // LedPip (toggle status)
        ctx.fillStyle = rgbaU32(c.color);
        ctx.fillRect(c.x, c.y + 6, c.w, c.h - 12);
        ctx.strokeStyle = "rgba(220,232,224,0.28)";
        ctx.lineWidth = 1;
        ctx.strokeRect(c.x + 0.5, c.y + 6.5, c.w - 1, c.h - 13);
      } else if (c.op === 7) { // BadgePill
        this.cui.badge(ctx, c.x, c.y, LABELS[c.auxA] || "STATUS", rgbaU32(c.accent));
      } else if (c.op === 8) { // TextLabel
        const text = LABELS[c.auxA] || `LBL_${c.auxA}`;
        const isBtn = c.auxB === 1;
        ctx.font = isBtn ? `700 13.5px ${FONT_DISPLAY}` : `700 16px ${FONT_DISPLAY}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = rgbaU32(c.color);
        ctx.fillText(text, c.x + c.w * 0.5, c.y + c.h * 0.5);
      }
    }
    while (clipDepth > 0) {
      ctx.restore();
      clipDepth--;
    }
    ctx.textBaseline = "alphabetic";
    ctx.font = `600 11px ${FONT_MONO}`;
    ctx.textAlign = "center";
    ctx.fillStyle = "#9ab8a8";
    ctx.fillText("WYGENEROWANO W BLOOD (engine_ui.menu → BUI1) · [↑/↓] WYBÓR · [←/→] SUWAK · [ENTER] AKTYWUJ · [ESC] ZAMKNIJ", W * 0.5, H - 30);
  }

  _render() {
    const ctx = this.ctx;
    const s = this.snap;
    if (!s) {
      ctx.fillStyle = "#080c0a";
      ctx.fillRect(0, 0, W, H);
      return;
    }

    // 1. Multi-layer Parallax Background driven by Blood ParallaxLayer
    this._renderParallax(s);

    // 2. World camera transform (CameraRig + quadratic trauma shake)
    const c = s.cam;
    ctx.save();
    ctx.translate(W * 0.5 + c.shakeX, H * 0.5 + c.shakeY);
    ctx.scale(c.zoom, c.zoom);
    ctx.translate(-c.x, -c.y);

    // Baked greedy-merged static platforms (shows exact horizontal boxes!)
    for (const r of s.walls) {
      const thin = r.w <= 20;
      const g = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
      g.addColorStop(0, thin ? "#4b3830" : "#2d3b35");
      g.addColorStop(1, thin ? "#2b201c" : "#151d1a");
      ctx.fillStyle = g;
      ctx.fillRect(r.x, r.y, r.w, r.h);
      // Top steel lip highlight
      ctx.fillStyle = thin ? "#e2a03f" : "rgba(182, 224, 198, 0.35)";
      ctx.fillRect(r.x, r.y, r.w, 3);
      // Caution border for thin anti-tunneling test shield
      if (thin) {
        ctx.strokeStyle = "#e2a03f";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
      } else {
        ctx.strokeStyle = "rgba(8, 12, 10, 0.7)";
        ctx.lineWidth = 1;
        ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
        // Subtle rivets every 48px
        ctx.fillStyle = "rgba(210, 224, 212, 0.14)";
        for (let rx = r.x + 12; rx < r.x + r.w - 8; rx += 48) {
          ctx.fillRect(rx, r.y + 8, 3, 3);
        }
      }
    }

    // Furnace vent nozzles
    for (const vx of [260, 1280]) {
      ctx.fillStyle = "#1b201e";
      ctx.fillRect(vx - 18, 798, 36, 18);
      ctx.fillStyle = "#e26a3b";
      ctx.fillRect(vx - 12, 800, 24, 4);
    }

    // Dynamic physics bodies (crates, bouncing orbs, targets, player)
    for (const b of s.bodies) {
      ctx.save();
      ctx.translate(b.x, b.y);
      if (b.tag === 2) {
        // Player armored rig with visor & diegetic jump LEDs
        ctx.fillStyle = b.onGround ? "#2f4741" : "#3a5650";
        ctx.strokeStyle = b.onGround ? "#4bc48a" : "#e2a03f";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-b.hw, -b.hh, b.hw * 2, b.hh * 2, 6);
        ctx.fill();
        ctx.stroke();
        // Helmet visor oriented to facing direction
        const vx = s.facingLeft ? -b.hw + 2 : 2;
        ctx.fillStyle = "#e2b24b";
        ctx.fillRect(vx, -b.hh + 7, 10, 7);
        // Chest core LED
        ctx.fillStyle = s.jumpsLeft >= 2 ? "#4bc48a" : s.jumpsLeft === 1 ? "#e2a03f" : "#ff5b4a";
        ctx.fillRect(-5, 2, 10, 12);
      } else if (b.tag === 3) {
        // Reinforced steel/amber crate
        ctx.fillStyle = "#5c462c";
        ctx.strokeStyle = "#d9a24c";
        ctx.lineWidth = 1.6;
        ctx.fillRect(-b.hw, -b.hh, b.hw * 2, b.hh * 2);
        ctx.strokeRect(-b.hw + 0.5, -b.hh + 0.5, b.hw * 2 - 1, b.hh * 2 - 1);
        ctx.strokeStyle = "#3a2a19";
        ctx.beginPath();
        ctx.moveTo(-b.hw + 3, -b.hh + 3); ctx.lineTo(b.hw - 3, b.hh - 3);
        ctx.moveTo(b.hw - 3, -b.hh + 3); ctx.lineTo(-b.hw + 3, b.hh - 3);
        ctx.stroke();
      } else if (b.tag === 4) {
        // High-restitution bio orb
        const og = ctx.createRadialGradient(-b.hw * 0.3, -b.hw * 0.3, 2, 0, 0, b.hw);
        og.addColorStop(0, "#d4ffe9");
        og.addColorStop(0.55, "#4bc48a");
        og.addColorStop(1, "#16573b");
        ctx.fillStyle = og;
        ctx.beginPath();
        ctx.arc(0, 0, b.hw, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(220,255,236,0.6)";
        ctx.lineWidth = 1.4;
        ctx.stroke();
      } else if (b.tag === 5) {
        // High-value explosive target orb
        const tg = ctx.createRadialGradient(-b.hw * 0.3, -b.hw * 0.3, 2, 0, 0, b.hw);
        tg.addColorStop(0, "#ffe4df");
        tg.addColorStop(0.5, "#e25849");
        tg.addColorStop(1, "#6b1915");
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.arc(0, 0, b.hw, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#ffb8a8";
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
      ctx.restore();
    }

    // Swept anti-tunneling plasma bolts
    for (const bt of s.bolts) {
      ctx.strokeStyle = "rgba(226, 160, 63, 0.55)";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(bt.px, bt.py); ctx.lineTo(bt.x, bt.y);
      ctx.stroke();
      ctx.strokeStyle = "#fff8d6";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(bt.px, bt.py); ctx.lineTo(bt.x, bt.y);
      ctx.stroke();
    }

    // World-space RGBA ParticleSystem2D (@derive(Copy, std.SoA))
    for (const p of s.particles) {
      ctx.fillStyle = rgbaU32(p.col);
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(1, p.size * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // 3. Screen-space diegetic BloodUI v3.0 HUD
    if (s.menuMode === 0) {
      const cui = this.cui;
      const th = cui.theme;
      cui.panel(ctx, 16, 16, 338, 118, { header: "PHYSICS LAB // RIG-08" });
      ctx.font = `600 11.5px ${FONT_MONO}`;
      ctx.textAlign = "left";
      ctx.fillStyle = th.text;
      ctx.fillText(`WYNIK ${s.score}   TRAFIENIA ${s.hits}`, 30, 52);
      ctx.fillStyle = s.onGround ? th.ok : th.warn;
      ctx.fillText(s.onGround ? "STATUS: NA PODŁOŻU" : "STATUS: W POWIETRZU", 30, 74);
      cui.ledStrip(ctx, 30, 86, 92, 11, s.jumpsLeft, 2, th.accent);
      ctx.textAlign = "right";
      ctx.fillStyle = th.muted;
      ctx.fillText(`SKOKI ${s.jumpsLeft}/2 · BAKE ${s.bakedCount}`, 338, 95);
      ctx.textAlign = "left";
      ctx.fillText(`CZĄSTECZKI ${s.particles.length} · CIAŁA ${s.bodies.length}`, 30, 119);
    }

    // 4. Native Blood engine_ui.menu overlay (Pause / Settings BUI1)
    this._renderBuiMenu(ctx, s);
  }
}

window.addEventListener("DOMContentLoaded", () => {
  const host = new PhysicsLabHost();
  host.init().catch((err) => {
    const el = document.getElementById("info-wasm");
    if (el) el.textContent = `BŁĄD WASM: ${err.message}`;
    console.error(err);
  });
});
