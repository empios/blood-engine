// BUNKIER 2D — Sector Runner (real-time 60Hz procedural survival horror on blood-engine v0.4)
// Powered by engine.procgen, engine.anim (AnimPlayer), TileMap2D (LOS + BFS + sliding),
// ColliderPool raycasts, Camera2D, TweenPool, Particle.SoA, ReplayTape, shadows, spatial audio, SaveBuf.
import { HorrorAudio } from "./audio.js";
import { BloodCanvasUI, loadUiAssets } from "./ui/blood-ui.js";
import {
  createBunkerAtlas,
  drawBunkerWorld,
  drawPickupSprite,
  drawZombieSprite,
  drawOperativeSprite,
  drawWorldAtmosphere,
} from "./runner-art.js";

const SNAP_MAGIC = 0x52554e34; // "RUN4"
const CLIP_NAMES = ["IDLE", "WALK", "SHOOT", "HURT", "RELOAD"];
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

const FONT_MONO = '"Kode Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
const FONT_DISP = '"Chakra Petch", ui-sans-serif, system-ui, sans-serif';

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
    this.infoSeed = document.getElementById("info-seed");
    this.infoAnim = document.getElementById("info-anim");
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
    this.fireQueued = false;
    this.mouseCanvas = { x: W * 0.65, y: H * 0.5 };
    this.started = false;
    this.replayMode = false;
    this.replayIdx = 0;
    this.replayLen = 0;
    this.toastText = "";
    this.toastTimer = 0;
    this.lastTs = 0;
    this.cui = new BloodCanvasUI(null, "bsl4");
    this.atlas = null;
    this.decals = [];
    this.shells = [];
    this.lastSeed = null;
    this.lastShootFrame = -1;
    this.zombieHpMap = [];
  }

  async init() {
    this._bindEvents();
    const [wasmRes, infoRes, uiAssets] = await Promise.all([
      fetch("./sector_runner.wasm"),
      fetch("./runner-build-info.json").catch(() => null),
      loadUiAssets("./assets/ui"),
    ]);
    this.cui.setAssets(uiAssets);
    if (!wasmRes.ok) throw new Error(`HTTP ${wasmRes.status}`);
    if (infoRes && infoRes.ok) this.buildInfo = await infoRes.json();
    const { instance } = await WebAssembly.instantiate(await wasmRes.arrayBuffer(), {});
    this.ex = instance.exports;
    if (typeof this.ex.__wasm_call_ctors === "function") this.ex.__wasm_call_ctors();
    if ((this.ex.run_abi_version() >>> 0) !== 3) throw new Error("ABI mismatch (expected RUN4 v3)");
    this.snapPtr = this.ex.blood_alloc(1536 * 4, 16) >>> 0;
    this.evPtr = this.ex.blood_alloc(256 * 4, 16) >>> 0;
    if (this.buildInfo) {
      this.infoWasm.textContent = `WASM: ${(this.buildInfo.rawBytes / 1024).toFixed(1)} KiB / ${(this.buildInfo.gzipBytes / 1024).toFixed(1)} KiB gz`;
    }
    const seed = (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0;
    this.handle = this.ex.run_init(seed, 0x52554e34);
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
      if (e.key === " ") {
        this.audio.unlock();
        if (this.started && this.snap && this.snap.phase === 1) this.fireQueued = true;
      }
      this.keys.add(e.key.toLowerCase());
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.key.toLowerCase()));
    this.canvas.addEventListener("pointermove", (e) => {
      const r = this.canvas.getBoundingClientRect();
      this.mouseCanvas.x = ((e.clientX - r.left) / r.width) * W;
      this.mouseCanvas.y = ((e.clientY - r.top) / r.height) * H;
    });
    this.canvas.addEventListener("pointerdown", () => { this.audio.unlock(); this.mouseDown = true; this.fireQueued = true; });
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
    this.fireQueued = false;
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
    this.fireQueued = false;
    this.ex.run_step(this.handle, 1, seed, 0x52554e34);
    this._flushEvents();
    this._refreshSnap();
    this._syncUI();
    this._toast(`NOWA MAPA: 0x${seed.toString(16).slice(0, 6)}`);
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
    if (this.mouseDown || this.keys.has(" ") || this.fireQueued) {
      m |= 16;
      this.fireQueued = false;
    }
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
        aiState: (fl >>> 4) & 3,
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

    const animPacked = off < need ? (u[off++] >>> 0) : 0;
    const seedLo = off < need ? (u[off++] >>> 0) : 0;
    const seedHi = off < need ? (u[off++] >>> 0) : 0;
    const wave = off < need ? (u[off++] >>> 0) : 1;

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
      animClip: animPacked & 0xff,
      animFrame: (animPacked >>> 8) & 0xffff,
      seedLo,
      seedHi,
      wave,
    };
  }

  _syncUI() {
    const s = this.snap;
    if (!s) return;
    const rLen = this.ex.run_replay_len(this.handle) >>> 0;
    this.btnReplay.disabled = this.replayMode || rLen === 0;
    this.infoChecksum.textContent = `CRC: ${s.checksum.toString(16).slice(0, 10)}`;
    this.infoReplay.textContent = `TAPE: ${rLen}`;
    if (this.infoSeed) this.infoSeed.textContent = `SEED: 0x${s.seedLo.toString(16).padStart(8, "0")}`;
    if (this.infoAnim) {
      const clipName = CLIP_NAMES[s.animClip] || "IDLE";
      this.infoAnim.textContent = `ANIM: ${clipName}#${s.animFrame}`;
    }

    if (this.replayMode) {
      this.pill.textContent = `REPLAY ${this.replayIdx}/${this.replayLen}`;
      this.pill.dataset.phase = "end";
    } else if (s.phase === 0) {
      this.pill.textContent = "OCZEKIWANIE";
      this.pill.dataset.phase = "title";
    } else if (s.phase === 1) {
      this.pill.textContent = s.exitOpen ? "ŚLUZA OTWARTA" : `RDZENIE ${s.cores}/3 · F${s.wave}`;
      this.pill.dataset.phase = "player";
    } else if (s.phase === 2) {
      this.pill.textContent = "EWAKUACJA OK";
      this.pill.dataset.phase = "end";
    } else {
      this.pill.textContent = "POLEGŁ";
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
    const nowMs = performance.now();
    ctx.fillStyle = PAL.void;
    ctx.fillRect(0, 0, W, H);
    if (!s) return;

    const ts = s.tileSize;
    if (!this.atlas || this.atlas.size !== Math.max(48, Math.round(ts))) {
      this.atlas = createBunkerAtlas(ts);
    }

    // Reset decals & shell casings on new map seed
    if (this.lastSeed !== s.seedLo) {
      this.lastSeed = s.seedLo;
      this.decals = [];
      this.shells = [];
      this.zombieHpMap = [];
    }

    // Spawn persistent ichor/blood decals when enemies are wounded or killed
    for (let i = 0; i < s.zombies.length; i++) {
      const z = s.zombies[i];
      const prev = this.zombieHpMap[i];
      if (prev && prev.active && (!z.active || z.hp < prev.hp)) {
        const col = z.kind === 2 ? "#591815" : z.kind === 1 ? "#5a5418" : "#2f441d";
        const rx = !z.active ? 13 + (i % 5) * 1.5 : 6 + (i % 3) * 1.5;
        this.decals.push({ x: z.x, y: z.y, rx, ry: rx * 0.72, rot: (i * 1.3 + nowMs * 0.001) % Math.PI, col, alpha: !z.active ? 0.65 : 0.48 });
        if (this.decals.length > 64) this.decals.shift();
      }
      this.zombieHpMap[i] = { active: z.active, hp: z.hp };
    }

    // Spawn spinning brass shell casing on shot frame
    if (s.animClip === 2 && s.animFrame === 6 && this.lastShootFrame !== s.tick) {
      this.lastShootFrame = s.tick;
      const side = s.aimRad + Math.PI * 0.5;
      this.shells.push({
        x: s.px + Math.cos(s.aimRad) * 10,
        y: s.py + Math.sin(s.aimRad) * 10,
        vx: Math.cos(side) * (2.2 + (s.tick % 3) * 0.45),
        vy: Math.sin(side) * (2.2 + (s.tick % 3) * 0.45),
        rot: s.aimRad,
        vr: 0.35,
        life: 1.0,
      });
      if (this.shells.length > 24) this.shells.shift();
    }
    for (const sh of this.shells) {
      sh.x += sh.vx;
      sh.y += sh.vy;
      sh.vx *= 0.9;
      sh.vy *= 0.9;
      sh.rot += sh.vr;
      sh.vr *= 0.88;
      sh.life = Math.max(0.28, sh.life - 0.008);
    }

    const c = s.cam;
    ctx.save();
    ctx.translate(W * 0.5 + c.shakeX, H * 0.5 + c.shakeY);
    ctx.scale(c.zoom, c.zoom);
    ctx.translate(-c.x, -c.y);

    // 1. 2.5D weathered bunker world, extruded walls, bio-vats, heavy airlocks & contact AO
    drawBunkerWorld(ctx, s, this.atlas, nowMs, this.decals);

    // Ejected brass shell casings resting on floor
    for (const sh of this.shells) {
      ctx.save();
      ctx.translate(sh.x, sh.y);
      ctx.rotate(sh.rot);
      ctx.globalAlpha = sh.life;
      ctx.fillStyle = "#d9a940";
      ctx.fillRect(-3, -1.3, 6, 2.6);
      ctx.fillStyle = "#b8292f";
      ctx.fillRect(-3, -1.3, 2, 2.6);
      ctx.restore();
    }

    // 2. REAL 25-ray raycasted tungsten flashlight cone (clipped hard against every wall!)
    if (s.cone && s.cone.length >= 2) {
      const grad = ctx.createRadialGradient(s.px, s.py, 10, s.px, s.py, 340);
      grad.addColorStop(0, "rgba(248, 224, 152, 0.36)");
      grad.addColorStop(0.5, "rgba(222, 186, 104, 0.16)");
      grad.addColorStop(1, "rgba(200, 160, 80, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(s.px, s.py);
      for (const v of s.cone) ctx.lineTo(v.x, v.y);
      ctx.closePath();
      ctx.fill();
    }

    // 3. Detailed glowing Bio-Cores & Surgical Medkits
    for (const pk of s.pickups) {
      if (!pk.active) continue;
      drawPickupSprite(ctx, pk, nowMs);
    }

    // 4. Multi-silhouette Zombies + pulsing sonar ping when alerted behind walls
    for (let i = 0; i < s.zombies.length; i++) {
      const z = s.zombies[i];
      if (!z.active) continue;
      const tx = Math.floor(z.x / ts);
      const ty = Math.floor(z.y / ts);
      const vis = (s.tiles[ty * s.mapW + tx] & 16) !== 0;
      if (!vis) {
        if (z.alerted) {
          const ring = (nowMs * 0.002 + i * 0.3) % 1;
          ctx.save();
          ctx.strokeStyle = `rgba(224, 76, 66, ${(1 - ring) * 0.78})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(z.x, z.y, 6 + ring * 18, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = "#ff5b4a";
          ctx.beginPath();
          ctx.arc(z.x, z.y, 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        continue;
      }
      z.angle = Math.atan2(s.py - z.y, s.px - z.x);
      drawZombieSprite(ctx, z, nowMs, i);
    }

    // 5. Top-down Operative driven by Blood engine.anim.AnimPlayer + Dead Space spine HP LED
    drawOperativeSprite(ctx, s, nowMs);

    // 6. Dual-layer glowing raycast tracer beam + spark impact
    if (s.tracer.active) {
      ctx.save();
      ctx.strokeStyle = "rgba(226, 160, 63, 0.52)";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(s.tracer.x0, s.tracer.y0);
      ctx.lineTo(s.tracer.x1, s.tracer.y1);
      ctx.stroke();
      ctx.strokeStyle = "#fff8d6";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(s.tracer.x0, s.tracer.y0);
      ctx.lineTo(s.tracer.x1, s.tracer.y1);
      ctx.stroke();
      ctx.fillStyle = "#fff3b0";
      ctx.beginPath();
      ctx.arc(s.tracer.x1, s.tracer.y1, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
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

    // 7.5 Drifting quarantine spores & cinematic vignette (keeps HUD razor crisp on top)
    drawWorldAtmosphere(ctx, W, H, nowMs);

    // 8. Screen-space diegetic HUD powered by BloodCanvasUI v3.0 (hidden on title screen to keep #title-panel unobstructed)
    if (s.phase !== 0) {
      const cui = this.cui;
      const th = cui.theme;
      const hpCol = s.hp <= 30 ? th.danger : s.hp <= 60 ? th.warn : th.ok;
      cui.panel(ctx, 16, 16, 356, 146, { header: "OPERATOR // RIG-04" });
      cui.bar(ctx, 30, 48, 326, 28, s.hp / 100, hpCol, {
        label: "Zdrowie operatywy",
        valueText: `${s.hp} / 100`,
        icon: "hp",
        segments: 20,
      });
      cui.ecg(ctx, 30, 82, 198, 28, nowMs, s.hp / 100, hpCol);
      cui.badge(ctx, 238, 86, s.hp <= 30 ? "KRYTYCZNY" : s.hp <= 60 ? "UWAGA" : "STABILNY", hpCol);
      cui.ledStrip(ctx, 30, 120, 152, 11, s.reload > 0 ? 0 : s.ammo, 8, s.reload > 0 ? th.warn : th.accent);
      ctx.font = `600 11px ${FONT_MONO}`;
      ctx.textAlign = "right";
      ctx.fillStyle = s.reload > 0 ? th.warn : th.muted;
      ctx.fillText(s.reload > 0 ? "PRZEŁADOWANIE…" : `AMMO ${s.ammo}/8`, 356, 129.5);
      ctx.textAlign = "left";
      ctx.fillStyle = th.text;
      ctx.fillText(`RDZENIE ${s.cores}/3 · FALA ${s.wave}`, 30, 150);
      ctx.textAlign = "right";
      ctx.fillStyle = th.muted;
      ctx.fillText(`WYNIK ${s.score}`, 356, 150);

      // Integrated radar minimap (bottom-right) with docked bezel header & live sweep cone
      let ex = s.mapW - 2;
      let ey = Math.floor(s.mapH * 0.5);
      for (let i = 0; i < s.tiles.length; i++) {
        if ((s.tiles[i] & 0xf) === 3) {
          ex = i % s.mapW;
          ey = Math.floor(i / s.mapW);
          break;
        }
      }
      cui.minimap(ctx, W - 208, H - 150, 192, 134, s.tiles, s.mapW, s.mapH, s.px / ts, s.py / ts, ex, ey, s.exitOpen, {
        title: s.exitOpen ? "ŚLUZA OTWARTA" : "MINIMAPA // S01",
        sweepTime: nowMs,
      });

      if (this.toastTimer > 0 && this.toastText) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, this.toastTimer);
        cui.panel(ctx, W - 276, 16, 260, 40, { chamfer: 6, accentBorder: th.accent });
        ctx.font = `600 11.5px ${FONT_MONO}`;
        ctx.textAlign = "center";
        ctx.fillStyle = th.text;
        ctx.fillText(this.toastText.toUpperCase(), W - 146, 40);
        ctx.restore();
      }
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
