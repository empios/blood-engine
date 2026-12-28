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
  { name: "Nóż Taktyczny", cost: 1, tag: "ATAK", color: "#d64545", art: "knife", desc: "6 obrażeń." },
  { name: "Płyta Balistyczna", cost: 1, tag: "OBRONA", color: "#68a3ba", art: "kevlar", desc: "+6 Osłony." },
  { name: "Koktajl Mołotowa", cost: 1, tag: "OGIEŃ", color: "#f08d32", art: "molotov", desc: "4 obr. · +1 Skup. · +1 Odp." },
  { name: "Maczeta", cost: 1, tag: "KRWAWIENIE", color: "#c93038", art: "machete", desc: "4 obr. · 2 Krwawienia." },
  { name: "Bandaż i Adrenalina", cost: 1, tag: "MEDYK", color: "#79cc6e", art: "medkit", desc: "+3 HP · +2 Odp. · Dobierz 1." },
  { name: "Brudna Strzykawka", cost: 0, tag: "RYZYKO", color: "#b6e043", art: "dirty_syringe", desc: "−3 Odp. · +1 Akc. · +1 Sk. · Dob.1" },
  { name: "Strzelba Kal. 12", cost: 2, tag: "CIĘŻKI", color: "#e04838", art: "shotgun", desc: "−4 Odp. · 15 obr. · 2 Krwaw." },
  { name: "Surowica Antywirusowa", cost: 2, tag: "LEK", color: "#5cd69a", art: "serum", desc: "+7 HP · +4 Odp. · Oczyść 2." },
  { name: "Barykada z Drutu", cost: 2, tag: "OBRONA", color: "#80b6c7", art: "wire", desc: "+11 Osłony · +2 Skupienia." },
  { name: "Granat Błyskowy", cost: 1, tag: "KONTROLA", color: "#d8be37", art: "flashbang", desc: "5 obr. · +3 Osł. · 2 Strachu." },
  { name: "Teczka CDC", cost: 1, tag: "TAKTYKA", color: "#bfa86b", art: "cdc", desc: "Dobierz 2 karty · +1 Skup." },
  { name: "Wirus: Gorączka", cost: 1, tag: "ZAKAŻENIE", color: "#8ea832", art: "virus", desc: "Spal (w ręce: −2 Odp.)." },
  { name: "Mutacja: Nekroza", cost: 1, tag: "ZAKAŻENIE", color: "#a8465d", art: "necrosis", desc: "Spal (w ręce: −2 HP, −1 Odp.)." },
];

const ENEMIES = [
  { name: "Zainfekowany Sanitariusz", code: "OBJ-017", title: "Oddział ratunkowy · faza agresywna", accent: "#c93838", art: "medic" },
  { name: "Nosiciel Zarodników", code: "OBJ-042", title: "Pęknięte pęcherze · aerozol bio", accent: "#9be03a", art: "spore" },
  { name: "Rzeźnik z Izolatki", code: "OBJ-089", title: "Wyłom w skrzydle B · ciężki obiekt", accent: "#d49a35", art: "butcher" },
  { name: "Pacjent Zero", code: "KOMORA-00", title: "Źródło epidemii · krytyczne zagrożenie", accent: "#8fe34c", art: "patient_zero" },
];

const BANNERS = {
  1: "NOWY SEKTOR · ALARM BIOHAZARD",
  2: "ATAK OBIEKTU",
  3: "OBIEKT ZNEUTRALIZOWANY",
  4: "KWARANTANNA ZABEZPIECZONA",
  5: "ZAKAŻENIE KRYTYCZNE · KONIEC",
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
    this.bloodStains = this._makeBloodStains();
    this.grimeDrips = this._makeGrimeDrips();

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

  _makeBloodStains() {
    const stains = [];
    let s = 0x91e10da5;
    const rand = () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 0xffffffff;
    };
    for (let i = 0; i < 24; i++) {
      const side = i % 2 === 0 ? rand() * 260 : LOGICAL_W - rand() * 260;
      stains.push({
        x: side,
        y: rand() * LOGICAL_H,
        r: 4 + rand() * 18,
        drip: rand() * 48,
        alpha: 0.08 + rand() * 0.16,
      });
    }
    return stains;
  }

  _makeGrimeDrips() {
    const drips = [];
    let s = 0x33a1b79f;
    const rand = () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 0xffffffff;
    };
    for (let i = 0; i < 34; i++) {
      drips.push({
        x: rand() * LOGICAL_W,
        h: 35 + rand() * 145,
        w: 2 + rand() * 5,
        alpha: 0.06 + rand() * 0.1,
      });
    }
    return drips;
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
      this.el.btnMute.textContent = next ? "♪ Audio: Wył." : "♪ Audio: Wł.";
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
    this._showToast("Nowy protokół");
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
    this._showToast(`Nagranie: 0 / ${total}`);
  }

  dispatch(kind, argLo, argHi) {
    if (!this.wasm) return 2;
    const res = this.wasm.be_step(this.handle, kind >>> 0, argLo >>> 0, argHi >>> 0) >>> 0;
    this._drainEvents();
    this._refreshSnapshot();
    if (res === 0) {
      this._showToast("Brak akcji lub nieaktywna faza");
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
    this.toastTimer = 2.0;
  }

  _syncUI() {
    const s = this.snap;
    if (!s) return;

    this.el.seed.textContent = s.seedHex.slice(0, 12);
    const replayLen = this.wasm.be_replay_len(this.handle) >>> 0;
    this.el.btnReplay.disabled = replayLen === 0 || this.replay.active;
    this.el.btnEndReplay.disabled = replayLen === 0 || this.replay.active;

    const sum = s.deckLen + s.hand.length + s.discardLen + s.exiledLen;
    this.el.infoCards.textContent = `Talia: ${sum}/${s.totalCards}`;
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
        this.el.endEyebrow.textContent = "EWAKUACJA · SUKCES";
        this.el.endTitle.textContent = "Sektor oczyszczony";
        this.el.endCopy.textContent = `Pacjent Zero zneutralizowany. HP: ${s.playerHp}/${s.playerMaxHp}, Odporność: ${s.playerSanity}/${s.playerMaxSanity}.`;
      } else if (s.phase === PHASE.DEFEAT) {
        const why = s.playerSanity === 0 ? "Wirus przejął układ nerwowy — mutacja 100%." : "Utrata funkcji życiowych w strefie kwarantanny.";
        this.el.endEyebrow.textContent = "ZGON · ZAKAŻENIE";
        this.el.endTitle.textContent = "Brak sygnału";
        this.el.endCopy.textContent = `${why} Zneutralizowane obiekty: ${s.enemiesDefeated}/4.`;
      }
    }

    if (s.phase === PHASE.PLAYER_TURN) {
      const names = s.hand.map((c, i) => `${i + 1}: ${CARDS[c.kind]?.name ?? "?"}`).join(", ");
      this.el.handA11y.textContent = `Tura ${s.turn}. HP ${s.playerHp}, Odporność ${s.playerSanity}, Akcje ${s.energy}. Karty: ${names}`;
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
        <div class="reward-meta"><span>${c.tag}</span><span>[${idx + 1}] · ${c.cost} akc.</span></div>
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
            this._showToast(`Nagranie: ${this.replay.index} / ${this.replay.total}`);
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
          this.audio.play(7, 0.85, this.snap.playerSanity);
          this.heartbeatCool = 1.05 + this.snap.playerSanity * 0.08;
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

    this._drawBunker(ctx, s);
    this._drawSporesAndMist(ctx, s);
    this._drawBeaconAndLamp(ctx, s);
    this._drawEnemy(ctx, s);
    this._drawPiles(ctx, s);
    this._drawPlayerHud(ctx, s);
    this._drawParticles(ctx, s);
    this._drawHand(ctx, s);
    this._drawPlayedCardAnim(ctx, s);
    this._drawCracksAndOverlay(ctx, s);
    this._drawFlashAndVignette(ctx, s);
    this._drawBanner(ctx, s);

    if (this.toastTimer > 0 && this.toast) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, this.toastTimer);
      ctx.font = "700 12px ui-monospace, monospace";
      const tw = Math.max(185, Math.min(340, ctx.measureText(this.toast).width + 30));
      const tx = LOGICAL_W - tw - 26;
      const ty = 22;
      ctx.fillStyle = "rgba(10, 15, 12, 0.94)";
      this._roundRect(ctx, tx, ty, tw, 32, 5);
      ctx.fill();
      ctx.strokeStyle = "#c2a82e";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = "#e8f0e4";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(this.toast, tx + tw / 2, ty + 16);
      ctx.restore();
    }

    ctx.restore();
  }

  _drawBunker(ctx, s) {
    const lowImm = s.playerSanity <= 8;
    const flick = s.candleFlicker;

    // Cold dirty hospital/bunker concrete backdrop.
    const bg = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
    bg.addColorStop(0, lowImm ? "#181010" : "#111915");
    bg.addColorStop(0.55, "#0d1210");
    bg.addColorStop(1, "#050706");
    ctx.fillStyle = bg;
    ctx.fillRect(-40, -40, LOGICAL_W + 80, LOGICAL_H + 80);

    // Tiled concrete wall grid.
    ctx.strokeStyle = "rgba(120, 145, 128, 0.08)";
    ctx.lineWidth = 1.2;
    for (let x = 0; x <= LOGICAL_W; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 455);
      ctx.stroke();
    }
    for (let y = 0; y <= 455; y += 76) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(LOGICAL_W, y);
      ctx.stroke();
    }

    // Grime & water leaks dripping down tiles.
    for (const d of this.grimeDrips) {
      const dg = ctx.createLinearGradient(d.x, 0, d.x, d.h);
      dg.addColorStop(0, `rgba(18, 22, 16, ${d.alpha * 2.1})`);
      dg.addColorStop(1, "rgba(18, 22, 16, 0)");
      ctx.fillStyle = dg;
      ctx.fillRect(d.x, 0, d.w, d.h);
    }

    // Steel blast-door containment arch behind the infected target.
    ctx.fillStyle = "#101613";
    ctx.beginPath();
    ctx.moveTo(420, 455);
    ctx.lineTo(420, 108);
    ctx.lineTo(475, 58);
    ctx.lineTo(805, 58);
    ctx.lineTo(860, 108);
    ctx.lineTo(860, 455);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#334039";
    ctx.lineWidth = 6;
    ctx.stroke();

    // Inner bulkhead ribs.
    ctx.strokeStyle = "rgba(65, 82, 72, 0.35)";
    ctx.lineWidth = 2;
    for (let rx = 470; rx <= 810; rx += 68) {
      ctx.beginPath();
      ctx.moveTo(rx, 80);
      ctx.lineTo(rx, 455);
      ctx.stroke();
    }

    // Gritty floor deck.
    const floor = ctx.createLinearGradient(0, 455, 0, LOGICAL_H);
    floor.addColorStop(0, "#141a16");
    floor.addColorStop(1, "#060807");
    ctx.fillStyle = floor;
    ctx.fillRect(-40, 455, LOGICAL_W + 80, LOGICAL_H - 415);

    // Caution biohazard hazard tape stripe across containment threshold.
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 444, LOGICAL_W, 12);
    ctx.clip();
    ctx.fillStyle = "#222414";
    ctx.fillRect(0, 444, LOGICAL_W, 12);
    ctx.fillStyle = lowImm ? "#9c2828" : "#b89f28";
    for (let hx = -20; hx < LOGICAL_W + 40; hx += 34) {
      ctx.beginPath();
      ctx.moveTo(hx, 456);
      ctx.lineTo(hx + 16, 456);
      ctx.lineTo(hx + 28, 444);
      ctx.lineTo(hx + 12, 444);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Overhead volumetric fluorescent beam onto enemy.
    const cone = ctx.createRadialGradient(640, 60, 10, 640, 260, 390);
    cone.addColorStop(0, lowImm ? `rgba(210, 58, 48, ${0.26 * flick})` : `rgba(170, 224, 184, ${0.22 * flick})`);
    cone.addColorStop(0.55, lowImm ? `rgba(130, 32, 32, ${0.08 * flick})` : `rgba(110, 165, 118, ${0.06 * flick})`);
    cone.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(490, 0);
    ctx.lineTo(790, 0);
    ctx.lineTo(960, 455);
    ctx.lineTo(320, 455);
    ctx.closePath();
    ctx.fill();

    // Dried blood splatters on side walls.
    for (const st of this.bloodStains) {
      ctx.fillStyle = `rgba(118, 16, 18, ${st.alpha})`;
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      ctx.fill();
      if (st.drip > 8) {
        ctx.fillRect(st.x - 1.5, st.y, 3, st.drip);
      }
    }
  }

  _drawSporesAndMist(ctx, s) {
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const fx = ((s.fogOffset * (0.45 + i * 0.2) + i * 360) % (LOGICAL_W + 460)) - 230;
      const fy = 120 + i * 105;
      const grad = ctx.createRadialGradient(fx, fy, 12, fx, fy, 260);
      grad.addColorStop(0, s.playerSanity <= 8 ? "rgba(145, 195, 58, 0.085)" : "rgba(128, 168, 134, 0.05)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(fx, fy, 290, 96, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawBeaconAndLamp(ctx, s) {
    const f = s.candleFlicker;
    const alarmPulse = 0.5 + 0.5 * Math.sin(s.time * (s.playerSanity <= 8 ? 9.5 : 3.4));

    // Broken fluorescent tube fixture at top center.
    ctx.fillStyle = "#222925";
    ctx.fillRect(510, 0, 260, 12);
    ctx.fillStyle = f > 0.72 ? `rgba(215, 245, 224, ${0.85 * f})` : "rgba(95, 118, 102, 0.28)";
    ctx.fillRect(522, 8, 236, 7);

    // Pulsing red biohazard strobe beacon on left concrete column.
    const bx = 112;
    const by = 188;
    const glow = ctx.createRadialGradient(bx, by, 6, bx, by, 175 * (0.7 + 0.3 * alarmPulse));
    glow.addColorStop(0, `rgba(255, 52, 42, ${0.38 * alarmPulse})`);
    glow.addColorStop(0.4, `rgba(180, 22, 22, ${0.14 * alarmPulse})`);
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(bx, by, 175, 0, Math.PI * 2);
    ctx.fill();

    // Wall mount + biohazard cage.
    ctx.fillStyle = "#1b201e";
    this._roundRect(ctx, bx - 22, by + 16, 44, 18, 4);
    ctx.fill();
    ctx.fillStyle = alarmPulse > 0.4 ? "#ff3b2e" : "#5a1515";
    ctx.beginPath();
    ctx.arc(bx, by, 16, Math.PI, 0);
    ctx.lineTo(bx + 16, by + 18);
    ctx.lineTo(bx - 16, by + 18);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#4c5750";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Printed BIOHAZARD plate under beacon.
    ctx.fillStyle = "#c2a82e";
    ctx.fillRect(bx - 42, by + 44, 84, 24);
    ctx.fillStyle = "#10100c";
    ctx.font = "900 10px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText("BIOHAZARD", bx, by + 60);

    // Subtle REC CAM-04 stamp top-left.
    ctx.save();
    ctx.textAlign = "left";
    ctx.fillStyle = alarmPulse > 0.5 ? "#e03e3e" : "#612020";
    ctx.beginPath();
    ctx.arc(40, 28, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#cbd6ca";
    ctx.font = "700 12px ui-monospace, monospace";
    ctx.fillText("REC · CAM-04 · SEKTOR ZERO", 54, 32);
    ctx.restore();
  }

  _drawEnemy(ctx, s) {
    const e = ENEMIES[s.enemyId] || ENEMIES[0];
    const ex = 640;
    const ey = 232 + s.enemyBob * 0.9;

    // Header.
    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = e.accent;
    ctx.font = "700 11px ui-monospace, monospace";
    ctx.fillText(`${e.code}  ·  SEKTOR ${s.encounter + 1}/4  ·  TURA ${Math.max(1, s.turn)}`, ex, 42);
    ctx.fillStyle = "#eef2eb";
    ctx.font = "900 22px system-ui, sans-serif";
    ctx.fillText(e.name.toUpperCase(), ex, 72);
    ctx.fillStyle = "#9aab9c";
    ctx.font = "500 12px ui-monospace, monospace";
    ctx.fillText(e.title, ex, 92);
    ctx.restore();

    // Floor contact shadow.
    ctx.fillStyle = "rgba(0,0,0,0.65)";
    ctx.beginPath();
    ctx.ellipse(ex, 324, 96, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(ex, ey);
    if (e.art === "medic") {
      this._drawZombieMedic(ctx, s.time);
    } else if (e.art === "spore") {
      this._drawSporeCarrier(ctx, s.time);
    } else if (e.art === "butcher") {
      this._drawButcher(ctx, s.time);
    } else {
      this._drawPatientZero(ctx, s.time);
    }
    ctx.restore();

    // Enemy HP bar.
    const bw = 290;
    const bx = ex - bw / 2;
    const by = 336;
    ctx.fillStyle = "rgba(8, 12, 10, 0.92)";
    this._roundRect(ctx, bx, by, bw, 25, 4);
    ctx.fill();
    ctx.strokeStyle = "#4c5c52";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    const ratio = s.enemyMaxHp > 0 ? s.enemyHp / s.enemyMaxHp : 0;
    ctx.fillStyle = "#a82424";
    this._roundRect(ctx, bx + 2, by + 2, Math.max(0, (bw - 4) * ratio), 21, 3);
    ctx.fill();
    ctx.fillStyle = "#fff4f2";
    ctx.font = "800 12px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`HP OBIEKTU  ${s.enemyHp} / ${s.enemyMaxHp}`, ex, by + 13);

    this._drawStatusRow(ctx, ex, by + 36, s.enemyWard, s.enemyBleed, s.enemyFear, s.enemyLucidity, true);

    // Enemy intent telegraph panel.
    if (s.phase !== PHASE.TITLE && s.enemyHp > 0) {
      const ix = 824;
      const iy = 186;
      ctx.save();
      ctx.fillStyle = "rgba(10, 14, 12, 0.92)";
      this._roundRect(ctx, ix, iy, 224, 78, 6);
      ctx.fill();
      ctx.strokeStyle = e.accent;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = e.accent;
      ctx.font = "800 11px ui-monospace, monospace";
      ctx.textAlign = "left";
      ctx.fillText("ZAMIAR OBIEKTU", ix + 14, iy + 20);
      ctx.fillStyle = "#edf2ea";
      ctx.font = "800 15px system-ui, sans-serif";
      const parts = [];
      if (s.intentDmg > 0) parts.push(`Atak ${s.intentDmg}`);
      if (s.intentSanity > 0) parts.push(`−${s.intentSanity} Odp.`);
      if (s.intentWard > 0) parts.push(`Osłona +${s.intentWard}`);
      ctx.fillText(parts.join(" · ") || "Mutacja", ix + 14, iy + 43);
      ctx.fillStyle = "#a3b3a4";
      ctx.font = "500 11.5px ui-monospace, monospace";
      let note = "";
      if (s.intentKind === 4) note = `+${s.intentStatus} Krwawienia`;
      else if (s.intentKind === 5) note = `+${s.intentStatus} Strachu`;
      else if (s.intentKind === 6) note = "Zakaża talię wirusem!";
      else if (s.intentKind === 2) note = "Rozpyla patogen!";
      else if (s.intentKind === 1) note = "Miażdżące uderzenie";
      ctx.fillText(note, ix + 14, iy + 63);
      ctx.restore();
    }
  }

  _drawZombieMedic(ctx, t) {
    const twitch = Math.sin(t * 6.8) * 1.8;
    const sway = Math.sin(t * 1.9) * 3;

    // Back hunched shoulder shadow & torn scrubs coat.
    const coat = ctx.createLinearGradient(-70, -25, 70, 95);
    coat.addColorStop(0, "#1c2d29");
    coat.addColorStop(0.45, "#263a35");
    coat.addColorStop(1, "#0d1412");
    ctx.fillStyle = coat;
    ctx.beginPath();
    ctx.moveTo(-58, 96);
    ctx.lineTo(-68, 22);
    ctx.quadraticCurveTo(-58, -16, -24, -28);
    ctx.lineTo(18, -32);
    ctx.quadraticCurveTo(56, -20, 68, 18);
    ctx.lineTo(62, 96);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#0a0f0e";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Jagged blood-soaked surgical gown tear + exposed collarbone.
    ctx.fillStyle = "#520d11";
    ctx.beginPath();
    ctx.moveTo(-18, -24);
    ctx.lineTo(22, -22);
    ctx.lineTo(34, 18);
    ctx.quadraticCurveTo(18, 56, 8, 96);
    ctx.lineTo(-22, 96);
    ctx.quadraticCurveTo(-30, 38, -18, -24);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#8a151b";
    ctx.beginPath();
    ctx.moveTo(-6, -12);
    ctx.lineTo(12, -8);
    ctx.lineTo(6, 48);
    ctx.lineTo(-10, 32);
    ctx.closePath();
    ctx.fill();
    // Stained ID badge.
    ctx.fillStyle = "#b8b4a0";
    ctx.fillRect(-38, 12, 16, 12);
    ctx.fillStyle = "#7a1414";
    ctx.fillRect(-36, 14, 12, 3);

    // Skeletal angled left arm with gnarled reaching claws.
    ctx.fillStyle = "#4b564a";
    ctx.beginPath();
    ctx.moveTo(-58, -6);
    ctx.lineTo(-90, 26 + sway);
    ctx.lineTo(-78, 76 + sway);
    ctx.lineTo(-64, 72 + sway);
    ctx.lineTo(-72, 30 + sway);
    ctx.lineTo(-46, 12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#1b221b";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // Clawed fingers.
    ctx.strokeStyle = "#7c8778";
    ctx.lineWidth = 3;
    for (let f = -1; f <= 2; f++) {
      ctx.beginPath();
      ctx.moveTo(-74 + f * 5, 72 + sway);
      ctx.lineTo(-80 + f * 7, 94 + sway);
      ctx.stroke();
    }

    // Dangling IV tube.
    ctx.strokeStyle = "#7da893";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-30, 8);
    ctx.bezierCurveTo(-68, 22, -62, 70, -34, 88);
    ctx.stroke();

    // Right arm thrusting bloodied bone-scalpel upward.
    ctx.fillStyle = "#525e50";
    ctx.beginPath();
    ctx.moveTo(54, -8);
    ctx.lineTo(86, 16 - sway * 0.6);
    ctx.lineTo(74, 58 - sway * 0.6);
    ctx.lineTo(60, 52 - sway * 0.6);
    ctx.lineTo(68, 22 - sway * 0.6);
    ctx.lineTo(44, 14);
    ctx.closePath();
    ctx.fill();
    // Gleaming serrated surgical blade.
    ctx.fillStyle = "#c7d0cf";
    ctx.beginPath();
    ctx.moveTo(64, 48 - sway * 0.6);
    ctx.lineTo(96, 2 - sway * 0.6);
    ctx.lineTo(78, 52 - sway * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#b3171d";
    ctx.beginPath();
    ctx.moveTo(76, 30 - sway * 0.6);
    ctx.lineTo(95, 4 - sway * 0.6);
    ctx.lineTo(82, 34 - sway * 0.6);
    ctx.closePath();
    ctx.fill();

    // Chiaroscuro necrotic skull/head tilted unnaturally.
    ctx.save();
    ctx.translate(twitch, -54);
    ctx.rotate(-0.12 + Math.sin(t * 2.0) * 0.06);

    const skull = ctx.createRadialGradient(-8, -16, 4, 2, 4, 44);
    skull.addColorStop(0, "#97a38e");
    skull.addColorStop(0.55, "#596354");
    skull.addColorStop(1, "#1e241d");
    ctx.fillStyle = skull;
    ctx.beginPath();
    ctx.moveTo(-26, -12);
    ctx.quadraticCurveTo(-30, -40, 0, -40);
    ctx.quadraticCurveTo(30, -40, 26, -10);
    ctx.lineTo(22, 16);
    ctx.lineTo(14, 34);
    ctx.lineTo(-14, 34);
    ctx.lineTo(-22, 14);
    ctx.closePath();
    ctx.fill();

    // Bloodstained scrub cap & torn skin veins.
    ctx.fillStyle = "#20332e";
    ctx.beginPath();
    ctx.moveTo(-28, -18);
    ctx.quadraticCurveTo(0, -48, 28, -18);
    ctx.lineTo(22, -14);
    ctx.quadraticCurveTo(0, -24, -22, -14);
    ctx.closePath();
    ctx.fill();

    // Deep sunken orbits + bloodshot glowing pupils.
    ctx.fillStyle = "#0a0707";
    ctx.beginPath();
    ctx.ellipse(-11, -7, 8.5, 6.5, 0.25, 0, Math.PI * 2);
    ctx.ellipse(11, -5, 7.5, 8.5, -0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ff4a36";
    ctx.beginPath();
    ctx.arc(-10, -7, 2.0, 0, Math.PI * 2);
    ctx.arc(11, -4, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Skeletal nasal cavity.
    ctx.fillStyle = "#171212";
    ctx.beginPath();
    ctx.moveTo(0, 1);
    ctx.lineTo(-4, 10);
    ctx.lineTo(4, 10);
    ctx.closePath();
    ctx.fill();

    // Torn gaping bloody jaw + uneven teeth.
    ctx.fillStyle = "#210508";
    ctx.beginPath();
    ctx.moveTo(-15, 16);
    ctx.quadraticCurveTo(0, 12, 15, 16);
    ctx.lineTo(12, 32);
    ctx.quadraticCurveTo(0, 36, -12, 32);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#c9bfa0";
    for (let tx = -11; tx <= 9; tx += 5) {
      ctx.fillRect(tx, 15, 3.2, 5);
      ctx.fillRect(tx + 1, 28, 3.2, 4);
    }

    // Dangling torn surgical mask hanging off one ear.
    ctx.fillStyle = "#5f7d76";
    ctx.beginPath();
    ctx.moveTo(14, 12);
    ctx.lineTo(28, 4);
    ctx.lineTo(24, 28);
    ctx.lineTo(10, 34);
    ctx.closePath();
    ctx.fill();

    // Blood streaks pouring from jaw.
    ctx.fillStyle = "#941117";
    ctx.fillRect(-8, 30, 3.5, 28);
    ctx.fillRect(3, 32, 3, 20);
    ctx.fillRect(10, 29, 2.2, 14);
    ctx.restore();
  }

  _drawSporeCarrier(ctx, t) {
    const pulse = 1 + 0.08 * Math.sin(t * 4.5);
    // Hunched rotting body mass.
    ctx.fillStyle = "#353f2f";
    ctx.beginPath();
    ctx.moveTo(-78, 96);
    ctx.quadraticCurveTo(-84, -30, -10, -56);
    ctx.quadraticCurveTo(78, -42, 82, 96);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#1c2418";
    ctx.lineWidth = 3;
    ctx.stroke();

    // Glowing ruptured viral pustules/sacs.
    const sacs = [
      [-34, -22, 22], [28, -32, 26], [42, 16, 18], [-44, 24, 16], [6, 18, 20], [-8, -50, 15],
    ];
    sacs.forEach(([sx, sy, sr], idx) => {
      const p = sr * (0.94 + 0.08 * Math.sin(t * 3.8 + idx * 1.1));
      ctx.fillStyle = idx % 2 === 0 ? "#8de034" : "#c7d92e";
      ctx.beginPath();
      ctx.arc(sx, sy, p, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(35, 58, 12, 0.55)";
      ctx.beginPath();
      ctx.arc(sx + 3, sy + 2, p * 0.42, 0, Math.PI * 2);
      ctx.fill();
    });

    // Skeletal exposed ribs peeking through flesh.
    ctx.strokeStyle = "#c8c2a6";
    ctx.lineWidth = 3;
    for (let ry = 10; ry <= 48; ry += 12) {
      ctx.beginPath();
      ctx.moveTo(-22, ry);
      ctx.quadraticCurveTo(0, ry + 6, 20, ry - 2);
      ctx.stroke();
    }

    // Mutated split jaw head.
    ctx.fillStyle = "#5c6b4d";
    ctx.beginPath();
    ctx.ellipse(-8, -34, 26, 28, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#17200d";
    ctx.beginPath();
    ctx.moveTo(-24, -28);
    ctx.lineTo(14, -18);
    ctx.lineTo(-4, -2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#e8ff6e";
    ctx.beginPath();
    ctx.arc(-18, -42, 4 * pulse, 0, Math.PI * 2);
    ctx.arc(2, -46, 3 * pulse, 0, Math.PI * 2);
    ctx.arc(-4, -36, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawButcher(ctx, t) {
    const heave = Math.sin(t * 2.4) * 4;
    // Massive broad shoulders + bloodied butcher apron.
    ctx.fillStyle = "#2b2321";
    ctx.beginPath();
    ctx.moveTo(-92, 98);
    ctx.lineTo(-82, -26 + heave);
    ctx.lineTo(-32, -52 + heave);
    ctx.lineTo(36, -52 + heave);
    ctx.lineTo(84, -22 + heave);
    ctx.lineTo(94, 98);
    ctx.closePath();
    ctx.fill();

    // Yellow-brown torn hazmat apron stained dark crimson.
    ctx.fillStyle = "#7a662f";
    ctx.fillRect(-46, -18 + heave, 92, 114);
    ctx.fillStyle = "#5e0f14";
    ctx.beginPath();
    ctx.moveTo(-40, -4 + heave);
    ctx.quadraticCurveTo(2, 46, -24, 96);
    ctx.lineTo(38, 96);
    ctx.quadraticCurveTo(32, 24, 24, -10 + heave);
    ctx.closePath();
    ctx.fill();

    // Iron chains across chest.
    ctx.strokeStyle = "#7d888c";
    ctx.lineWidth = 4;
    ctx.setLineDash([7, 4]);
    ctx.beginPath();
    ctx.moveTo(-70, -14 + heave);
    ctx.lineTo(72, 48 + heave);
    ctx.moveTo(72, -16 + heave);
    ctx.lineTo(-70, 44 + heave);
    ctx.stroke();
    ctx.setLineDash([]);

    // Giant serrated cleaver.
    ctx.save();
    ctx.translate(74, 20 + heave);
    ctx.rotate(-0.35 + Math.sin(t * 2.2) * 0.08);
    ctx.fillStyle = "#9da4a8";
    ctx.fillRect(-6, -90, 42, 74);
    ctx.fillStyle = "#7a1115";
    ctx.fillRect(14, -90, 22, 58);
    ctx.fillStyle = "#2b1c14";
    ctx.fillRect(-2, -16, 12, 34);
    ctx.restore();

    // Bolted iron mask head.
    ctx.fillStyle = "#574a44";
    ctx.beginPath();
    ctx.ellipse(0, -64 + heave, 32, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#33393d";
    this._roundRect(ctx, -28, -58 + heave, 56, 28, 6);
    ctx.fill();
    ctx.strokeStyle = "#181a1c";
    ctx.lineWidth = 2;
    ctx.stroke();
    // Slits leaking glow.
    ctx.fillStyle = "#ff5c3b";
    ctx.fillRect(-16, -72 + heave, 10, 4);
    ctx.fillRect(6, -72 + heave, 10, 4);
    // Blood leaking through cage grate.
    ctx.fillStyle = "#9e1417";
    for (let gx = -18; gx <= 18; gx += 9) {
      ctx.fillRect(gx, -56 + heave, 3, 24);
    }
  }

  _drawPatientZero(ctx, t) {
    const pulse = 1 + 0.12 * Math.sin(t * 6.2);
    // Shattered cylindrical containment tank behind boss.
    ctx.fillStyle = "rgba(42, 118, 62, 0.25)";
    ctx.fillRect(-86, -84, 172, 178);
    ctx.strokeStyle = "#5c8c68";
    ctx.lineWidth = 5;
    ctx.strokeRect(-86, -84, 172, 178);
    // Tank jagged glass crack silhouette.
    ctx.fillStyle = "rgba(180, 240, 200, 0.18)";
    ctx.beginPath();
    ctx.moveTo(-86, -84);
    ctx.lineTo(-28, -84);
    ctx.lineTo(-56, -24);
    ctx.lineTo(-86, 12);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(86, -84);
    ctx.lineTo(36, -84);
    ctx.lineTo(64, -18);
    ctx.lineTo(86, 20);
    ctx.closePath();
    ctx.fill();

    // Tangled black bio-cables.
    ctx.strokeStyle = "#161b18";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-64, -84);
    ctx.bezierCurveTo(-110, -20, -90, 40, -20, 4);
    ctx.moveTo(64, -84);
    ctx.bezierCurveTo(116, -24, 96, 46, 20, 8);
    ctx.stroke();

    // Mutated elongated torso & oozing ribs.
    ctx.fillStyle = "#3b1b24";
    ctx.beginPath();
    ctx.moveTo(-58, 92);
    ctx.quadraticCurveTo(-76, -12, -16, -42);
    ctx.quadraticCurveTo(72, -16, 62, 92);
    ctx.closePath();
    ctx.fill();

    // Exposed pulsing bio-heart core.
    ctx.fillStyle = "#a6ff3d";
    ctx.beginPath();
    ctx.arc(0, 18, 22 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#d92128";
    ctx.beginPath();
    ctx.arc(0, 18, 13 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Multi-eyed apex bioweapon head.
    ctx.fillStyle = "#5c4a52";
    ctx.beginPath();
    ctx.ellipse(0, -48, 38, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1d0408";
    ctx.beginPath();
    ctx.ellipse(0, -34, 24, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    const eyes = [[-22, -58], [-10, -64], [2, -58], [16, -63], [24, -52], [-16, -48]];
    eyes.forEach(([ox, oy], i) => {
      ctx.fillStyle = i % 2 === 0 ? "#b8ff38" : "#ff4238";
      ctx.beginPath();
      ctx.arc(ox, oy, 3.8, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  _drawStatusRow(ctx, cx, cy, ward, bleed, fear, lucidity, center = true) {
    const items = [];
    if (ward > 0) items.push({ txt: `Osłona ${ward}`, bg: "#1a333d", border: "#6ca3b8" });
    if (bleed > 0) items.push({ txt: `Krwawienie ${bleed}`, bg: "#471416", border: "#d93d3d" });
    if (fear > 0) items.push({ txt: `Strach ${fear}`, bg: "#423311", border: "#d8be37" });
    if (lucidity > 0) items.push({ txt: `Skupienie ${lucidity}`, bg: "#1f381c", border: "#8fe34c" });
    if (!items.length) return;
    ctx.save();
    ctx.font = "700 11.5px ui-monospace, monospace";
    const gap = 8;
    const widths = items.map((it) => ctx.measureText(it.txt).width + 18);
    const totalW = widths.reduce((a, b) => a + b, 0) + gap * (items.length - 1);
    let x = center ? cx - totalW / 2 : cx;
    items.forEach((it, idx) => {
      const w = widths[idx];
      ctx.fillStyle = it.bg;
      this._roundRect(ctx, x, cy, w, 22, 4);
      ctx.fill();
      ctx.strokeStyle = it.border;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = "#eef4eb";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(it.txt, x + w / 2, cy + 11);
      x += w + gap;
    });
    ctx.restore();
  }

  _drawPiles(ctx, s) {
    this._drawMiniPile(ctx, 56, 514, "TALIA", s.deckLen, "#2a352e", "#6ca3b8");
    this._drawMiniPile(ctx, 1132, 408, "ZUŻYTE", s.discardLen, "#2b211f", "#b87a52");
    if (s.exiledLen > 0) {
      this._drawMiniPile(ctx, 1132, 510, "SPALONE", s.exiledLen, "#2c2f1b", "#9be03a");
    }
  }

  _drawMiniPile(ctx, x, y, label, count, color, border) {
    ctx.save();
    ctx.fillStyle = color;
    this._roundRect(ctx, x, y, 96, 74, 6);
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = "#eef4eb";
    ctx.font = "900 24px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText(String(count), x + 48, y + 36);
    ctx.fillStyle = "#b7c4b8";
    ctx.font = "700 10px ui-monospace, monospace";
    ctx.fillText(label, x + 48, y + 58);
    ctx.restore();
  }

  _drawPlayerHud(ctx, s) {
    const x = 42;
    const y = 328;
    ctx.save();
    ctx.fillStyle = "rgba(10, 15, 12, 0.92)";
    this._roundRect(ctx, x, y, 234, 150, 6);
    ctx.fill();
    ctx.strokeStyle = s.playerSanity <= 8 ? "#9be03a" : "#3f4d45";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    this._drawBar(ctx, x + 14, y + 16, 206, 22, s.playerHp, s.playerMaxHp, "#b32929", `HP  ${s.playerHp}/${s.playerMaxHp}`);
    this._drawBar(ctx, x + 14, y + 48, 206, 22, s.playerSanity, s.playerMaxSanity, "#598c2b", `ODPORNOŚĆ  ${s.playerSanity}/${s.playerMaxSanity}`);

    // Brass 12-gauge shotgun shells representing Action/Energy points.
    ctx.fillStyle = "#b7c4b8";
    ctx.font = "700 11px ui-monospace, monospace";
    ctx.textAlign = "left";
    ctx.fillText(`AKCJE / AMMO  ${s.energy}/${s.maxEnergy}`, x + 14, y + 90);
    for (let i = 0; i < Math.max(s.maxEnergy, s.energy); i++) {
      const mx = x + 18 + i * 28;
      const my = y + 102;
      const lit = i < s.energy;
      ctx.fillStyle = lit ? "#b82d2d" : "#222624";
      ctx.fillRect(mx, my, 16, 24);
      ctx.fillStyle = lit ? "#d8be37" : "#404540";
      ctx.fillRect(mx, my + 24, 16, 9);
      ctx.strokeStyle = lit ? "#f0d965" : "#333935";
      ctx.lineWidth = 1;
      ctx.strokeRect(mx, my, 16, 33);
    }

    ctx.restore();
    this._drawStatusRow(ctx, x + 2, y + 156, s.playerWard, s.playerBleed, s.playerFear, s.playerLucidity, false);
  }

  _drawBar(ctx, x, y, w, h, val, max, fill, label) {
    ctx.fillStyle = "#080b09";
    this._roundRect(ctx, x, y, w, h, 3);
    ctx.fill();
    ctx.strokeStyle = "#334039";
    ctx.lineWidth = 1;
    ctx.stroke();
    const ratio = max > 0 ? Math.max(0, Math.min(1, val / max)) : 0;
    ctx.fillStyle = fill;
    this._roundRect(ctx, x + 2, y + 2, (w - 4) * ratio, h - 4, 2);
    ctx.fill();
    ctx.fillStyle = "#f4f7f2";
    ctx.font = "800 11.5px ui-monospace, monospace";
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
      if (!canPlay && s.phase === PHASE.PLAYER_TURN) ctx.globalAlpha = 0.6;
      ctx.fillStyle = "rgba(0,0,0,0.62)";
      this._roundRect(ctx, x + 4, y + 8, cw, ch, 6);
      ctx.fill();

      // Tactical field-dossier cardstock.
      const body = ctx.createLinearGradient(x, y, x, y + ch);
      body.addColorStop(0, def.tag === "ZAKAŻENIE" ? "#262d18" : "#1c2420");
      body.addColorStop(1, def.tag === "ZAKAŻENIE" ? "#161a0e" : "#101512");
      ctx.fillStyle = body;
      this._roundRect(ctx, x, y, cw, ch, 6);
      ctx.fill();

      ctx.strokeStyle = isHover ? "#d8be37" : canPlay ? def.color : "#344038";
      ctx.lineWidth = isHover ? 2.6 : 1.8;
      ctx.stroke();

      // Top biohazard/class stripe.
      ctx.fillStyle = def.color;
      ctx.fillRect(x + 2, y + 2, cw - 4, 4);

      // Cost badge (brass shell rim).
      ctx.fillStyle = canPlay ? "#8a2222" : "#282e2b";
      ctx.beginPath();
      ctx.arc(x + 20, y + 22, 12.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#d8be37";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = "#fff8df";
      ctx.font = "900 13px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(def.cost), x + 20, y + 22);

      // Keybind stamp.
      ctx.fillStyle = "#8fa192";
      ctx.font = "700 10px ui-monospace, monospace";
      ctx.textAlign = "right";
      ctx.fillText(`[${i + 1}]`, x + cw - 9, y + 21);

      // Art box.
      ctx.fillStyle = "rgba(6, 10, 8, 0.78)";
      this._roundRect(ctx, x + 12, y + 40, cw - 24, 68, 4);
      ctx.fill();
      ctx.strokeStyle = `${def.color}66`;
      ctx.lineWidth = 1;
      ctx.stroke();
      this._drawCardArt(ctx, def.art, x + cw / 2, y + 74, def.color);

      // Tag + Name + Description.
      ctx.textAlign = "center";
      ctx.fillStyle = def.color;
      ctx.font = "800 9.5px ui-monospace, monospace";
      ctx.fillText(def.tag, x + cw / 2, y + 122);

      ctx.fillStyle = "#eef4eb";
      ctx.font = "800 11.5px system-ui, sans-serif";
      this._wrapText(ctx, def.name, x + cw / 2, y + 137, cw - 14, 13);

      ctx.fillStyle = "#b0beb2";
      ctx.font = "500 10px system-ui, sans-serif";
      this._wrapText(ctx, def.desc, x + cw / 2, y + 166, cw - 14, 12.5);

      ctx.restore();
    }
  }

  _drawCardArt(ctx, art, cx, cy, color) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2.2;
    switch (art) {
      case "knife":
        ctx.beginPath();
        ctx.moveTo(-18, 16);
        ctx.lineTo(14, -18);
        ctx.lineTo(18, -10);
        ctx.lineTo(-8, 18);
        ctx.closePath();
        ctx.fillStyle = "#cbd4d0";
        ctx.fill();
        ctx.fillStyle = color;
        ctx.fillRect(-19, 10, 12, 10);
        ctx.fillStyle = "#a81818";
        ctx.fillRect(6, -14, 5, 10);
        break;
      case "kevlar":
        ctx.beginPath();
        ctx.moveTo(-16, -18);
        ctx.lineTo(-6, -18);
        ctx.lineTo(-4, -12);
        ctx.lineTo(4, -12);
        ctx.lineTo(6, -18);
        ctx.lineTo(16, -18);
        ctx.lineTo(20, 4);
        ctx.lineTo(14, 20);
        ctx.lineTo(-14, 20);
        ctx.lineTo(-20, 4);
        ctx.closePath();
        ctx.stroke();
        ctx.fillRect(-10, -4, 20, 14);
        break;
      case "molotov":
        ctx.fillStyle = "#4d6b47";
        ctx.fillRect(-8, -2, 16, 22);
        ctx.fillRect(-3, -14, 6, 12);
        ctx.fillStyle = "#f08d32";
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.quadraticCurveTo(-12, -22, 2, -28);
        ctx.quadraticCurveTo(14, -18, 0, -10);
        ctx.fill();
        ctx.fillStyle = "#fff1a6";
        ctx.beginPath();
        ctx.arc(0, -18, 4, 0, Math.PI * 2);
        ctx.fill();
        break;
      case "machete":
        ctx.fillStyle = "#c8cfd1";
        ctx.beginPath();
        ctx.moveTo(-22, 14);
        ctx.lineTo(16, -20);
        ctx.lineTo(24, -12);
        ctx.lineTo(-8, 16);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#a31418";
        ctx.beginPath();
        ctx.arc(12, 8, 4, 0, Math.PI * 2);
        ctx.arc(4, 16, 3, 0, Math.PI * 2);
        ctx.fill();
        break;
      case "medkit":
        ctx.fillStyle = "#dce6dc";
        ctx.fillRect(-18, -14, 36, 28);
        ctx.fillStyle = "#c42929";
        ctx.fillRect(-4, -9, 8, 18);
        ctx.fillRect(-9, -4, 18, 8);
        break;
      case "dirty_syringe":
        ctx.rotate(-0.65);
        ctx.strokeStyle = "#b6e043";
        ctx.strokeRect(-14, -6, 26, 12);
        ctx.fillStyle = "#8fe34c";
        ctx.fillRect(-10, -4, 14, 8);
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.lineTo(26, 0);
        ctx.moveTo(-14, 0);
        ctx.lineTo(-24, 0);
        ctx.stroke();
        break;
      case "shotgun":
        ctx.fillStyle = "#9da8a3";
        ctx.fillRect(-26, -6, 46, 6);
        ctx.fillStyle = "#5c3b24";
        ctx.fillRect(-26, 0, 18, 9);
        ctx.fillStyle = "#e04838";
        ctx.beginPath();
        ctx.moveTo(20, -3);
        ctx.lineTo(30, -11);
        ctx.lineTo(26, -3);
        ctx.lineTo(32, 3);
        ctx.lineTo(22, 2);
        ctx.closePath();
        ctx.fill();
        break;
      case "serum":
        ctx.strokeStyle = "#5cd69a";
        ctx.strokeRect(-8, -10, 16, 28);
        ctx.fillStyle = "#5cd69a";
        ctx.fillRect(-6, 0, 12, 16);
        ctx.fillStyle = "#d8e6df";
        ctx.fillRect(-6, -16, 12, 6);
        break;
      case "wire":
        ctx.beginPath();
        ctx.moveTo(-26, -8);
        ctx.lineTo(26, -8);
        ctx.moveTo(-26, 8);
        ctx.lineTo(26, 8);
        ctx.stroke();
        for (let wx = -18; wx <= 18; wx += 12) {
          ctx.beginPath();
          ctx.moveTo(wx - 4, -14);
          ctx.lineTo(wx + 4, 14);
          ctx.moveTo(wx + 4, -14);
          ctx.lineTo(wx - 4, 14);
          ctx.stroke();
        }
        break;
      case "flashbang":
        ctx.fillStyle = "#57615a";
        ctx.fillRect(-9, -12, 18, 26);
        ctx.fillStyle = "#d8be37";
        ctx.fillRect(-9, -3, 18, 6);
        ctx.strokeRect(-14, -18, 10, 6);
        break;
      case "cdc":
        ctx.fillStyle = "#7a2c24";
        ctx.fillRect(-18, -14, 36, 28);
        ctx.fillStyle = "#d8be37";
        ctx.fillRect(-18, -18, 14, 5);
        ctx.fillStyle = "#eee6cc";
        ctx.fillRect(-10, -4, 20, 3);
        ctx.fillRect(-10, 3, 14, 3);
        break;
      case "virus":
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.fill();
        for (let a = 0; a < 8; a++) {
          const ang = (a / 8) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * 10, Math.sin(ang) * 10);
          ctx.lineTo(Math.cos(ang) * 20, Math.sin(ang) * 20);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(Math.cos(ang) * 21, Math.sin(ang) * 21, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      default:
        // Biohazard necrosis emblem.
        ctx.beginPath();
        ctx.arc(0, -6, 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-8, 8, 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(8, 8, 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "#0e120f";
        ctx.beginPath();
        ctx.arc(0, 3, 4, 0, Math.PI * 2);
        ctx.fill();
        break;
    }
    ctx.restore();
  }

  _drawPlayedCardAnim(ctx, s) {
    if (s.cardPlayAnim <= 0.02) return;
    const def = CARDS[s.cardPlayKind] || CARDS[0];
    const t = s.cardPlayAnim;
    ctx.save();
    ctx.globalAlpha = t * 0.92;
    ctx.translate(640, 360 + t * 90);
    ctx.scale(0.92 + (1 - t) * 0.25, 0.92 + (1 - t) * 0.25);
    ctx.fillStyle = "#141b17";
    this._roundRect(ctx, -60, -82, 120, 164, 6);
    ctx.fill();
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    this._drawCardArt(ctx, def.art, 0, -14, def.color);
    ctx.fillStyle = "#eef4eb";
    ctx.font = "800 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(def.name, 0, 48);
    ctx.restore();
  }

  _drawParticles(ctx, s) {
    ctx.save();
    for (const p of s.particles) {
      let col = `rgba(180, 224, 150, ${p.alpha})`;
      if (p.kind === 1) col = `rgba(255, 198, 90, ${p.alpha})`; // lamp spark
      else if (p.kind === 2) col = `rgba(148, 212, 108, ${p.alpha * 0.45})`; // viral spore
      else if (p.kind === 3) col = `rgba(210, 28, 30, ${p.alpha})`; // arterial blood
      else if (p.kind === 4) col = `rgba(255, 130, 36, ${p.alpha})`; // molotov fire
      else if (p.kind === 5) col = `rgba(116, 184, 212, ${p.alpha})`; // armor spark
      else if (p.kind === 6) col = `rgba(146, 228, 56, ${p.alpha})`; // bio-pathogen
      else if (p.kind === 7) col = `rgba(92, 214, 154, ${p.alpha})`; // antivirus mist
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawCracksAndOverlay(ctx, s) {
    // Cracked quarantine glass in top-right corner + subtle scanlines.
    ctx.save();
    ctx.strokeStyle = "rgba(210, 232, 220, 0.14)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(LOGICAL_W - 14, 120);
    ctx.lineTo(LOGICAL_W - 68, 168);
    ctx.lineTo(LOGICAL_W - 110, 152);
    ctx.moveTo(LOGICAL_W - 68, 168);
    ctx.lineTo(LOGICAL_W - 84, 214);
    ctx.stroke();

    ctx.fillStyle = "rgba(0, 0, 0, 0.1)";
    for (let y = 0; y < LOGICAL_H; y += 4) {
      ctx.fillRect(0, y, LOGICAL_W, 1);
    }
    ctx.restore();
  }

  _drawFlashAndVignette(ctx, s) {
    if (s.flashAlpha > 0.01) {
      let color = "220, 32, 32";
      if (s.flashKind === 2) color = "132, 218, 52"; // toxic green viral flash
      else if (s.flashKind === 3) color = "108, 168, 198";
      else if (s.flashKind === 4) color = "86, 208, 148";
      ctx.fillStyle = `rgba(${color}, ${s.flashAlpha * 0.34})`;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    }

    const lowImm = s.playerSanity <= 8;
    const pulse = lowImm ? 0.08 * Math.sin(s.time * 6.5) : 0;
    const vig = ctx.createRadialGradient(640, 340, lowImm ? 230 : 320, 640, 360, 760);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, lowImm ? `rgba(52, 8, 8, ${0.84 + pulse})` : "rgba(0,0,0,0.72)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
  }

  _drawBanner(ctx, s) {
    if (s.bannerTimer <= 0.04 || !BANNERS[s.bannerKind]) return;
    const alpha = Math.min(1, s.bannerTimer * 1.4);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "rgba(8, 12, 10, 0.8)";
    ctx.fillRect(0, 248, LOGICAL_W, 56);
    ctx.strokeStyle = "#c2a82e";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(220, 248);
    ctx.lineTo(1060, 248);
    ctx.moveTo(220, 304);
    ctx.lineTo(1060, 304);
    ctx.stroke();
    ctx.fillStyle = "#f2eed8";
    ctx.font = "900 22px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(BANNERS[s.bannerKind], LOGICAL_W / 2, 276);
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
