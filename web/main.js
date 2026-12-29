import { HorrorAudio } from "./audio.js";
import { FONT_MONO, BUI_THEMES, traceChamferRect } from "./ui/blood-ui.js";

const FONT_DISPLAY = '"Cinzel", Georgia, serif';
const FONT_SANS = '"Alegreya", Georgia, serif';
const BUI = BUI_THEMES.amber;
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
  { name: "Nóż Taktyczny", cost: 1, tag: "ATAK", color: "#e8645a", rim: "#7c2323", art: "knife", img: "./assets/card_knife.webp", desc: "Zadaje 6 obrażeń." },
  { name: "Płyta Balistyczna", cost: 1, tag: "OBRONA", color: "#68b0cf", rim: "#254c5e", art: "kevlar", img: "./assets/card_kevlar.webp", desc: "Daje +6 Osłony." },
  { name: "Koktajl Mołotowa", cost: 1, tag: "OGIEŃ", color: "#f29435", rim: "#7a4012", art: "molotov", img: "./assets/card_molotov.webp", desc: "4 obr. · +1 Skup. · +1 Odp." },
  { name: "Maczeta", cost: 1, tag: "KRWAWIENIE", color: "#e8645a", rim: "#6b151a", art: "machete", img: "./assets/card_machete.webp", desc: "4 obr. · 2 Krwawienia." },
  { name: "Bandaż i Adrenalina", cost: 1, tag: "MEDYK", color: "#76d16b", rim: "#2a5e24", art: "medkit", img: "./assets/card_medkit.webp", desc: "+3 HP · +2 Odp. · Dobierz 1." },
  { name: "Brudna Strzykawka", cost: 0, tag: "RYZYKO", color: "#b7e63e", rim: "#496315", art: "dirty_syringe", img: "./assets/card_dirty_syringe.webp", desc: "−3 Odp. · +1 Akc. · +1 Sk. · +1k" },
  { name: "Strzelba Kal. 12", cost: 2, tag: "CIĘŻKI", color: "#e8523a", rim: "#7d2114", art: "shotgun", img: "./assets/card_shotgun.webp", desc: "−4 Odp. · 15 obr. · 2 Krwaw." },
  { name: "Surowica", cost: 2, tag: "LEK", color: "#5ce0a0", rim: "#1c5e3f", art: "serum", img: "./assets/card_serum.webp", desc: "+7 HP · +4 Odp. · Oczyść 2." },
  { name: "Barykada z Drutu", cost: 2, tag: "OBRONA", color: "#80bfd4", rim: "#2c505e", art: "wire", img: null, desc: "+11 Osłony · +2 Skupienia." },
  { name: "Granat Błyskowy", cost: 1, tag: "KONTROLA", color: "#e3c93b", rim: "#695a13", art: "flashbang", img: null, desc: "5 obr. · +3 Osł. · 2 Strachu." },
  { name: "Teczka CDC", cost: 1, tag: "TAKTYKA", color: "#c9b070", rim: "#5e4e2a", art: "cdc", img: null, desc: "Dobierz 2 karty · +1 Skup." },
  { name: "Wirus: Gorączka", cost: 1, tag: "ZAKAŻENIE", color: "#99b834", rim: "#3c4a12", art: "virus", img: null, desc: "Spal (w ręce: −2 Odp.)." },
  { name: "Mutacja: Nekroza", cost: 1, tag: "ZAKAŻENIE", color: "#b54865", rim: "#4d1a28", art: "necrosis", img: null, desc: "Spal (w ręce: −2 HP, −1 Odp.)." },
];

const ENEMIES = [
  { name: "Zainfekowany Sanitariusz", code: "OBJ-017", title: "Oddział ratunkowy · faza agresywna", accent: "#d94141", img: "./assets/enemy_medic.webp" },
  { name: "Nosiciel Zarodników", code: "OBJ-042", title: "Pęknięte pęcherze · aerozol bio", accent: "#a3e635", img: "./assets/enemy_spore.webp" },
  { name: "Rzeźnik z Izolatki", code: "OBJ-089", title: "Wyłom w skrzydle B · ciężki obiekt", accent: "#e8a538", img: "./assets/enemy_butcher.webp" },
  { name: "Pacjent Zero", code: "KOMORA-00", title: "Źródło epidemii · zagrożenie krytyczne", accent: "#5ce67a", img: "./assets/enemy_patient_zero.webp" },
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

function loadImage(src) {
  return new Promise((resolve) => {
    const im = new Image();
    im.decoding = "async";
    im.onload = () => resolve(im);
    im.onerror = () => resolve(null);
    im.src = src;
  });
}

class BloodGameHost {
  constructor() {
    this.canvas = document.getElementById("game-canvas");
    this.ctx = this.canvas.getContext("2d");
    this.audio = new HorrorAudio();

    this.assets = {
      board: null,
      enemies: new Map(),
      cards: new Map(),
    };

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

  async _preloadAssets() {
    const tasks = [
      loadImage("./assets/bg_bunker.webp").then((im) => { this.assets.board = im; }),
    ];
    ENEMIES.forEach((e, idx) => {
      tasks.push(loadImage(e.img).then((im) => { if (im) this.assets.enemies.set(idx, im); }));
    });
    CARDS.forEach((c, idx) => {
      if (c.img) {
        tasks.push(loadImage(c.img).then((im) => { if (im) this.assets.cards.set(idx, im); }));
      }
    });
    await Promise.all(tasks);
  }

  async init() {
    this._bindEvents();
    this._resizeCanvas();
    window.addEventListener("resize", () => this._resizeCanvas());

    const [wasmResp, buildInfo] = await Promise.all([
      fetch("./blood_engine.wasm"),
      fetch("./build-info.json").then((r) => (r.ok ? r.json() : null)).catch(() => null),
      this._preloadAssets(),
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
      this.el.btnMute.textContent = next ? "Audio: Wył. [M]" : "Audio: Wł. [M]";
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
      if (key === "m") { this.el.btnMute.click(); return; }
      if (key === "r") { this.restart(); return; }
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
          if (idx < this.snap.hand.length) this.dispatch(ACT.PLAY_CARD, idx, 0);
        }
      } else if (this.snap.phase === PHASE.REWARD) {
        if (key >= "1" && key <= "3") this.dispatch(ACT.PICK_REWARD, Number(key) - 1, 0);
        else if (key === "s") this.dispatch(ACT.SKIP_REWARD, 0, 0);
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
      this.enemyTimer = 0.54;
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
      this.audio.play(mem[off] >>> 0, bitsToF32(mem[off + 1]), bitsToF32(mem[off + 2]));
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
        const why = s.playerSanity === 0 ? "Wirus przejął układ nerwowy: mutacja 100%." : "Utrata funkcji życiowych w strefie kwarantanny.";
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
      btn.style.borderLeftColor = c.color;
      const thumb = c.img ? `<img class="reward-art" src="${c.img}" alt="">` : "";
      btn.innerHTML = `
        <div class="reward-meta"><span>${c.tag}</span><span>[${idx + 1}] · ${c.cost} akc.</span></div>
        ${thumb}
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
          if (this.enemyTimer <= 0) this.dispatch(ACT.RESOLVE_ENEMY, 0, 0);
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

    this._drawBoardBackground(ctx, s);
    this._drawMist(ctx, s);
    this._drawEnemyPortrait(ctx, s);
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
      ctx.font = `600 12px ${FONT_MONO}`;
      const tw = Math.max(195, Math.min(350, ctx.measureText(this.toast).width + 32));
      const tx = LOGICAL_W - tw - 26;
      const ty = 22;
      ctx.fillStyle = BUI.bgPanelAlpha;
      this._roundRect(ctx, tx, ty, tw, 34, 6);
      ctx.fill();
      ctx.strokeStyle = BUI.accent;
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.fillStyle = BUI.text;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(this.toast, tx + tw / 2, ty + 17);
      ctx.restore();
    }

    ctx.restore();
  }

  _drawBoardBackground(ctx, s) {
    if (this.assets.board) {
      ctx.drawImage(this.assets.board, -12, -12, LOGICAL_W + 24, LOGICAL_H + 24);
    } else {
      ctx.fillStyle = BUI.bgVoid;
      ctx.fillRect(-40, -40, LOGICAL_W + 80, LOGICAL_H + 80);
    }

    // Subtle animated overlay matching Blood's fixed-timestep lighting (flickering lamp + red emergency beacon).
    const flick = s.candleFlicker;
    const alarmPulse = 0.5 + 0.5 * Math.sin(s.time * (s.playerSanity <= 8 ? 9.5 : 3.2));
    const lowImm = s.playerSanity <= 8;

    const beaconGlow = ctx.createRadialGradient(118, 130, 8, 118, 130, 260);
    beaconGlow.addColorStop(0, `rgba(232, 100, 90, ${0.24 * alarmPulse})`);
    beaconGlow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = beaconGlow;
    ctx.fillRect(0, 0, 460, 400);

    const centerDim = ctx.createRadialGradient(640, 250, 90, 640, 340, 740);
    centerDim.addColorStop(0, lowImm ? `rgba(168, 40, 37, ${0.14 * flick})` : `rgba(94, 194, 159, ${0.06 * flick})`);
    centerDim.addColorStop(1, "rgba(4, 7, 6, 0.56)");
    ctx.fillStyle = centerDim;
    ctx.fillRect(-20, -20, LOGICAL_W + 40, LOGICAL_H + 40);

    // Compact REC CAM-04 indicator top-left.
    ctx.save();
    ctx.fillStyle = BUI.bgPanelAlpha;
    this._roundRect(ctx, 22, 16, 258, 28, 5);
    ctx.fill();
    ctx.strokeStyle = BUI.edge;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = alarmPulse > 0.45 ? BUI.danger : "#6b1f1f";
    ctx.beginPath();
    ctx.arc(38, 30, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = BUI.text;
    ctx.font = `600 12px ${FONT_MONO}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("REC · CAM-04 · SEKTOR ZERO", 51, 30.5);
    ctx.restore();
  }

  _drawMist(ctx, s) {
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const fx = ((s.fogOffset * (0.4 + i * 0.22) + i * 440) % (LOGICAL_W + 500)) - 250;
      const fy = 160 + i * 115;
      const grad = ctx.createRadialGradient(fx, fy, 15, fx, fy, 260);
      grad.addColorStop(0, s.playerSanity <= 8 ? "rgba(155, 215, 58, 0.085)" : "rgba(128, 185, 165, 0.05)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(fx, fy, 290, 90, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawEnemyPortrait(ctx, s) {
    const e = ENEMIES[s.enemyId] || ENEMIES[0];
    const ex = 640;
    const ey = 212 + s.enemyBob * 0.7;
    const rx = 114;
    const ry = 128;

    // Grounded contact shadow.
    ctx.fillStyle = "rgba(0,0,0,0.62)";
    ctx.beginPath();
    ctx.ellipse(ex, 352, 118, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle accent backlight behind boss specimen bay.
    const aura = ctx.createRadialGradient(ex, ey, 60, ex, ey, 168);
    aura.addColorStop(0, `${e.accent}30`);
    aura.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(ex, ey, 168, 0, Math.PI * 2);
    ctx.fill();

    // Arched portrait frame outer bevel.
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ex - rx, ey + ry - 18);
    ctx.lineTo(ex - rx, ey + 10);
    ctx.ellipse(ex, ey + 10, rx, ry - 10, 0, Math.PI, 0);
    ctx.lineTo(ex + rx, ey + ry - 18);
    ctx.closePath();

    // Outer gunmetal-brass bezel fill.
    const bezel = ctx.createLinearGradient(ex - rx, ey - ry, ex + rx, ey + ry);
    bezel.addColorStop(0, "#4b574f");
    bezel.addColorStop(0.5, "#1f2622");
    bezel.addColorStop(1, BUI.accent);
    ctx.fillStyle = bezel;
    ctx.shadowColor = "rgba(0,0,0,0.8)";
    ctx.shadowBlur = 22;
    ctx.fill();
    ctx.shadowBlur = 0;

    // Clipped painted portrait image inside arched window.
    ctx.save();
    const pad = 8;
    ctx.beginPath();
    ctx.moveTo(ex - (rx - pad), ey + (ry - pad) - 18);
    ctx.lineTo(ex - (rx - pad), ey + 10);
    ctx.ellipse(ex, ey + 10, rx - pad, ry - pad - 10, 0, Math.PI, 0);
    ctx.lineTo(ex + (rx - pad), ey + (ry - pad) - 18);
    ctx.closePath();
    ctx.clip();

    const im = this.assets.enemies.get(s.enemyId);
    if (im) {
      ctx.drawImage(im, ex - (rx - pad), ey - (ry - pad) + 4, (rx - pad) * 2, (ry - pad) * 2);
    } else {
      ctx.fillStyle = BUI.bgElevated;
      ctx.fillRect(ex - rx, ey - ry, rx * 2, ry * 2);
    }
    if (s.enemyHp < s.enemyMaxHp * 0.35) {
      ctx.fillStyle = "rgba(168, 40, 37, 0.16)";
      ctx.fillRect(ex - rx, ey - ry, rx * 2, ry * 2);
    }
    ctx.restore();

    // Inner rim stroke.
    ctx.strokeStyle = e.accent;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(ex - rx, ey + ry - 18);
    ctx.lineTo(ex - rx, ey + 10);
    ctx.ellipse(ex, ey + 10, rx, ry - 10, 0, Math.PI, 0);
    ctx.lineTo(ex + rx, ey + ry - 18);
    ctx.closePath();
    ctx.stroke();

    // Top sector/code tag overlapping crown of arch.
    ctx.fillStyle = BUI.bgPanelAlpha;
    this._roundRect(ctx, ex - 124, 38, 248, 26, 5);
    ctx.fill();
    ctx.strokeStyle = BUI.accent;
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.fillStyle = e.accent;
    ctx.font = `700 12px ${FONT_MONO}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${e.code} · SEKTOR ${s.encounter + 1}/4 · T${Math.max(1, s.turn)}`, ex, 51.5);

    // Tactical chamfered nameplate ribbon across bottom of portrait.
    const rw = 304;
    const rxBox = ex - rw / 2;
    const ryBox = 309;
    ctx.fillStyle = BUI.bgPanelAlpha;
    this._roundRect(ctx, rxBox, ryBox, rw, 32, 6);
    ctx.fill();
    ctx.strokeStyle = BUI.accent;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = BUI.text;
    ctx.font = `700 15px ${FONT_DISPLAY}`;
    ctx.fillText(e.name.toUpperCase(), ex, ryBox + 16.5);

    // Chamfered crimson HP bar right below nameplate.
    const bw = 258;
    const bx = ex - bw / 2;
    const by = 348;
    ctx.fillStyle = BUI.bgVoid;
    this._roundRect(ctx, bx, by, bw, 24, 5);
    ctx.fill();
    ctx.strokeStyle = BUI.edge;
    ctx.lineWidth = 1.25;
    ctx.stroke();
    const ratio = s.enemyMaxHp > 0 ? s.enemyHp / s.enemyMaxHp : 0;
    if (ratio > 0) {
      ctx.fillStyle = BUI.primaryBg;
      this._roundRect(ctx, bx + 2, by + 2, Math.max(0, (bw - 4) * ratio), 20, 4);
      ctx.fill();
    }
    ctx.fillStyle = BUI.primaryFg;
    ctx.font = `700 12px ${FONT_MONO}`;
    ctx.fillText(`HP ${s.enemyHp} / ${s.enemyMaxHp}`, ex, by + 12.5);

    this._drawStatusRow(ctx, ex, by + 32, s.enemyWard, s.enemyBleed, s.enemyFear, s.enemyLucidity, true);
    ctx.restore();

    // Enemy intent telegraph panel (BloodUI chamfered callout).
    if (s.phase !== PHASE.TITLE && s.enemyHp > 0) {
      const ix = 816;
      const iy = 180;
      ctx.save();
      ctx.fillStyle = BUI.bgPanelAlpha;
      this._roundRect(ctx, ix, iy, 246, 88, 8);
      ctx.fill();
      ctx.strokeStyle = e.accent;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = e.accent;
      ctx.font = `700 12px ${FONT_MONO}`;
      ctx.textAlign = "left";
      ctx.fillText("ZAMIAR OBIEKTU", ix + 16, iy + 22);
      ctx.fillStyle = BUI.text;
      ctx.font = `700 16px ${FONT_DISPLAY}`;
      const parts = [];
      if (s.intentDmg > 0) parts.push(`Atak ${s.intentDmg}`);
      if (s.intentSanity > 0) parts.push(`−${s.intentSanity} Odp.`);
      if (s.intentWard > 0) parts.push(`Osłona +${s.intentWard}`);
      ctx.fillText(parts.join(" · ") || "Mutacja", ix + 16, iy + 47);
      ctx.fillStyle = BUI.textSecondary;
      ctx.font = `500 12px ${FONT_MONO}`;
      let note = "";
      if (s.intentKind === 4) note = `+${s.intentStatus} Krwawienia`;
      else if (s.intentKind === 5) note = `+${s.intentStatus} Strachu`;
      else if (s.intentKind === 6) note = "Zakaża talię wirusem!";
      else if (s.intentKind === 2) note = "Rozpyla patogen!";
      else if (s.intentKind === 1) note = "Miażdżące uderzenie";
      ctx.fillText(note, ix + 16, iy + 69);
      ctx.restore();
    }
  }

  _drawStatusRow(ctx, cx, cy, ward, bleed, fear, lucidity, center = true) {
    const items = [];
    if (ward > 0) items.push({ txt: `Osłona ${ward}`, bg: "#1a3038", border: "#68b0cf" });
    if (bleed > 0) items.push({ txt: `Krwawienie ${bleed}`, bg: "#3b1719", border: BUI.danger });
    if (fear > 0) items.push({ txt: `Strach ${fear}`, bg: "#362a10", border: BUI.accent });
    if (lucidity > 0) items.push({ txt: `Skupienie ${lucidity}`, bg: "#142b1f", border: BUI.ok });
    if (!items.length) return;
    ctx.save();
    ctx.font = `700 12px ${FONT_MONO}`;
    const gap = 8;
    const widths = items.map((it) => ctx.measureText(it.txt).width + 18);
    const totalW = widths.reduce((a, b) => a + b, 0) + gap * (items.length - 1);
    let x = center ? cx - totalW / 2 : cx;
    items.forEach((it, idx) => {
      const w = widths[idx];
      ctx.fillStyle = it.bg;
      this._roundRect(ctx, x, cy, w, 24, 4);
      ctx.fill();
      ctx.strokeStyle = it.border;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = BUI.text;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(it.txt, x + w / 2, cy + 12.5);
      x += w + gap;
    });
    ctx.restore();
  }

  _drawPiles(ctx, s) {
    this._drawMiniPile(ctx, 42, 520, "TALIA", s.deckLen, BUI.bgPanelAlpha, "#68b0cf");
    this._drawMiniPile(ctx, 1142, 412, "ZUŻYTE", s.discardLen, BUI.bgPanelAlpha, BUI.accent);
    if (s.exiledLen > 0) {
      this._drawMiniPile(ctx, 1142, 514, "SPALONE", s.exiledLen, BUI.bgPanelAlpha, BUI.bio);
    }
  }

  _drawMiniPile(ctx, x, y, label, count, color, border) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.shadowBlur = 12;
    this._roundRect(ctx, x, y, 96, 74, 7);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = BUI.text;
    ctx.font = `700 26px ${FONT_MONO}`;
    ctx.textAlign = "center";
    ctx.fillText(String(count), x + 48, y + 36);
    ctx.fillStyle = BUI.muted;
    ctx.font = `600 12px ${FONT_DISPLAY}`;
    ctx.fillText(label, x + 48, y + 59);
    ctx.restore();
  }

  _drawPlayerHud(ctx, s) {
    const x = 36;
    const y = 308;
    ctx.save();
    ctx.fillStyle = BUI.bgPanelAlpha;
    ctx.shadowColor = "rgba(0,0,0,0.65)";
    ctx.shadowBlur = 16;
    this._roundRect(ctx, x, y, 250, 156, 8);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = s.playerSanity <= 8 ? BUI.danger : BUI.accent;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    this._drawBar(ctx, x + 14, y + 16, 222, 24, s.playerHp, s.playerMaxHp, BUI.primaryBg, BUI.primaryHover, `HP  ${s.playerHp}/${s.playerMaxHp}`);
    this._drawBar(ctx, x + 14, y + 48, 222, 24, s.playerSanity, s.playerMaxSanity, "#1e7d4f", "#155c37", `ODPORNOŚĆ  ${s.playerSanity}/${s.playerMaxSanity}`);

    // Tilted tactical action shells.
    ctx.fillStyle = BUI.muted;
    ctx.font = `600 12px ${FONT_DISPLAY}`;
    ctx.textAlign = "left";
    ctx.fillText(`AKCJE  ${s.energy}/${s.maxEnergy}`, x + 14, y + 92);
    for (let i = 0; i < Math.max(s.maxEnergy, s.energy); i++) {
      const mx = x + 16 + i * 31;
      const my = y + 105;
      const lit = i < s.energy;
      ctx.fillStyle = lit ? BUI.primaryBg : BUI.bgElevated;
      ctx.fillRect(mx, my, 18, 24);
      ctx.fillStyle = lit ? BUI.accent : "#38423c";
      ctx.fillRect(mx, my + 24, 18, 10);
      ctx.strokeStyle = lit ? BUI.text : BUI.edge;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(mx, my, 18, 34);
    }

    ctx.restore();
    this._drawStatusRow(ctx, x + 2, y + 164, s.playerWard, s.playerBleed, s.playerFear, s.playerLucidity, false);
  }

  _drawBar(ctx, x, y, w, h, val, max, c0, c1, label) {
    ctx.fillStyle = BUI.bgVoid;
    this._roundRect(ctx, x, y, w, h, 4);
    ctx.fill();
    ctx.strokeStyle = BUI.edge;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    const ratio = max > 0 ? Math.max(0, Math.min(1, val / max)) : 0;
    if (ratio > 0) {
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, c0);
      g.addColorStop(1, c1);
      ctx.fillStyle = g;
      this._roundRect(ctx, x + 2, y + 2, Math.max(0, (w - 4) * ratio), h - 4, 3);
      ctx.fill();
    }
    ctx.fillStyle = BUI.primaryFg;
    ctx.font = `700 12px ${FONT_MONO}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x + w / 2, y + h / 2 + 0.5);
  }

  _drawHand(ctx, s) {
    this.cardRects = [];
    const n = s.hand.length;
    if (n === 0 || s.phase === PHASE.TITLE) return;
    const cw = 148;
    const ch = 222;
    const gap = Math.min(16, Math.max(-28, (940 - n * cw) / Math.max(1, n - 1)));
    const totalW = n * cw + (n - 1) * gap;
    const startX = (LOGICAL_W - totalW) / 2;
    const baseY = 480;

    // Draw non-hovered first, then hovered card on top so hover pop feels crisp.
    const order = [];
    for (let i = 0; i < n; i++) {
      if (i !== this.hoveredCard) order.push(i);
    }
    if (this.hoveredCard >= 0 && this.hoveredCard < n) order.push(this.hoveredCard);

    const rects = new Array(n);
    for (const i of order) {
      const inst = s.hand[i];
      const def = CARDS[inst.kind] || CARDS[0];
      const isHover = i === this.hoveredCard && s.phase === PHASE.PLAYER_TURN && !this.replay.active;
      const canPlay = s.phase === PHASE.PLAYER_TURN && s.energy >= def.cost;
      const x = startX + i * (cw + gap);
      const y = baseY - (isHover ? 34 : 0);
      rects[i] = { x, y, w: cw, h: ch };

      ctx.save();
      if (isHover) {
        ctx.translate(x + cw / 2, y + ch / 2);
        ctx.scale(1.08, 1.08);
        ctx.translate(-(x + cw / 2), -(y + ch / 2));
      }
      if (!canPlay && s.phase === PHASE.PLAYER_TURN) ctx.globalAlpha = 0.72;

      // Neutral crisp elevation shadow (no colored neon glow slop).
      ctx.shadowColor = "rgba(0, 0, 0, 0.76)";
      ctx.shadowBlur = isHover ? 22 : 12;

      // Chamfered steel dossier outer card frame.
      ctx.fillStyle = BUI.bgElevated;
      this._roundRect(ctx, x, y, cw, ch, 9);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.strokeStyle = isHover ? BUI.accent : canPlay ? def.color : BUI.edge;
      ctx.lineWidth = isHover ? 2.4 : 1.4;
      ctx.stroke();

      // Inner dark brushed plate.
      ctx.fillStyle = BUI.bgPanel;
      this._roundRect(ctx, x + 5, y + 5, cw - 10, ch - 10, 6);
      ctx.fill();

      // Clipped specimen art bay.
      const px = x + cw / 2;
      const py = y + 66;
      ctx.save();
      this._roundRect(ctx, x + 9, y + 10, cw - 18, 98, 5);
      ctx.clip();
      const im = this.assets.cards.get(inst.kind);
      if (im) {
        ctx.drawImage(im, x + 9, y + 8, cw - 18, 102);
      } else {
        this._drawFallbackCardArt(ctx, def.art, px, py - 7, def.color);
      }
      ctx.restore();

      ctx.strokeStyle = canPlay ? BUI.accent : BUI.edge;
      ctx.lineWidth = 1.25;
      this._roundRect(ctx, x + 9, y + 10, cw - 18, 98, 5);
      ctx.stroke();

      // Docked nameplate strip.
      const ribY = y + 111;
      ctx.fillStyle = BUI.bgElevated;
      this._roundRect(ctx, x + 6, ribY, cw - 12, 26, 4);
      ctx.fill();
      ctx.strokeStyle = def.color;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = BUI.text;
      ctx.font = `700 12px ${FONT_DISPLAY}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(def.name, px, ribY + 13.5, cw - 20);

      // Recessed effect description bay.
      ctx.fillStyle = BUI.bgVoid;
      this._roundRect(ctx, x + 9, y + 141, cw - 18, 66, 4);
      ctx.fill();
      ctx.strokeStyle = BUI.edge;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = def.color;
      ctx.font = `600 10.5px ${FONT_MONO}`;
      ctx.fillText(def.tag, px, y + 154);

      ctx.fillStyle = BUI.textSecondary;
      ctx.font = `500 11.5px ${FONT_SANS}`;
      this._wrapText(ctx, def.desc, px, y + 172, cw - 24, 14);

      // Chamfered action cost marker top-left.
      ctx.fillStyle = canPlay ? BUI.primaryBg : BUI.bgElevated;
      this._roundRect(ctx, x + 4, y + 4, 28, 28, 5);
      ctx.fill();
      ctx.strokeStyle = canPlay ? BUI.accent : BUI.edge;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = BUI.primaryFg;
      ctx.font = `700 15px ${FONT_MONO}`;
      ctx.fillText(String(def.cost), x + 18, y + 18.5);

      // Keybind badge top-right.
      ctx.fillStyle = BUI.bgPanelAlpha;
      this._roundRect(ctx, x + cw - 28, y + 6, 22, 20, 3);
      ctx.fill();
      ctx.strokeStyle = BUI.edge;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = BUI.accent;
      ctx.font = `600 12px ${FONT_MONO}`;
      ctx.fillText(String(i + 1), x + cw - 17, y + 16.5);

      ctx.restore();
    }
    this.cardRects = rects;
  }

  _drawFallbackCardArt(ctx, art, cx, cy, color) {
    const bg = ctx.createRadialGradient(cx, cy - 10, 8, cx, cy, 70);
    bg.addColorStop(0, `${color}38`);
    bg.addColorStop(0.65, BUI.bgElevated);
    bg.addColorStop(1, BUI.bgVoid);
    ctx.fillStyle = bg;
    ctx.fillRect(cx - 72, cy - 60, 144, 120);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2.6;
    if (art === "wire") {
      ctx.beginPath();
      ctx.moveTo(-42, -12); ctx.lineTo(42, -12);
      ctx.moveTo(-42, 14); ctx.lineTo(42, 14);
      ctx.stroke();
      for (let wx = -28; wx <= 28; wx += 18) {
        ctx.beginPath();
        ctx.moveTo(wx - 7, -22); ctx.lineTo(wx + 7, 24);
        ctx.moveTo(wx + 7, -22); ctx.lineTo(wx - 7, 24);
        ctx.stroke();
      }
    } else if (art === "flashbang") {
      ctx.fillStyle = "#48524b";
      this._roundRect(ctx, -13, -18, 26, 40, 4);
      ctx.fill();
      ctx.fillStyle = BUI.accent;
      ctx.fillRect(-13, -5, 26, 10);
      ctx.strokeRect(-22, -28, 14, 10);
    } else if (art === "cdc") {
      ctx.fillStyle = BUI.primaryBg;
      this._roundRect(ctx, -28, -20, 56, 42, 4);
      ctx.fill();
      ctx.fillStyle = BUI.accent;
      ctx.fillRect(-28, -26, 22, 8);
      ctx.fillStyle = BUI.text;
      ctx.fillRect(-16, -6, 32, 5);
      ctx.fillRect(-16, 6, 22, 5);
    } else if (art === "virus") {
      ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fill();
      for (let a = 0; a < 8; a++) {
        const ang = (a / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * 14, Math.sin(ang) * 14);
        ctx.lineTo(Math.cos(ang) * 32, Math.sin(ang) * 32);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * 33, Math.sin(ang) * 33, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.beginPath(); ctx.arc(0, -10, 14, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(-13, 12, 14, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(13, 12, 14, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  _drawPlayedCardAnim(ctx, s) {
    if (s.cardPlayAnim <= 0.02) return;
    const def = CARDS[s.cardPlayKind] || CARDS[0];
    const t = s.cardPlayAnim;
    ctx.save();
    ctx.globalAlpha = t * 0.94;
    ctx.translate(640, 355 + t * 90);
    ctx.scale(0.95 + (1 - t) * 0.25, 0.95 + (1 - t) * 0.25);
    ctx.fillStyle = BUI.bgElevated;
    this._roundRect(ctx, -64, -84, 128, 168, 8);
    ctx.fill();
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    const im = this.assets.cards.get(s.cardPlayKind);
    if (im) {
      ctx.save();
      this._roundRect(ctx, -54, -72, 108, 108, 5);
      ctx.clip();
      ctx.drawImage(im, -54, -72, 108, 108);
      ctx.restore();
    }
    ctx.fillStyle = BUI.text;
    ctx.font = `700 12px ${FONT_DISPLAY}`;
    ctx.textAlign = "center";
    ctx.fillText(def.name, 0, 56, 114);
    ctx.restore();
  }

  _drawParticles(ctx, s) {
    ctx.save();
    for (const p of s.particles) {
      let col = `rgba(180, 224, 150, ${p.alpha})`;
      if (p.kind === 1) col = `rgba(226, 160, 63, ${p.alpha})`;
      else if (p.kind === 2) col = `rgba(148, 220, 118, ${p.alpha * 0.42})`;
      else if (p.kind === 3) col = `rgba(232, 100, 90, ${p.alpha})`;
      else if (p.kind === 4) col = `rgba(255, 138, 36, ${p.alpha})`;
      else if (p.kind === 5) col = `rgba(116, 192, 224, ${p.alpha})`;
      else if (p.kind === 6) col = `rgba(148, 232, 56, ${p.alpha})`;
      else if (p.kind === 7) col = `rgba(75, 196, 138, ${p.alpha})`;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawFlashAndVignette(ctx, s) {
    if (s.flashAlpha > 0.01) {
      let color = "220, 32, 32";
      if (s.flashKind === 2) color = "132, 218, 52";
      else if (s.flashKind === 3) color = "108, 178, 210";
      else if (s.flashKind === 4) color = "75, 196, 138";
      ctx.fillStyle = `rgba(${color}, ${s.flashAlpha * 0.34})`;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    }

    const lowImm = s.playerSanity <= 8;
    const pulse = lowImm ? 0.08 * Math.sin(s.time * 6.5) : 0;
    const vig = ctx.createRadialGradient(640, 340, lowImm ? 240 : 340, 640, 360, 780);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, lowImm ? `rgba(54, 8, 8, ${0.84 + pulse})` : "rgba(0,0,0,0.68)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
  }

  _drawBanner(ctx, s) {
    if (s.bannerTimer <= 0.04 || !BANNERS[s.bannerKind]) return;
    const alpha = Math.min(1, s.bannerTimer * 1.4);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = BUI.bgPanelAlpha;
    ctx.fillRect(0, 248, LOGICAL_W, 56);
    ctx.strokeStyle = BUI.accent;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(220, 248); ctx.lineTo(1060, 248);
    ctx.moveTo(220, 304); ctx.lineTo(1060, 304);
    ctx.stroke();
    ctx.fillStyle = BUI.text;
    ctx.font = `700 22px ${FONT_DISPLAY}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(BANNERS[s.bannerKind], LOGICAL_W / 2, 276);
    ctx.restore();
  }

  _roundRect(ctx, x, y, w, h, r) {
    traceChamferRect(ctx, x, y, w, h, Math.min(10, Math.max(3, r)));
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
