import { HorrorAudio } from "./audio.js";

const LOGICAL_W = 1280;
const LOGICAL_H = 720;
const SNAP_MAGIC = 0x424c4f44;
const SCRATCH_WORDS = 1024;
const EVENT_WORDS = 512;

const PHASE = {
  TITLE: 0,
  PLAYER_TURN: 1,
  ENEMY_TURN: 2,
  REWARD: 3,
  VICTORY: 4,
  DEFEAT: 5,
};

const ACT = {
  START_RUN: 0,
  PLAY_CARD: 1,
  END_TURN: 2,
  RESOLVE_ENEMY: 3,
  PICK_REWARD: 4,
  SKIP_REWARD: 5,
  RESTART: 6,
};

const CARDS = [
  { name: "Zardzewiały Sztylet", cost: 1, tag: "ATAK", color: "#c94c42", art: "dagger", desc: "6 obrażeń." },
  { name: "Woskowa Tarcza", cost: 1, tag: "OSŁONA", color: "#6d9dc5", art: "shield", desc: "+6 Osłony." },
  { name: "Płomień Zapałki", cost: 1, tag: "ŚWIATŁO", color: "#f0a44b", art: "candle", desc: "4 obr. · +1 Oświecenia · +1 Sanity." },
  { name: "Szept Ostrza", cost: 1, tag: "KRWAWIENIE", color: "#b63c48", art: "whisper_blade", desc: "4 obr. · 2 Krwawienia." },
  { name: "Spokojny Oddech", cost: 1, tag: "ODNOWA", color: "#6ea87d", art: "breath", desc: "+3 HP · +2 Sanity · Dobierz 1." },
  { name: "Rytuał Krwi", cost: 0, tag: "RYTUAŁ", color: "#a166d6", art: "ritual", desc: "−3 Sanity · +1 Zapałka · +1 Ośw. · Dobierz 1." },
  { name: "Oko Otchłani", cost: 2, tag: "RYTUAŁ", color: "#9a5bc9", art: "eye", desc: "−4 Sanity · 15 obr. · 2 Krwawienia." },
  { name: "Srebrny Kielich", cost: 2, tag: "ODNOWA", color: "#72b095", art: "chalice", desc: "+7 HP · +4 Sanity · Oczyść 2." },
  { name: "Lustrzana Pieczęć", cost: 2, tag: "OSŁONA", color: "#79a8d1", art: "mirror", desc: "+11 Osłony · +2 Oświecenia." },
  { name: "Dzwon Ciszy", cost: 1, tag: "KONTROLA", color: "#c49c59", art: "bell", desc: "5 obr. · +3 Osł. · 2 Strachu." },
  { name: "Stara Księga", cost: 1, tag: "WIEDZA", color: "#b89b6e", art: "tome", desc: "Dobierz 2 karty · +1 Oświecenia." },
  { name: "Klątwa: Zgaszony Knot", cost: 1, tag: "KLĄTWA", color: "#5c4a55", art: "snuff", desc: "Wygnaj za 1 zap. (W ręce: −2 Sanity)." },
  { name: "Klątwa: Szept", cost: 1, tag: "KLĄTWA", color: "#553b4f", art: "curse_whisper", desc: "Wygnaj za 1 zap. (W ręce: −2 HP, −1 San)." },
];

const ENEMIES = [
  { name: "Latarnik", title: "Strażnik mgły i gasnących knotów", accent: "#f0a44b", art: "lantern" },
  { name: "Cień z Lustra", title: "Rozbite odbicie własnego strachu", accent: "#8ea8cc", art: "mirror" },
  { name: "Dzwonnik", title: "Zwiastun ciężkiej godziny", accent: "#c99a4b", art: "bell" },
  { name: "Szept ze Studni", title: "Głos spod zimnej wody", accent: "#a474db", art: "well" },
];

const BANNERS = {
  1: "NOWE SPOTKANIE",
  2: "TURA WROGA",
  3: "WRÓG POKONANY",
  4: "ŚWIT NADCHODZI",
  5: "ŚWIECA ZGASŁA",
};

const floatBuf = new ArrayBuffer(4);
const floatU32 = new Uint32Array(floatBuf);
const floatF32 = new Float32Array(floatBuf);
function bitsToF32(u) {
  floatU32[0] = u >>> 0;
  return floatF32[0];
}

function hex64(lo, hi) {
  const h = (hi >>> 0).toString(16).padStart(8, "0");
  const l = (lo >>> 0).toString(16).padStart(8, "0");
  return `0x${h}${l}`;
}

function randomSeed() {
  const arr = new Uint32Array(2);
  crypto.getRandomValues(arr);
  return { lo: arr[0] >>> 0, hi: (arr[1] & 0x7fffffff) >>> 0 };
}

class BloodGameHost {
  constructor() {
    this.canvas = document.getElementById("game-canvas");
    this.ctx = this.canvas.getContext("2d");
    this.audio = new HorrorAudio();

    this.wasm = null;
    this.handle = 0n;
    this.snapPtr = 0;
    this.eventPtr = 0;
    this.snap = null;
    this.cardRects = [];
    this.hoveredCard = -1;
    this.lastPhase = -1;
    this.enemyTimer = 0;
    this.replay = { active: false, index: 0, total: 0, timer: 0 };
    this.lastFrameMs = 0;
    this.toast = "";
    this.toastTimer = 0;
    this.heartbeatCool = 0;
    this.grainLines = this._makeWoodGrain();

    this.el = {
      seed: document.getElementById("seed-display"),
      btnReplay: document.getElementById("btn-replay"),
      btnNew: document.getElementById("btn-new"),
      btnMute: document.getElementById("btn-mute"),
      btnStart: document.getElementById("btn-start"),
      btnEndTurn: document.getElementById("btn-end-turn"),
      btnSkipReward: document.getElementById("btn-skip-reward"),
      btnEndReplay: document.getElementById("btn-end-replay"),
      btnEndRestart: document.getElementById("btn-end-restart"),
      titlePanel: document.getElementById("title-panel"),
      rewardPanel: document.getElementById("reward-panel"),
      rewardButtons: document.getElementById("reward-buttons"),
      endPanel: document.getElementById("end-panel"),
      endEyebrow: document.getElementById("end-eyebrow"),
      endTitle: document.getElementById("end-title"),
      endCopy: document.getElementById("end-copy"),
      infoBlood: document.getElementById("info-blood"),
      infoWasm: document.getElementById("info-wasm"),
      infoCards: document.getElementById("info-cards"),
      infoChecksum: document.getElementById("info-checksum"),
      handA11y: document.getElementById("hand-a11y"),
    };
  }

  _makeWoodGrain() {
    const lines = [];
    let s = 0x51a7c311;
    for (let i = 0; i < 42; i++) {
      s = (s * 1664525 + 1013904223) >>> 0;
      const y = (i / 42) * LOGICAL_H;
      const wave = ((s & 255) / 255) * 14 - 7;
      const alpha = 0.04 + (((s >>> 8) & 255) / 255) * 0.05;
      lines.push({ y, wave, alpha, w: 1 + (s % 2) });
    }
    return lines;
  }

  async init() {
    this._bindEvents();
    this._resizeCanvas();
    window.addEventListener("resize", () => this._resizeCanvas());

    const [wasmResp, buildInfo] = await Promise.all([
      fetch("./blood_engine.wasm"),
      fetch("./build-info.json").then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]);
    const wasmBytes = await wasmResp.arrayBuffer();
    const { instance } = await WebAssembly.instantiate(wasmBytes, {});
    this.wasm = instance.exports;
    if (typeof this.wasm.__wasm_call_ctors === "function") {
      this.wasm.__wasm_call_ctors();
    }

    this.snapPtr = this.wasm.blood_alloc(SCRATCH_WORDS * 4, 16) >>> 0;
    this.eventPtr = this.wasm.blood_alloc(EVENT_WORDS * 4, 16) >>> 0;
    const seed = randomSeed();
    this.handle = this.wasm.be_init(seed.lo, seed.hi);

    if (buildInfo) {
      this.el.infoBlood.textContent = buildInfo.bloodVersion.split(" (")[0];
      const rawKb = (buildInfo.rawBytes / 1024).toFixed(1);
      const gzKb = (buildInfo.gzipBytes / 1024).toFixed(1);
      this.el.infoWasm.textContent = `WASM: ${rawKb} KiB (${gzKb} KiB gz)`;
    } else {
      this.el.infoWasm.textContent = `WASM: ${(wasmBytes.byteLength / 1024).toFixed(1)} KiB`;
    }

    this._refreshSnapshot();
    this._syncUI();
    this.lastFrameMs = performance.now();
    requestAnimationFrame((t) => this._loop(t));
  }

  _resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    const targetW = Math.max(320, Math.round(rect.width * dpr));
    const targetH = Math.max(180, Math.round(rect.height * dpr));
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
  }

  _bindEvents() {
    const unlock = () => this.audio.unlock();
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });

    this.el.btnStart.addEventListener("click", () => {
      this.audio.unlock();
      this.dispatch(ACT.START_RUN, 0, 0);
    });
    this.el.btnEndTurn.addEventListener("click", () => {
      this.audio.unlock();
      if (this.snap && this.snap.phase === PHASE.PLAYER_TURN && !this.replay.active) {
        this.dispatch(ACT.END_TURN, 0, 0);
      }
    });
    this.el.btnSkipReward.addEventListener("click", () => {
      this.audio.unlock();
      if (!this.replay.active) this.dispatch(ACT.SKIP_REWARD, 0, 0);
    });
    this.el.btnNew.addEventListener("click", () => {
      this.audio.unlock();
      this.restart();
    });
    this.el.btnEndRestart.addEventListener("click", () => {
      this.audio.unlock();
      this.restart();
    });
    this.el.btnReplay.addEventListener("click", () => {
      this.audio.unlock();
      this.startReplay();
    });
    this.el.btnEndReplay.addEventListener("click", () => {
      this.audio.unlock();
      this.startReplay();
    });
    this.el.btnMute.addEventListener("click", () => {
      this.audio.unlock();
      const next = !this.audio.muted;
      this.audio.setMuted(next);
      this.el.btnMute.setAttribute("aria-pressed", String(next));
      this.el.btnMute.textContent = next ? "♪ Dźwięk: Wył." : "♪ Dźwięk: Wł.";
    });

    this.canvas.addEventListener("pointermove", (ev) => {
      const pt = this._toLogical(ev);
      let found = -1;
      for (let i = this.cardRects.length - 1; i >= 0; i--) {
        const r = this.cardRects[i];
        if (pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h) {
          found = i;
          break;
        }
      }
      this.hoveredCard = found;
      this.canvas.style.cursor = found >= 0 && this.snap?.phase === PHASE.PLAYER_TURN && !this.replay.active ? "pointer" : "default";
    });

    this.canvas.addEventListener("pointerdown", (ev) => {
      this.audio.unlock();
      if (!this.snap || this.replay.active) return;
      const pt = this._toLogical(ev);
      if (this.snap.phase === PHASE.PLAYER_TURN) {
        for (let i = this.cardRects.length - 1; i >= 0; i--) {
          const r = this.cardRects[i];
          if (pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h) {
            this.dispatch(ACT.PLAY_CARD, i, 0);
            return;
          }
        }
      }
    });

    window.addEventListener("keydown", (ev) => {
      if (ev.repeat) return;
      const key = ev.key.toLowerCase();
      if (key === "m") {
        this.el.btnMute.click();
        return;
      }
      if (key === "r") {
        this.restart();
        return;
      }
      if (!this.snap || this.replay.active) return;
      if (this.snap.phase === PHASE.TITLE && (key === "enter" || key === " ")) {
        ev.preventDefault();
        this.dispatch(ACT.START_RUN, 0, 0);
        return;
      }
      if (this.snap.phase === PHASE.PLAYER_TURN) {
        if (key === "e" || key === " ") {
          ev.preventDefault();
          this.dispatch(ACT.END_TURN, 0, 0);
          return;
        }
        if (key >= "1" && key <= "7") {
          const idx = Number(key) - 1;
          if (idx < this.snap.hand.length) {
            this.dispatch(ACT.PLAY_CARD, idx, 0);
          }
        }
      } else if (this.snap.phase === PHASE.REWARD) {
        if (key >= "1" && key <= "3") {
          this.dispatch(ACT.PICK_REWARD, Number(key) - 1, 0);
        } else if (key === "s") {
          this.dispatch(ACT.SKIP_REWARD, 0, 0);
        }
      } else if ((this.snap.phase === PHASE.VICTORY || this.snap.phase === PHASE.DEFEAT) && key === "enter") {
        this.restart();
      }
    });
  }

  _toLogical(ev) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((ev.clientX - rect.left) / rect.width) * LOGICAL_W,
      y: ((ev.clientY - rect.top) / rect.height) * LOGICAL_H,
    };
  }

  restart() {
    this.replay.active = false;
    this.enemyTimer = 0;
    const seed = randomSeed();
    this.dispatch(ACT.RESTART, seed.lo, seed.hi);
    this._showToast("Nowa partia");
  }

  startReplay() {
    if (!this.wasm) return;
    const total = this.wasm.be_replay_begin(this.handle) >>> 0;
    if (total === 0) return;
    this.replay = { active: true, index: 0, total, timer: 0.25 };
    this.enemyTimer = 0;
    this._refreshSnapshot();
    this._drainEvents();
    this._syncUI();
    this._showToast(`Replay: 0 / ${total}`);
  }

  dispatch(kind, argLo, argHi) {
    if (!this.wasm) return 2;
    const res = this.wasm.be_step(this.handle, kind >>> 0, argLo >>> 0, argHi >>> 0) >>> 0;
    this._drainEvents();
    this._refreshSnapshot();
    if (res === 0) {
      this._showToast("Ruch niedozwolony (za mało zapałek lub zła faza)");
    } else if (this.snap && this.snap.phase === PHASE.ENEMY_TURN && !this.replay.active) {
      this.enemyTimer = 0.52;
    }
    this._syncUI();
    return res;
  }

  _drainEvents() {
    if (!this.wasm) return;
    const needed = this.wasm.be_events_len(this.handle) >>> 0;
    if (needed === 0 || needed > EVENT_WORDS) {
      this.wasm.be_clear_events(this.handle);
      return;
    }
    this.wasm.be_events_ptr(this.handle, this.eventPtr, EVENT_WORDS);
    const mem = new Uint32Array(this.wasm.memory.buffer, this.eventPtr, needed);
    const audioCount = mem[0] >>> 0;
    let off = 2;
    for (let i = 0; i < audioCount && off + 2 < needed; i++) {
      const cueId = mem[off] >>> 0;
      const intensity = bitsToF32(mem[off + 1]);
      const param = bitsToF32(mem[off + 2]);
      this.audio.play(cueId, intensity, param);
      off += 3;
    }
    this.wasm.be_clear_events(this.handle);
  }

  _refreshSnapshot() {
    const need = this.wasm.be_snapshot_len(this.handle) >>> 0;
    if (need === 0 || need > SCRATCH_WORDS) return;
    this.wasm.be_snapshot_ptr(this.handle, this.snapPtr, SCRATCH_WORDS);
    const u = new Uint32Array(this.wasm.memory.buffer, this.snapPtr, need);
    if ((u[0] >>> 0) !== SNAP_MAGIC) return;

    const handLen = u[32] >>> 0;
    const rewardLen = u[33] >>> 0;
    let off = 56;
    const hand = [];
    for (let i = 0; i < handLen && off + 1 < need; i++) {
      hand.push({ uid: u[off] >>> 0, kind: u[off + 1] >>> 0 });
      off += 2;
    }
    const rewards = [];
    for (let i = 0; i < rewardLen && off < need; i++) {
      rewards.push(u[off] >>> 0);
      off += 1;
    }
    const pCount = off < need ? (u[off] >>> 0) : 0;
    off += 1;
    const particles = [];
    for (let i = 0; i < pCount && off + 4 < need; i++) {
      particles.push({
        x: bitsToF32(u[off]),
        y: bitsToF32(u[off + 1]),
        size: bitsToF32(u[off + 2]),
        kind: u[off + 3] >>> 0,
        alpha: bitsToF32(u[off + 4]),
      });
      off += 5;
    }

    this.snap = {
      phase: u[2] >>> 0,
      encounter: u[3] >>> 0,
      turn: u[4] >>> 0,
      stepCount: u[5] >>> 0,
      playerHp: u[6] >>> 0,
      playerMaxHp: u[7] >>> 0,
      playerSanity: u[8] >>> 0,
      playerMaxSanity: u[9] >>> 0,
      energy: u[10] >>> 0,
      maxEnergy: u[11] >>> 0,
      playerWard: u[12] >>> 0,
      playerBleed: u[13] >>> 0,
      playerFear: u[14] >>> 0,
      playerLucidity: u[15] >>> 0,
      enemyId: u[16] >>> 0,
      enemyHp: u[17] >>> 0,
      enemyMaxHp: u[18] >>> 0,
      enemyWard: u[19] >>> 0,
      enemyBleed: u[20] >>> 0,
      enemyFear: u[21] >>> 0,
      enemyLucidity: u[22] >>> 0,
      intentKind: u[23] >>> 0,
      intentDmg: u[24] >>> 0,
      intentSanity: u[25] >>> 0,
      intentWard: u[26] >>> 0,
      intentStatus: u[27] >>> 0,
      intentCurse: u[28] >>> 0,
      deckLen: u[29] >>> 0,
      discardLen: u[30] >>> 0,
      exiledLen: u[31] >>> 0,
      totalCards: u[34] >>> 0,
      lastPlayedKind: u[35] >>> 0,
      lastDmgDealt: u[36] >>> 0,
      lastDmgTaken: u[37] >>> 0,
      lastSanityDelta: u[38] | 0,
      enemiesDefeated: u[39] >>> 0,
      checksum: hex64(u[40], u[41]),
      seedHex: hex64(u[42], u[43]),
      time: bitsToF32(u[44]),
      shakeX: bitsToF32(u[45]),
      shakeY: bitsToF32(u[46]),
      candleFlicker: bitsToF32(u[47]),
      fogOffset: bitsToF32(u[48]),
      flashKind: u[49] >>> 0,
      flashAlpha: bitsToF32(u[50]),
      bannerKind: u[51] >>> 0,
      bannerTimer: bitsToF32(u[52]),
      enemyBob: bitsToF32(u[53]),
      cardPlayAnim: bitsToF32(u[54]),
      cardPlayKind: u[55] >>> 0,
      hand,
      rewards,
      particles,
    };
  }

  _showToast(msg) {
    this.toast = msg;
    this.toastTimer = 1.8;
  }

  _syncUI() {
    const s = this.snap;
    if (!s) return;

    this.el.seed.textContent = s.seedHex.slice(0, 12);
    const replayLen = this.wasm.be_replay_len(this.handle) >>> 0;
    this.el.btnReplay.disabled = replayLen === 0 || this.replay.active;
    this.el.btnEndReplay.disabled = replayLen === 0 || this.replay.active;

    const sum = s.deckLen + s.hand.length + s.discardLen + s.exiledLen;
    this.el.infoCards.textContent = `Karty: ${sum}/${s.totalCards}`;
    this.el.infoChecksum.textContent = `CRC: ${s.checksum.slice(0, 12)}`;

    this.el.titlePanel.hidden = s.phase !== PHASE.TITLE;
    this.el.rewardPanel.hidden = s.phase !== PHASE.REWARD || this.replay.active;
    this.el.endPanel.hidden = !(s.phase === PHASE.VICTORY || s.phase === PHASE.DEFEAT);
    this.el.btnEndTurn.hidden = s.phase !== PHASE.PLAYER_TURN || this.replay.active;

    if (s.phase !== this.lastPhase) {
      this.lastPhase = s.phase;
      if (s.phase === PHASE.REWARD) {
        this._buildRewardButtons(s.rewards);
      } else if (s.phase === PHASE.VICTORY) {
        this.el.endEyebrow.textContent = "ZWYCIĘSTWO";
        this.el.endTitle.textContent = "Świt przegnał cienie";
        this.el.endCopy.textContent = `Pokonałeś wszystkie 4 byty. HP: ${s.playerHp}/${s.playerMaxHp}, Poczytalność: ${s.playerSanity}/${s.playerMaxSanity}.`;
      } else if (s.phase === PHASE.DEFEAT) {
        const why = s.playerSanity === 0 ? "Umysł uległ szeptom z ciemności." : "Twoje ciało nie przetrwało nocy.";
        this.el.endEyebrow.textContent = "PORAŻKA";
        this.el.endTitle.textContent = "Świeca zgasła";
        this.el.endCopy.textContent = `${why} Pokonane byty: ${s.enemiesDefeated}/4.`;
      }
    }

    if (s.phase === PHASE.PLAYER_TURN) {
      const names = s.hand.map((c, i) => `${i + 1}: ${CARDS[c.kind]?.name ?? "?"}`).join(", ");
      this.el.handA11y.textContent = `Tura ${s.turn}. HP ${s.playerHp}, Sanity ${s.playerSanity}, Zapałki ${s.energy}. Karty: ${names}`;
    }
  }

  _buildRewardButtons(rewardKinds) {
    this.el.rewardButtons.innerHTML = "";
    rewardKinds.forEach((kind, idx) => {
      const c = CARDS[kind] || CARDS[0];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "reward-card";
      btn.innerHTML = `
        <div class="reward-meta"><span>${c.tag}</span><span>[${idx + 1}] · ${c.cost} zap.</span></div>
        <div class="reward-title">${c.name}</div>
        <div class="reward-desc">${c.desc}</div>
      `;
      btn.addEventListener("click", () => {
        this.audio.unlock();
        if (!this.replay.active) this.dispatch(ACT.PICK_REWARD, idx, 0);
      });
      this.el.rewardButtons.appendChild(btn);
    });
  }

  _loop(nowMs) {
    const dt = Math.min(0.1, Math.max(0.0, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;

    if (this.wasm && this.handle !== 0n) {
      this.wasm.be_tick(this.handle, Math.round(dt * 1000));
      if (this.replay.active) {
        this.replay.timer -= dt;
        if (this.replay.timer <= 0) {
          const r = this.wasm.be_replay_step(this.handle, this.replay.index) >>> 0;
          this._drainEvents();
          this.replay.index += 1;
          this.replay.timer = 0.34;
          if (r === 2 || this.replay.index >= this.replay.total) {
            this.replay.active = false;
            this._showToast("Replay zakończony");
          } else {
            this._showToast(`Replay: ${this.replay.index} / ${this.replay.total}`);
          }
          this._refreshSnapshot();
          this._syncUI();
        } else {
          this._refreshSnapshot();
        }
      } else {
        if (this.snap && this.snap.phase === PHASE.ENEMY_TURN) {
          this.enemyTimer -= dt;
          if (this.enemyTimer <= 0) {
            this.dispatch(ACT.RESOLVE_ENEMY, 0, 0);
          }
        }
        this._refreshSnapshot();
      }

      if (this.snap && this.snap.playerSanity > 0 && this.snap.playerSanity <= 8 && this.snap.phase === PHASE.PLAYER_TURN) {
        this.heartbeatCool -= dt;
        if (this.heartbeatCool <= 0) {
          this.audio.play(7, 0.75, this.snap.playerSanity);
          this.heartbeatCool = 1.15 + this.snap.playerSanity * 0.08;
        }
      }
    }

    if (this.toastTimer > 0) this.toastTimer = Math.max(0, this.toastTimer - dt);
    this._render();
    requestAnimationFrame((t) => this._loop(t));
  }

  _render() {
    const ctx = this.ctx;
    const s = this.snap;
    if (!ctx || !s) return;

    const sx = this.canvas.width / LOGICAL_W;
    const sy = this.canvas.height / LOGICAL_H;
    ctx.save();
    ctx.scale(sx, sy);
    ctx.translate(s.shakeX, s.shakeY);

    this._drawTable(ctx, s);
    this._drawFog(ctx, s);
    this._drawCandle(ctx, s);
    this._drawEnemy(ctx, s);
    this._drawPiles(ctx, s);
    this._drawPlayerHud(ctx, s);
    this._drawParticles(ctx, s);
    this._drawHand(ctx, s);
    this._drawPlayedCardAnim(ctx, s);
    this._drawFlashAndVignette(ctx, s);
    this._drawBanner(ctx, s);

    if (this.toastTimer > 0 && this.toast) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, this.toastTimer);
      ctx.font = "600 13px system-ui, sans-serif";
      const tw = Math.max(190, Math.min(360, ctx.measureText(this.toast).width + 32));
      const tx = LOGICAL_W - tw - 28;
      const ty = 22;
      ctx.fillStyle = "rgba(18, 12, 9, 0.92)";
      this._roundRect(ctx, tx, ty, tw, 34, 8);
      ctx.fill();
      ctx.strokeStyle = "#9c7840";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = "#efe3cc";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(this.toast, tx + tw / 2, ty + 17);
      ctx.restore();
    }

    ctx.restore();
  }

  _drawTable(ctx, s) {
    const flick = s.candleFlicker;
    const lowSan = s.playerSanity <= 8;
    const base = ctx.createRadialGradient(130, 210, 40, 620, 360, 980);
    if (lowSan) {
      base.addColorStop(0, `rgba(110, 68, 42, ${0.42 * flick})`);
      base.addColorStop(0.35, "#231515");
      base.addColorStop(1, "#090607");
    } else {
      base.addColorStop(0, `rgba(138, 86, 38, ${0.44 * flick})`);
      base.addColorStop(0.4, "#241810");
      base.addColorStop(1, "#090705");
    }
    ctx.fillStyle = base;
    ctx.fillRect(-40, -40, LOGICAL_W + 80, LOGICAL_H + 80);

    // Procedural aged wood grain lines.
    for (const g of this.grainLines) {
      ctx.strokeStyle = `rgba(12, 7, 4, ${g.alpha})`;
      ctx.lineWidth = g.w;
      ctx.beginPath();
      ctx.moveTo(-20, g.y);
      ctx.bezierCurveTo(380, g.y + g.wave, 880, g.y - g.wave, LOGICAL_W + 20, g.y + g.wave * 0.4);
      ctx.stroke();
    }

    // Subtle inlaid occult circle on the center of the table.
    ctx.save();
    ctx.strokeStyle = lowSan ? "rgba(154, 116, 212, 0.14)" : "rgba(218, 169, 98, 0.11)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(640, 290, 208, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(640, 290, 192, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  _drawFog(ctx, s) {
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const fx = ((s.fogOffset * (0.4 + i * 0.18) + i * 360) % (LOGICAL_W + 460)) - 230;
      const fy = 110 + i * 115;
      const grad = ctx.createRadialGradient(fx, fy, 10, fx, fy, 260);
      grad.addColorStop(0, s.playerSanity <= 8 ? "rgba(98, 72, 128, 0.085)" : "rgba(182, 152, 118, 0.045)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(fx, fy, 280, 90, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawCandle(ctx, s) {
    const cx = 112;
    const cy = 262;
    const f = s.candleFlicker;

    // Warm halo.
    const halo = ctx.createRadialGradient(cx, cy - 58, 6, cx, cy - 58, 220 * f);
    halo.addColorStop(0, `rgba(255, 205, 115, ${0.34 * f})`);
    halo.addColorStop(0.38, `rgba(225, 125, 42, ${0.14 * f})`);
    halo.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy - 58, 220 * f, 0, Math.PI * 2);
    ctx.fill();

    // Brass saucer.
    ctx.fillStyle = "#5a4224";
    ctx.beginPath();
    ctx.ellipse(cx, cy + 16, 46, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#9c7840";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Beeswax pillar.
    const wax = ctx.createLinearGradient(cx - 20, cy, cx + 20, cy);
    wax.addColorStop(0, "#b89f74");
    wax.addColorStop(0.45, "#ead9b4");
    wax.addColorStop(1, "#7b6444");
    ctx.fillStyle = wax;
    this._roundRect(ctx, cx - 18, cy - 42, 36, 58, 6);
    ctx.fill();

    // Wax drip.
    ctx.fillStyle = "#e2cfa6";
    ctx.beginPath();
    ctx.roundRect(cx - 12, cy - 34, 6, 22, 3);
    ctx.roundRect(cx + 6, cy - 30, 5, 14, 3);
    ctx.fill();

    // Wick.
    ctx.strokeStyle = "#1b1410";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 42);
    ctx.lineTo(cx, cy - 53);
    ctx.stroke();

    // Flame.
    const sway = Math.sin(s.time * 9.5) * 2.2 * f;
    ctx.save();
    ctx.fillStyle = "#f28e2b";
    ctx.beginPath();
    ctx.moveTo(cx, cy - 49);
    ctx.quadraticCurveTo(cx - 13, cy - 64, cx + sway, cy - 86 * (0.93 + 0.08 * f));
    ctx.quadraticCurveTo(cx + 13, cy - 64, cx, cy - 49);
    ctx.fill();

    ctx.fillStyle = "#fff1b8";
    ctx.beginPath();
    ctx.moveTo(cx, cy - 51);
    ctx.quadraticCurveTo(cx - 6, cy - 61, cx + sway * 0.5, cy - 72);
    ctx.quadraticCurveTo(cx + 6, cy - 61, cx, cy - 51);
    ctx.fill();
    ctx.restore();
  }

  _drawEnemy(ctx, s) {
    const e = ENEMIES[s.enemyId] || ENEMIES[0];
    const ex = 640;
    const ey = 215 + s.enemyBob;

    // Encounter header.
    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = "#b7a48a";
    ctx.font = "600 12px system-ui, sans-serif";
    ctx.fillText(`SPOTKANIE ${s.encounter + 1} / 4  ·  TURA ${Math.max(1, s.turn)}`, ex, 42);
    ctx.fillStyle = "#efe3cc";
    ctx.font = "700 28px Georgia, serif";
    ctx.fillText(e.name, ex, 72);
    ctx.fillStyle = "#b7a48a";
    ctx.font = "italic 13px Georgia, serif";
    ctx.fillText(e.title, ex, 92);
    ctx.restore();

    // Enemy aura.
    const aura = ctx.createRadialGradient(ex, ey, 20, ex, ey, 132);
    aura.addColorStop(0, `${e.accent}33`);
    aura.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(ex, ey, 132, 0, Math.PI * 2);
    ctx.fill();

    // Procedural portrait per enemy.
    ctx.save();
    ctx.translate(ex, ey);
    if (e.art === "lantern") {
      // Hooded silhouette.
      ctx.fillStyle = "#16110e";
      ctx.beginPath();
      ctx.moveTo(-64, 90);
      ctx.quadraticCurveTo(-55, -35, 0, -78);
      ctx.quadraticCurveTo(55, -35, 64, 90);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#6c5234";
      ctx.lineWidth = 2;
      ctx.stroke();
      // Glowing eyes in hood.
      ctx.fillStyle = "#f0a44b";
      ctx.beginPath();
      ctx.ellipse(-14, -18, 6, 3, -0.15, 0, Math.PI * 2);
      ctx.ellipse(14, -18, 6, 3, 0.15, 0, Math.PI * 2);
      ctx.fill();
      // Lantern.
      const swing = Math.sin(s.time * 2.4) * 5;
      ctx.strokeStyle = "#9d7a42";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(42, -8);
      ctx.lineTo(54 + swing, 14);
      ctx.stroke();
      ctx.fillStyle = "#f0a44b";
      this._roundRect(ctx, 39 + swing, 14, 30, 44, 6);
      ctx.fill();
      ctx.strokeStyle = "#3f2e1c";
      ctx.stroke();
      ctx.fillStyle = "#1e120a";
      ctx.beginPath();
      ctx.ellipse(54 + swing, 36, 9, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff1b8";
      ctx.beginPath();
      ctx.arc(54 + swing, 36, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.art === "mirror") {
      ctx.fillStyle = "#222933";
      ctx.beginPath();
      ctx.ellipse(0, 4, 68, 86, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#9d8968";
      ctx.lineWidth = 8;
      ctx.stroke();
      // Cracked lines.
      ctx.strokeStyle = "#cbd8e6";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-22, -60);
      ctx.lineTo(4, -12);
      ctx.lineTo(38, 12);
      ctx.moveTo(4, -12);
      ctx.lineTo(-32, 28);
      ctx.stroke();
      // Watching shadow silhouette inside mirror.
      ctx.fillStyle = "#0e1118";
      ctx.beginPath();
      ctx.arc(0, -10, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#d4e6ff";
      ctx.beginPath();
      ctx.arc(-9, -12, 3.5, 0, Math.PI * 2);
      ctx.arc(9, -12, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.art === "bell") {
      ctx.strokeStyle = "#6e5c42";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, -96);
      ctx.lineTo(0, -64);
      ctx.stroke();
      ctx.fillStyle = "#4b3b24";
      ctx.beginPath();
      ctx.moveTo(-30, -56);
      ctx.quadraticCurveTo(-48, 22, -74, 56);
      ctx.lineTo(74, 56);
      ctx.quadraticCurveTo(48, 22, 30, -56);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#c99a4b";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = "#f0c869";
      ctx.beginPath();
      ctx.arc(Math.sin(s.time * 2.8) * 10, 62, 12, 0, Math.PI * 2);
      ctx.fill();
      // Occult glyph.
      ctx.strokeStyle = "#d9a955";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.moveTo(0, -24);
      ctx.lineTo(0, 24);
      ctx.stroke();
    } else {
      // Szept ze Studni: dark well rim + glowing watching eyes.
      ctx.fillStyle = "#17141f";
      ctx.beginPath();
      ctx.ellipse(0, 10, 82, 56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#6d627d";
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.fillStyle = "#08060c";
      ctx.beginPath();
      ctx.ellipse(0, 12, 68, 42, 0, 0, Math.PI * 2);
      ctx.fill();
      const eyes = [[-36, 4], [-14, -10], [10, 2], [32, -8], [22, 22], [-22, 24], [0, 14]];
      eyes.forEach(([ox, oy], idx) => {
        const blink = Math.sin(s.time * 2.1 + idx * 1.4) > -0.82;
        ctx.fillStyle = idx === 6 ? "#e0c2ff" : "#a474db";
        ctx.beginPath();
        ctx.ellipse(ox, oy, 8, blink ? 4.5 : 0.8, 0, 0, Math.PI * 2);
        ctx.fill();
        if (blink) {
          ctx.fillStyle = "#09060c";
          ctx.beginPath();
          ctx.arc(ox, oy, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    }
    ctx.restore();

    // Enemy HP bar.
    const bw = 270;
    const bx = ex - bw / 2;
    const by = 324;
    ctx.fillStyle = "rgba(12, 8, 7, 0.88)";
    this._roundRect(ctx, bx, by, bw, 24, 6);
    ctx.fill();
    ctx.strokeStyle = "#7f6239";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    const ratio = s.enemyMaxHp > 0 ? s.enemyHp / s.enemyMaxHp : 0;
    ctx.fillStyle = "#9d2f2e";
    this._roundRect(ctx, bx + 2, by + 2, Math.max(0, (bw - 4) * ratio), 20, 4);
    ctx.fill();
    ctx.fillStyle = "#fff5e6";
    ctx.font = "700 13px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`HP ${s.enemyHp} / ${s.enemyMaxHp}`, ex, by + 12);

    // Enemy status pills.
    this._drawStatusRow(ctx, ex, by + 38, s.enemyWard, s.enemyBleed, s.enemyFear, s.enemyLucidity, true);

    // Intent telegraph badge to the right of the enemy.
    if (s.phase !== PHASE.TITLE && s.enemyHp > 0) {
      const ix = 820;
      const iy = 186;
      ctx.save();
      ctx.fillStyle = "rgba(18, 12, 10, 0.9)";
      this._roundRect(ctx, ix, iy, 198, 74, 10);
      ctx.fill();
      ctx.strokeStyle = e.accent;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = e.accent;
      ctx.font = "700 11px system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("ZAMIAR WROGA", ix + 14, iy + 18);
      ctx.fillStyle = "#efe3cc";
      ctx.font = "700 15px system-ui, sans-serif";
      const parts = [];
      if (s.intentDmg > 0) parts.push(`Atak ${s.intentDmg}`);
      if (s.intentSanity > 0) parts.push(`−${s.intentSanity} San`);
      if (s.intentWard > 0) parts.push(`Osłona +${s.intentWard}`);
      ctx.fillText(parts.join(" · ") || "Rytuał", ix + 14, iy + 40);
      ctx.fillStyle = "#b7a48a";
      ctx.font = "500 12px system-ui, sans-serif";
      let note = "";
      if (s.intentKind === 4) note = `+${s.intentStatus} Krwawienia`;
      else if (s.intentKind === 5) note = `+${s.intentStatus} Strachu`;
      else if (s.intentKind === 6) note = "Wrzuca Klątwę do talii!";
      else if (s.intentKind === 2) note = "Uderza w poczytalność";
      else if (s.intentKind === 1) note = "Ciężkie uderzenie";
      ctx.fillText(note, ix + 14, iy + 59);
      ctx.restore();
    }
  }

  _drawStatusRow(ctx, cx, cy, ward, bleed, fear, lucidity, center = true) {
    const items = [];
    if (ward > 0) items.push({ txt: `Osłona ${ward}`, bg: "#20394d", border: "#6d9dc5" });
    if (bleed > 0) items.push({ txt: `Krwawienie ${bleed}`, bg: "#4a191b", border: "#d15454" });
    if (fear > 0) items.push({ txt: `Strach ${fear}`, bg: "#4a3316", border: "#e09f48" });
    if (lucidity > 0) items.push({ txt: `✦ Ośw. ${lucidity}`, bg: "#3d2f18", border: "#f2ca6b" });
    if (!items.length) return;
    ctx.save();
    ctx.font = "700 12px system-ui, sans-serif";
    const gap = 8;
    const widths = items.map((it) => ctx.measureText(it.txt).width + 18);
    const totalW = widths.reduce((a, b) => a + b, 0) + gap * (items.length - 1);
    let x = center ? cx - totalW / 2 : cx;
    items.forEach((it, idx) => {
      const w = widths[idx];
      ctx.fillStyle = it.bg;
      this._roundRect(ctx, x, cy, w, 22, 11);
      ctx.fill();
      ctx.strokeStyle = it.border;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = "#f4ebda";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(it.txt, x + w / 2, cy + 11);
      x += w + gap;
    });
    ctx.restore();
  }

  _drawPiles(ctx, s) {
    // Deck stack on bottom-left.
    this._drawMiniPile(ctx, 56, 512, "TALIA", s.deckLen, "#5c4328");
    // Discard + Exiled on right side.
    this._drawMiniPile(ctx, 1132, 412, "ODRZUCONE", s.discardLen, "#4a332b");
    if (s.exiledLen > 0) {
      this._drawMiniPile(ctx, 1132, 512, "WYGNANE", s.exiledLen, "#3e2c4a");
    }
  }

  _drawMiniPile(ctx, x, y, label, count, color) {
    ctx.save();
    ctx.fillStyle = color;
    this._roundRect(ctx, x, y, 92, 74, 8);
    ctx.fill();
    ctx.strokeStyle = "#9c7a48";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#fff1d6";
    ctx.font = "700 22px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(String(count), x + 46, y + 36);
    ctx.fillStyle = "#d5c2a6";
    ctx.font = "700 10px system-ui, sans-serif";
    ctx.fillText(label, x + 46, y + 58);
    ctx.restore();
  }

  _drawPlayerHud(ctx, s) {
    // Player panel left-mid.
    const x = 42;
    const y = 340;
    ctx.save();
    ctx.fillStyle = "rgba(16, 11, 9, 0.88)";
    this._roundRect(ctx, x, y, 220, 144, 10);
    ctx.fill();
    ctx.strokeStyle = s.playerSanity <= 8 ? "#9a74d4" : "#7f6239";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // HP bar.
    this._drawBar(ctx, x + 14, y + 18, 192, 22, s.playerHp, s.playerMaxHp, "#a83232", `♥ HP  ${s.playerHp}/${s.playerMaxHp}`);
    // Sanity bar.
    this._drawBar(ctx, x + 14, y + 50, 192, 22, s.playerSanity, s.playerMaxSanity, "#7c52b8", `◈ Sanity  ${s.playerSanity}/${s.playerMaxSanity}`);

    // Matchsticks (Energy).
    ctx.fillStyle = "#b7a48a";
    ctx.font = "700 11px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(`ZAPAŁKI  ${s.energy}/${s.maxEnergy}`, x + 14, y + 92);
    for (let i = 0; i < Math.max(s.maxEnergy, s.energy); i++) {
      const mx = x + 18 + i * 24;
      const my = y + 102;
      const lit = i < s.energy;
      ctx.fillStyle = lit ? "#d2a266" : "#3a2d24";
      ctx.fillRect(mx, my + 8, 5, 22);
      ctx.fillStyle = lit ? "#f29b38" : "#2b211b";
      ctx.beginPath();
      ctx.arc(mx + 2.5, my + 6, 4.8, 0, Math.PI * 2);
      ctx.fill();
      if (lit) {
        ctx.fillStyle = "#fff1b8";
        ctx.beginPath();
        ctx.arc(mx + 2.5, my + 5, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
    this._drawStatusRow(ctx, x + 4, y + 150, s.playerWard, s.playerBleed, s.playerFear, s.playerLucidity, false);
  }

  _drawBar(ctx, x, y, w, h, val, max, fill, label) {
    ctx.fillStyle = "#160f0c";
    this._roundRect(ctx, x, y, w, h, 5);
    ctx.fill();
    ctx.strokeStyle = "#4c3926";
    ctx.lineWidth = 1;
    ctx.stroke();
    const ratio = max > 0 ? Math.max(0, Math.min(1, val / max)) : 0;
    ctx.fillStyle = fill;
    this._roundRect(ctx, x + 2, y + 2, (w - 4) * ratio, h - 4, 4);
    ctx.fill();
    ctx.fillStyle = "#fff6e8";
    ctx.font = "700 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x + w / 2, y + h / 2);
  }

  _drawHand(ctx, s) {
    this.cardRects = [];
    const n = s.hand.length;
    if (n === 0 || s.phase === PHASE.TITLE) return;
    const cw = 136;
    const ch = 204;
    const gap = Math.min(18, Math.max(-18, (880 - n * cw) / Math.max(1, n - 1)));
    const totalW = n * cw + (n - 1) * gap;
    const startX = (LOGICAL_W - totalW) / 2;
    const baseY = 492;

    for (let i = 0; i < n; i++) {
      const inst = s.hand[i];
      const def = CARDS[inst.kind] || CARDS[0];
      const isHover = i === this.hoveredCard && s.phase === PHASE.PLAYER_TURN && !this.replay.active;
      const canPlay = s.phase === PHASE.PLAYER_TURN && s.energy >= def.cost;
      const x = startX + i * (cw + gap);
      const y = baseY - (isHover ? 24 : 0);
      this.cardRects.push({ x, y, w: cw, h: ch });

      ctx.save();
      if (!canPlay && s.phase === PHASE.PLAYER_TURN) ctx.globalAlpha = 0.65;
      // Card shadow.
      ctx.fillStyle = "rgba(0,0,0,0.52)";
      this._roundRect(ctx, x + 4, y + 8, cw, ch, 10);
      ctx.fill();

      // Aged parchment body.
      const body = ctx.createLinearGradient(x, y, x, y + ch);
      body.addColorStop(0, "#2d2118");
      body.addColorStop(1, "#18110c");
      ctx.fillStyle = body;
      this._roundRect(ctx, x, y, cw, ch, 10);
      ctx.fill();

      ctx.strokeStyle = isHover ? "#f5be67" : canPlay ? def.color : "#4c3b2c";
      ctx.lineWidth = isHover ? 2.6 : 1.8;
      ctx.stroke();

      // Cost badge.
      ctx.fillStyle = canPlay ? "#6b3e19" : "#2e241d";
      ctx.beginPath();
      ctx.arc(x + 20, y + 20, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#f0a44b";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = "#fff5dd";
      ctx.font = "700 13px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(def.cost), x + 20, y + 20);

      // Keybind badge.
      ctx.fillStyle = "#a38d70";
      ctx.font = "600 10px ui-monospace, monospace";
      ctx.textAlign = "right";
      ctx.fillText(`[${i + 1}]`, x + cw - 10, y + 18);

      // Procedural vector art medallion.
      ctx.fillStyle = "rgba(10, 7, 5, 0.72)";
      this._roundRect(ctx, x + 14, y + 38, cw - 28, 70, 6);
      ctx.fill();
      ctx.strokeStyle = `${def.color}66`;
      ctx.lineWidth = 1;
      ctx.stroke();
      this._drawCardArt(ctx, def.art, x + cw / 2, y + 73, def.color);

      // Tag + Title.
      ctx.textAlign = "center";
      ctx.fillStyle = def.color;
      ctx.font = "700 9.5px system-ui, sans-serif";
      ctx.fillText(def.tag, x + cw / 2, y + 120);

      ctx.fillStyle = "#f2e7d2";
      ctx.font = "700 12px Georgia, serif";
      this._wrapText(ctx, def.name, x + cw / 2, y + 136, cw - 16, 13);

      ctx.fillStyle = "#c0ae95";
      ctx.font = "400 10px system-ui, sans-serif";
      this._wrapText(ctx, def.desc, x + cw / 2, y + 160, cw - 16, 12.5);

      ctx.restore();
    }
  }

  _drawCardArt(ctx, art, cx, cy, color) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2;
    switch (art) {
      case "dagger":
        ctx.beginPath();
        ctx.moveTo(0, -24);
        ctx.lineTo(7, 4);
        ctx.lineTo(-7, 4);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(-13, 4, 26, 4);
        ctx.fillRect(-3, 8, 6, 14);
        break;
      case "shield":
        ctx.beginPath();
        ctx.moveTo(0, -22);
        ctx.lineTo(20, -12);
        ctx.lineTo(15, 10);
        ctx.lineTo(0, 23);
        ctx.lineTo(-15, 10);
        ctx.lineTo(-20, -12);
        ctx.closePath();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
        break;
      case "candle":
        ctx.fillStyle = "#e8d5ae";
        ctx.fillRect(-6, -4, 12, 24);
        ctx.fillStyle = "#f0a44b";
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.quadraticCurveTo(-9, -15, 0, -26);
        ctx.quadraticCurveTo(9, -15, 0, -6);
        ctx.fill();
        break;
      case "whisper_blade":
        ctx.beginPath();
        ctx.moveTo(-14, 18);
        ctx.lineTo(16, -18);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(10, 4);
        ctx.quadraticCurveTo(18, 16, 10, 22);
        ctx.quadraticCurveTo(2, 16, 10, 4);
        ctx.fill();
        break;
      case "breath":
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-22, 0);
        ctx.quadraticCurveTo(0, -18, 22, 0);
        ctx.quadraticCurveTo(0, 18, -22, 0);
        ctx.stroke();
        break;
      case "ritual":
        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, -20);
        ctx.lineTo(16, 12);
        ctx.lineTo(-16, 12);
        ctx.closePath();
        ctx.stroke();
        break;
      case "eye":
        ctx.beginPath();
        ctx.moveTo(-26, 0);
        ctx.quadraticCurveTo(0, -20, 26, 0);
        ctx.quadraticCurveTo(0, 20, -26, 0);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#120c14";
        ctx.beginPath();
        ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      case "chalice":
        ctx.beginPath();
        ctx.moveTo(-14, -18);
        ctx.lineTo(14, -18);
        ctx.lineTo(8, 2);
        ctx.lineTo(-8, 2);
        ctx.closePath();
        ctx.stroke();
        ctx.fillRect(-2, 2, 4, 15);
        ctx.fillRect(-10, 17, 20, 4);
        break;
      case "mirror":
        ctx.beginPath();
        ctx.ellipse(0, 0, 16, 22, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-8, -14);
        ctx.lineTo(6, 0);
        ctx.lineTo(-4, 14);
        ctx.stroke();
        break;
      case "bell":
        ctx.beginPath();
        ctx.moveTo(-10, -16);
        ctx.quadraticCurveTo(-18, 6, -20, 14);
        ctx.lineTo(20, 14);
        ctx.quadraticCurveTo(18, 6, 10, -16);
        ctx.closePath();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 18, 4, 0, Math.PI * 2);
        ctx.fill();
        break;
      case "tome":
        ctx.strokeRect(-20, -14, 18, 28);
        ctx.strokeRect(2, -14, 18, 28);
        break;
      case "snuff":
        ctx.fillStyle = "#8a7b82";
        ctx.fillRect(-5, -2, 10, 22);
        ctx.strokeStyle = "#b89cb0";
        ctx.beginPath();
        ctx.moveTo(0, -4);
        ctx.quadraticCurveTo(10, -14, 2, -24);
        ctx.stroke();
        break;
      default:
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-10, -6);
        ctx.lineTo(10, 6);
        ctx.moveTo(10, -6);
        ctx.lineTo(-10, 6);
        ctx.stroke();
        break;
    }
    ctx.restore();
  }

  _drawPlayedCardAnim(ctx, s) {
    if (s.cardPlayAnim <= 0.02) return;
    const def = CARDS[s.cardPlayKind] || CARDS[0];
    const t = s.cardPlayAnim;
    ctx.save();
    ctx.globalAlpha = t * 0.9;
    ctx.translate(640, 360 + t * 90);
    ctx.scale(0.9 + (1 - t) * 0.25, 0.9 + (1 - t) * 0.25);
    ctx.fillStyle = "#1d140e";
    this._roundRect(ctx, -58, -80, 116, 160, 10);
    ctx.fill();
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    this._drawCardArt(ctx, def.art, 0, -14, def.color);
    ctx.fillStyle = "#f2e7d2";
    ctx.font = "700 11px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(def.name, 0, 48);
    ctx.restore();
  }

  _drawParticles(ctx, s) {
    ctx.save();
    for (const p of s.particles) {
      let col = `rgba(245, 195, 110, ${p.alpha})`;
      if (p.kind === 1) col = `rgba(255, 182, 76, ${p.alpha})`;
      else if (p.kind === 2) col = `rgba(218, 198, 168, ${p.alpha * 0.4})`;
      else if (p.kind === 3) col = `rgba(196, 48, 48, ${p.alpha})`;
      else if (p.kind === 4) col = `rgba(255, 148, 46, ${p.alpha})`;
      else if (p.kind === 5) col = `rgba(122, 178, 224, ${p.alpha})`;
      else if (p.kind === 6) col = `rgba(166, 120, 232, ${p.alpha})`;
      else if (p.kind === 7) col = `rgba(116, 194, 142, ${p.alpha})`;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawFlashAndVignette(ctx, s) {
    if (s.flashAlpha > 0.01) {
      let color = "255, 80, 60";
      if (s.flashKind === 2) color = "140, 88, 210";
      else if (s.flashKind === 3) color = "108, 162, 218";
      else if (s.flashKind === 4) color = "108, 186, 132";
      ctx.fillStyle = `rgba(${color}, ${s.flashAlpha * 0.32})`;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    }

    const lowSan = s.playerSanity <= 8;
    const pulse = lowSan ? 0.06 * Math.sin(s.time * 5.2) : 0;
    const vig = ctx.createRadialGradient(640, 340, lowSan ? 240 : 310, 640, 360, 760);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, lowSan ? `rgba(18, 6, 26, ${0.84 + pulse})` : "rgba(0,0,0,0.74)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
  }

  _drawBanner(ctx, s) {
    if (s.bannerTimer <= 0.04 || !BANNERS[s.bannerKind]) return;
    const alpha = Math.min(1, s.bannerTimer * 1.4);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "rgba(10, 7, 6, 0.72)";
    ctx.fillRect(0, 250, LOGICAL_W, 56);
    ctx.strokeStyle = "#9c7840";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(260, 250);
    ctx.lineTo(1020, 250);
    ctx.moveTo(260, 306);
    ctx.lineTo(1020, 306);
    ctx.stroke();
    ctx.fillStyle = "#f2dfbc";
    ctx.font = "700 24px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(BANNERS[s.bannerKind], LOGICAL_W / 2, 278);
    ctx.restore();
  }

  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  _wrapText(ctx, text, cx, y, maxW, lineH) {
    const words = text.split(" ");
    let line = "";
    let cy = y;
    for (let i = 0; i < words.length; i++) {
      const test = line ? `${line} ${words[i]}` : words[i];
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, cx, cy);
        line = words[i];
        cy += lineH;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, cx, cy);
  }
}

const host = new BloodGameHost();
host.init().catch((err) => {
  console.error("Failed to initialize Blood WASM engine:", err);
  const info = document.getElementById("info-wasm");
  if (info) info.textContent = `Błąd WASM: ${err.message}`;
});
