// BUNKIER 2D — Sector Runner (real-time 60Hz top-down zombie survival on blood-engine v0.3)
// Powered by TileMap2D (LOS + BFS + sliding), ColliderPool raycasts, Camera2D, TweenPool,
// Particle.SoA, ReplayTape, raycasted flashlight visibility polygon, spatial audio, and SaveBuf.
import { HorrorAudio } from "./audio.js";

const SNAP_MAGIC = 0x52554e33; // "RUN3"
const W = 1280;
const H = 720;

const PAL = {
  void: "#070908",
  floor: "#191f1c",
  floorAlt: "#1e2521",
  wall: "#2a312c",
  wallTop: "#3d4740",
  acid: "#628b26",
  airlockClosed: "#8a2926",
  airlockOpen: "#4fb995",
  text: "#d8d5c8",
  muted: "#929a8d",
  ap: "#c9d955",
  hazard: "#d99c26",
  blood: "#c42e29",
  bloodFlash: "#ff5b4a",
  serum: "#5ec29f",
  bio: "#7fa335",
};

const FONT_MONO = '"IBM Plex Mono", "JetBrains Mono", ui-monospace, monospace';
const FONT_DISP = '"Barlow Condensed", "Chakra Petch", "Bahnschrift", system-ui, sans-serif';

class SectorRunnerHost {
  constructor() {
    this.canvas = document.getElementById("game-canvas");
    this.ctx = this.canvas.getContext("2d");
    this.audio = new HorrorAudio();
    this.muted = false;

    this.pill = document.getElementById("run-pill");
    this.titlePanel = document.getElementById("title-panel");
    this.endPanel = document.getElementById("end-panel");
    this.endEyebrow = document.getElementById("end-eyebrow");
    this.endTitle = document.getElementById("end-title");
    this.endCopy = document.getElementById("end-copy");
    this.devDrawer = document.getElementById("dev-drawer");
    this.btnDev = document.getElementById("btn-dev");
    this.btnSave = document.getElementById("btn-save");
    this.btnLoad = document.getElementById("btn-load");
    this.btnMute = document.getElementById("btn-mute");
    this.btnReplay = document.getElementById("btn-replay");
    this.infoWasm = document.getElementById("info-wasm");
    this.infoChecksum = document.getElementById("info-checksum");
    this.infoReplay = document.getElementById("info-replay");
    this.infoSave = document.getElementById("info-save");

    this.ex = null;
    this.handle = 0n;
    this.snapPtr = 0;
    this.evPtr = 0;
    this.snap = null;
    this.buildInfo = null;

    this.keys = new Set();
    this.mouseDown = false;
    this.mouseCanvas = { x: W * 0.65, y: H * 0.5 };
    this.started = false;
    this.replayMode = false;
    this.replayIdx = 0;
    this.replayLen = 0;
    this.toastText = "";
    this.toastTimer = 0;
    this.lastTs = 0;
  }

  async init() {
    this._bindEvents();
    const [wasmRes, infoRes] = await Promise.all([
      fetch("./sector_runner.wasm"),
      fetch("./runner-build-info.json").catch(() => null),
    ]);
    if (!wasmRes.ok) throw new Error(`HTTP ${wasmRes.status}`);
    if (infoRes && infoRes.ok) this.buildInfo = await infoRes.json();
    const { instance } = await WebAssembly.instantiate(await wasmRes.arrayBuffer(), {});
    this.ex = instance.exports;
    if (typeof this.ex.__wasm_call_ctors === "function") this.ex.__wasm_call_ctors();
    if ((this.ex.run_abi_version() >>> 0) !== 2) throw new Error("ABI mismatch (expected RUN3 v2)");
    this.snapPtr = this.ex.blood_alloc(1536 * 4, 16) >>> 0;
    this.evPtr = this.ex.blood_alloc(256 * 4, 16) >>> 0;
    if (this.buildInfo) {
      this.infoWasm.textContent = `WASM: ${(this.buildInfo.rawBytes / 1024).toFixed(1)} KiB / ${(this.buildInfo.gzipBytes / 1024).toFixed(1)} KiB gz`;
    }
    const seed = (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0;
    this.handle = this.ex.run_init(seed, 0x52554e33);
    this._refreshSnap();
    this._syncUI();
    this.lastTs = performance.now();
    requestAnimationFrame((t) => this._loop(t));
  }

  _bindEvents() {
    document.getElementById("btn-start").addEventListener("click", () => this._start());
    document.getElementById("btn-new").addEventListener("click", () => this._restart());
    document.getElementById("btn-end-restart").addEventListener("click", () => this._restart());
    document.getElementById("btn-replay").addEventListener("click", () => this._startReplay());
    document.getElementById("btn-end-replay").addEventListener("click", () => this._startReplay());
    this.btnSave.addEventListener("click", () => this._quickSave());
    this.btnLoad.addEventListener("click", () => this._quickLoad());
    this.btnMute.addEventListener("click", () => this._toggleMute());
    this.btnDev.addEventListener("click", () => {
      const open = this.devDrawer.hidden;
      this.devDrawer.hidden = !open;
      this.btnDev.setAttribute("aria-expanded", String(open));
    });

    window.addEventListener("keydown", (e) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " ", "F5", "F9"].includes(e.key)) e.preventDefault();
      if (e.key === "F1") { e.preventDefault(); this.btnDev.click(); return; }
      if (e.key === "F5") { this._quickSave(); return; }
      if (e.key === "F9") { this._quickLoad(); return; }
      if (e.key === "m" || e.key === "M") { this._toggleMute(); return; }
      if ((e.key === "r" || e.key === "R") && (!this.started || (this.snap && this.snap.phase >= 2))) {
        this._restart();
        return;
      }
      this.keys.add(e.key.toLowerCase());
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.key.toLowerCase()));
    this.canvas.addEventListener("pointermove", (e) => {
      const r = this.canvas.getBoundingClientRect();
      this.mouseCanvas.x = ((e.clientX - r.left) / r.width) * W;
      this.mouseCanvas.y = ((e.clientY - r.top) / r.height) * H;
    });
    this.canvas.addEventListener("pointerdown", () => { this.audio.unlock(); this.mouseDown = true; });
    window.addEventListener("pointerup", () => { this.mouseDown = false; });
  }

  _toast(msg) {
    this.toastText = msg;
    this.toastTimer = 1.6;
  }

  _quickSave() {
    if (!this.ex || !this.handle || !this.started) return;
    const words = this.ex.run_save(this.handle) >>> 0;
    if (words > 0) {
      this.btnLoad.disabled = false;
      this.infoSave.textContent = `SAVE: ${words * 4} B (FNV-1a OK)`;
      this._toast(`ZAPISANO (${words * 4} B)`);
    }
  }

  _quickLoad() {
    if (!this.ex || !this.handle) return;
    const ok = this.ex.run_load(this.handle) >>> 0;
    if (ok === 1) {
      this.replayMode = false;
      this._refreshSnap();
      this._syncUI();
      this._toast("WCZYTANO CHECKPOINT");
    } else {
      this._toast("BŁĄD SUMY KONTROLNEJ");
    }
  }

  _toggleMute() {
    this.muted = !this.muted;
    this.audio.setMuted(this.muted);
    this.btnMute.setAttribute("aria-pressed", String(this.muted));
    this.btnMute.textContent = this.muted ? "Wycisz. [M]" : "Audio [M]";
  }

  _start() {
    this.audio.unlock();
    this.started = true;
    this.replayMode = false;
    this.ex.run_step(this.handle, 0, (16 << 16), 0);
    this._flushEvents();
    this._refreshSnap();
    this._syncUI();
  }

  _restart() {
    this.audio.unlock();
    const seed = (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0;
    this.started = true;
    this.replayMode = false;
    this.ex.run_step(this.handle, 1, seed, 0x52554e33);
    this._flushEvents();
    this._refreshSnap();
    this._syncUI();
  }

  _startReplay() {
    const len = this.ex.run_replay_begin(this.handle) >>> 0;
    if (len === 0) return;
    this.replayMode = true;
    this.started = true;
    this.replayIdx = 0;
    this.replayLen = len;
    this._refreshSnap();
    this._syncUI();
  }

  _inputMask() {
    let m = 0;
    if (this.keys.has("w") || this.keys.has("arrowup")) m |= 1;
    if (this.keys.has("s") || this.keys.has("arrowdown")) m |= 2;
    if (this.keys.has("a") || this.keys.has("arrowleft")) m |= 4;
    if (this.keys.has("d") || this.keys.has("arrowright")) m |= 8;
    if (this.mouseDown || this.keys.has(" ")) m |= 16;
    if (this.keys.has("r")) m |= 32;
    return m;
  }

  _aimMrad() {
    if (!this.snap) return 0;
    const c = this.snap.cam;
    const wx = (this.mouseCanvas.x - W * 0.5 - c.shakeX) / c.zoom + c.x;
    const wy = (this.mouseCanvas.y - H * 0.5 - c.shakeY) / c.zoom + c.y;
    return Math.round(Math.atan2(wy - this.snap.py, wx - this.snap.px) * 1000) | 0;
  }

  _flushEvents() {
    const need = this.ex.run_events_len(this.handle) >>> 0;
    if (need > 0 && need <= 256) {
      this.ex.run_events_ptr(this.handle, this.evPtr, 256);
      const u = new Uint32Array(this.ex.memory.buffer, this.evPtr, need);
      const f = new Float32Array(this.ex.memory.buffer, this.evPtr, need);
      const aCount = u[0] >>> 0;
      for (let i = 0; i < aCount; i++) {
        const cueId = u[2 + i * 3] >>> 0;
        const gain = f[3 + i * 3];
        const pan = f[4 + i * 3];
        this.audio.playSpatial(cueId, gain, pan);
      }
    }
    this.ex.run_clear_events(this.handle);
  }

  _refreshSnap() {
    const need = this.ex.run_snapshot_len(this.handle) >>> 0;
    if (need < 400 || need > 1536) return;
    this.ex.run_snapshot_ptr(this.handle, this.snapPtr, 1536);
    const u = new Uint32Array(this.ex.memory.buffer, this.snapPtr, need);
    const f = new Float32Array(this.ex.memory.buffer, this.snapPtr, need);
    if ((u[0] >>> 0) !== SNAP_MAGIC) return;

    const mapW = u[4] >>> 0;
    const mapH = u[5] >>> 0;
    const tileSize = f[6];
    let off = 30;
    const tiles = [];
    for (let i = 0; i < mapW * mapH; i++) tiles.push(u[off++] >>> 0);

    const zCount = u[off++] >>> 0;
    const zombies = [];
    for (let i = 0; i < zCount; i++) {
      const fl = u[off] >>> 0;
      zombies.push({
        active: (fl & 1) !== 0,
        alerted: (fl & 2) !== 0,
        kind: (fl >>> 2) & 3,
        x: f[off + 1],
        y: f[off + 2],
        hp: u[off + 3] >>> 0,
        maxHp: u[off + 4] >>> 0,
        hitFlash: f[off + 5],
      });
      off += 6;
    }

    const pkCount = u[off++] >>> 0;
    const pickups = [];
    for (let i = 0; i < pkCount; i++) {
      const fl = u[off] >>> 0;
      pickups.push({
        active: (fl & 1) !== 0,
        kind: (fl >>> 1) & 3,
        x: f[off + 1],
        y: f[off + 2],
        scale: f[off + 3],
      });
      off += 4;
    }

    const ptCount = u[off++] >>> 0;
    const particles = [];
    for (let i = 0; i < ptCount; i++) {
      particles.push({ x: f[off], y: f[off + 1], size: f[off + 2], kind: u[off + 3] >>> 0, alpha: f[off + 4] });
      off += 5;
    }

    const coneCount = u[off++] >>> 0;
    const cone = [];
    for (let i = 0; i < coneCount; i++) {
      cone.push({ x: f[off], y: f[off + 1] });
      off += 2;
    }

    this.snap = {
      phase: u[2] >>> 0,
      tick: u[3] >>> 0,
      mapW,
      mapH,
      tileSize,
      px: f[7],
      py: f[8],
      aimRad: f[9],
      hp: u[10] >>> 0,
      ammo: u[11] >>> 0,
      reload: f[12],
      hurtFlash: f[13],
      score: u[14] >>> 0,
      kills: u[15] >>> 0,
      cores: u[16] >>> 0,
      exitOpen: u[17] === 1,
      cam: { x: f[18], y: f[19], zoom: f[20], shakeX: f[21], shakeY: f[22] },
      tracer: { active: u[23] === 1, x0: f[24], y0: f[25], x1: f[26], y1: f[27] },
      checksum: (BigInt(u[29] >>> 0) << 32n) | BigInt(u[28] >>> 0),
      tiles,
      zombies,
      pickups,
      particles,
      cone,
    };
  }

  _syncUI() {
    const s = this.snap;
    if (!s) return;
    const rLen = this.ex.run_replay_len(this.handle) >>> 0;
    this.btnReplay.disabled = this.replayMode || rLen === 0;
    this.infoChecksum.textContent = `CRC: ${s.checksum.toString(16).slice(0, 10)}`;
    this.infoReplay.textContent = `TAPE: ${rLen}`;

    if (this.replayMode) {
      this.pill.textContent = `REPLAY ${this.replayIdx}/${this.replayLen}`;
      this.pill.dataset.phase = "end";
    } else if (s.phase === 0) {
      this.pill.textContent = "OCZEKIWANIE";
      this.pill.dataset.phase = "title";
    } else if (s.phase === 1) {
      this.pill.textContent = s.exitOpen ? "ŚLUZA OTWARTA · UCIEKAJ!" : `RDZENIE ${s.cores}/3 · HP ${s.hp}`;
      this.pill.dataset.phase = "player";
    } else if (s.phase === 2) {
      this.pill.textContent = "EWAKUACJA ZALICZONA";
      this.pill.dataset.phase = "end";
    } else {
      this.pill.textContent = "STRACONO ŁĄCZNOŚĆ";
      this.pill.dataset.phase = "enemy";
    }

    this.titlePanel.hidden = s.phase !== 0;
    const ended = (s.phase === 2 || s.phase === 3) && !this.replayMode;
    this.endPanel.hidden = !ended;
    if (ended) {
      this.endEyebrow.textContent = s.phase === 2 ? "MISJA ZAKOŃCZONA" : "POLEGŁ W SEKTORZE";
      this.endTitle.textContent = s.phase === 2 ? "EWAKUACJA UDANA" : "OPERACJA PRZERWANA";
      this.endCopy.textContent = `Wynik: ${s.score} · Neutralizacje: ${s.kills} · Rdzenie: ${s.cores}/3 · CRC: ${s.checksum.toString(16).slice(0, 10)}.`;
    }
  }

  _loop(ts) {
    const dtMs = Math.min(33, Math.max(8, Math.round(ts - this.lastTs)));
    this.lastTs = ts;
    if (this.toastTimer > 0) this.toastTimer = Math.max(0, this.toastTimer - dtMs * 0.001);

    if (this.ex && this.handle && this.started) {
      if (this.replayMode) {
        if (this.replayIdx < this.replayLen) {
          this.ex.run_replay_step(this.handle, this.replayIdx++);
          this._flushEvents();
        } else {
          this.replayMode = false;
        }
      } else if (this.snap && this.snap.phase === 1) {
        const a = (this._inputMask() & 0xffff) | ((dtMs & 0xffff) << 16);
        this.ex.run_step(this.handle, 0, a, this._aimMrad());
        this._flushEvents();
      }
      this._refreshSnap();
      if ((this.snap.tick % 6) === 0) this._syncUI();
    }

    this._render();
    requestAnimationFrame((t) => this._loop(t));
  }

  _render() {
    const ctx = this.ctx;
    const s = this.snap;
    ctx.fillStyle = PAL.void;
    ctx.fillRect(0, 0, W, H);
    if (!s) return;

    const c = s.cam;
    ctx.save();
    ctx.translate(W * 0.5 + c.shakeX, H * 0.5 + c.shakeY);
    ctx.scale(c.zoom, c.zoom);
    ctx.translate(-c.x, -c.y);

    // 1. TileMap2D bunker tiles + Blood-computed Bresenham LOS visibility shroud
    const ts = s.tileSize;
    for (let y = 0; y < s.mapH; y++) {
      for (let x = 0; x < s.mapW; x++) {
        const raw = s.tiles[y * s.mapW + x];
        const tid = raw & 0xf;
        const vis = (raw & 16) !== 0;
        const wx = x * ts;
        const wy = y * ts;
        if (tid === 1) {
          ctx.fillStyle = PAL.wall;
          ctx.fillRect(wx, wy, ts, ts);
          ctx.fillStyle = PAL.wallTop;
          ctx.fillRect(wx + 2, wy + 2, ts - 4, ts - 10);
          ctx.strokeStyle = "#161b18";
          ctx.strokeRect(wx, wy, ts, ts);
        } else if (tid === 2) {
          ctx.fillStyle = PAL.floor;
          ctx.fillRect(wx, wy, ts, ts);
          ctx.fillStyle = "rgba(98,139,38,0.45)";
          ctx.fillRect(wx + 4, wy + 4, ts - 8, ts - 8);
          ctx.strokeStyle = PAL.bio;
          ctx.strokeRect(wx + 4, wy + 4, ts - 8, ts - 8);
        } else if (tid === 3) {
          ctx.fillStyle = s.exitOpen ? PAL.airlockOpen : PAL.airlockClosed;
          ctx.fillRect(wx + 2, wy + 2, ts - 4, ts - 4);
          ctx.font = `800 10px ${FONT_MONO}`;
          ctx.textAlign = "center";
          ctx.fillStyle = "#0a0c0b";
          ctx.fillText(s.exitOpen ? "WYJŚCIE" : "ZAMKN.", wx + ts * 0.5, wy + ts * 0.5 + 4);
        } else {
          ctx.fillStyle = ((x + y) & 1) === 0 ? PAL.floor : PAL.floorAlt;
          ctx.fillRect(wx, wy, ts, ts);
          ctx.strokeStyle = "rgba(47,56,50,0.35)";
          ctx.strokeRect(wx, wy, ts, ts);
        }
        if (!vis) {
          ctx.fillStyle = tid === 1 ? "rgba(5,7,6,0.48)" : "rgba(5,7,6,0.74)";
          ctx.fillRect(wx, wy, ts, ts);
        }
      }
    }

    // 2. REAL 25-ray raycasted flashlight visibility polygon (clips hard against every wall!)
    if (s.cone && s.cone.length >= 2) {
      const grad = ctx.createRadialGradient(s.px, s.py, 14, s.px, s.py, 310);
      grad.addColorStop(0, "rgba(232, 214, 142, 0.34)");
      grad.addColorStop(0.55, "rgba(217, 198, 130, 0.16)");
      grad.addColorStop(1, "rgba(217, 198, 130, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(s.px, s.py);
      for (const v of s.cone) ctx.lineTo(v.x, v.y);
      ctx.closePath();
      ctx.fill();
    }

    // 3. Pickups (smoothly pulsed by Blood's TweenPool!)
    for (const pk of s.pickups) {
      if (!pk.active) continue;
      ctx.save();
      ctx.translate(pk.x, pk.y);
      ctx.scale(pk.scale, pk.scale);
      if (pk.kind === 0) {
        ctx.fillStyle = PAL.serum;
        ctx.fillRect(-10, -10, 20, 20);
        ctx.strokeStyle = "#e8fff6";
        ctx.lineWidth = 2;
        ctx.strokeRect(-10, -10, 20, 20);
      } else {
        ctx.fillStyle = "#d8d5c8";
        ctx.fillRect(-9, -9, 18, 18);
        ctx.fillStyle = PAL.blood;
        ctx.fillRect(-2, -6, 4, 12);
        ctx.fillRect(-6, -2, 12, 4);
      }
      ctx.restore();
    }

    // 4. Zombies (hidden behind opaque fog unless alerted sonar blip!)
    for (const z of s.zombies) {
      if (!z.active) continue;
      const tx = Math.floor(z.x / ts);
      const ty = Math.floor(z.y / ts);
      const vis = (s.tiles[ty * s.mapW + tx] & 16) !== 0;
      if (!vis) {
        if (z.alerted) {
          ctx.strokeStyle = "rgba(196,46,41,0.65)";
          ctx.beginPath();
          ctx.arc(z.x, z.y, 10, 0, Math.PI * 2);
          ctx.stroke();
        }
        continue;
      }
      const col = z.hitFlash > 0 ? "#fff2ec" : z.kind === 2 ? "#7a2c26" : z.kind === 1 ? "#b09a30" : PAL.bio;
      const sz = z.kind === 2 ? 15 : 12;
      ctx.fillStyle = col;
      ctx.fillRect(z.x - sz, z.y - sz, sz * 2, sz * 2);
      ctx.strokeStyle = "#0a0c0b";
      ctx.strokeRect(z.x - sz, z.y - sz, sz * 2, sz * 2);
      if (z.hp < z.maxHp) {
        ctx.fillStyle = "#111";
        ctx.fillRect(z.x - 12, z.y - sz - 8, 24, 4);
        ctx.fillStyle = PAL.bloodFlash;
        ctx.fillRect(z.x - 12, z.y - sz - 8, Math.round(24 * (z.hp / z.maxHp)), 4);
      }
    }

    // 5. Operative
    ctx.save();
    ctx.translate(s.px, s.py);
    ctx.rotate(s.aimRad);
    ctx.fillStyle = "#2b3836";
    ctx.fillRect(-12, -12, 24, 24);
    ctx.strokeStyle = PAL.serum;
    ctx.lineWidth = 2;
    ctx.strokeRect(-12, -12, 24, 24);
    ctx.fillStyle = PAL.ap;
    ctx.fillRect(4, -5, 5, 10);
    ctx.fillStyle = PAL.text;
    ctx.fillRect(8, 2, 16, 4);
    ctx.restore();

    // 6. Raycast tracer beam
    if (s.tracer.active) {
      ctx.strokeStyle = PAL.ap;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(s.tracer.x0, s.tracer.y0);
      ctx.lineTo(s.tracer.x1, s.tracer.y1);
      ctx.stroke();
    }

    // 7. Particle.SoA
    for (const p of s.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
      ctx.fillStyle = p.kind === 3 ? PAL.bloodFlash : p.kind === 4 ? PAL.hazard : p.kind === 6 ? PAL.bio : p.kind === 7 ? PAL.serum : PAL.ap;
      ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
      ctx.restore();
    }

    ctx.restore();

    // 8. Screen-space tactical HUD (zero HP/AMMO collision!)
    ctx.fillStyle = "rgba(12,16,14,0.92)";
    ctx.fillRect(16, 16, 316, 62);
    ctx.strokeStyle = PAL.serum;
    ctx.strokeRect(16, 16, 316, 62);
    ctx.font = `800 18px ${FONT_DISP}`;
    ctx.textAlign = "left";
    ctx.fillStyle = s.hp <= 30 ? PAL.bloodFlash : PAL.serum;
    ctx.fillText(`HP ${s.hp}/100`, 28, 40);
    ctx.textAlign = "right";
    ctx.fillStyle = PAL.ap;
    ctx.fillText(s.reload > 0 ? "PRZEŁADOWANIE…" : `AMMO ${s.ammo}/8`, 320, 40);
    ctx.textAlign = "left";
    ctx.font = `700 12px ${FONT_MONO}`;
    ctx.fillStyle = PAL.text;
    ctx.fillText(`RDZENIE ${s.cores}/3`, 28, 64);
    ctx.textAlign = "right";
    ctx.fillText(`WYNIK ${s.score}`, 320, 64);

    if (this.toastTimer > 0 && this.toastText) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, this.toastTimer);
      ctx.fillStyle = "rgba(16,22,18,0.94)";
      ctx.fillRect(W - 260, 16, 244, 34);
      ctx.strokeStyle = PAL.hazard;
      ctx.strokeRect(W - 260, 16, 244, 34);
      ctx.font = `700 12px ${FONT_MONO}`;
      ctx.textAlign = "center";
      ctx.fillStyle = PAL.hazard;
      ctx.fillText(this.toastText, W - 138, 37);
      ctx.restore();
    }

    if (s.hurtFlash > 0.01) {
      ctx.fillStyle = `rgba(196,46,41,${Math.min(0.45, s.hurtFlash * 1.4)})`;
      ctx.fillRect(0, 0, W, H);
    }
  }
}

window.addEventListener("DOMContentLoaded", () => {
  const host = new SectorRunnerHost();
  host.init().catch((err) => {
    const el = document.getElementById("info-wasm");
    if (el) el.textContent = `BŁĄD WASM: ${err.message}`;
    console.error(err);
  });
});
