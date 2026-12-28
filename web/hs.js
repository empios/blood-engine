import { HorrorAudio } from "./audio.js";

const LOGICAL_W = 1280;
const LOGICAL_H = 720;
const SNAP_MAGIC = 0x48535a30;
const SCRATCH_WORDS = 1024;
const EVENT_WORDS = 512;

const PHASE = {
  TITLE: 0,
  PLAYER_TURN: 1,
  ENEMY_TURN: 2,
  VICTORY: 3,
  DEFEAT: 4,
};

const ACT = {
  START_MATCH: 0,
  PLAY_CARD: 1,
  ATTACK: 2,
  HERO_POWER: 3,
  END_TURN: 4,
  AI_STEP: 5,
  RESTART: 6,
};

// Mirrors games/sektor-hs/src/cards.blood
const CARDS = [
  { name: "Zwiadowca", cost: 1, type: "minion", target: "none", atk: 2, hp: 1, badge: "SZARŻA", color: "#d86b3a", img: "./assets/card_knife.webp", desc: "Szarża." },
  { name: "Wartownik", cost: 2, type: "minion", target: "none", atk: 2, hp: 4, badge: "PROWOKACJA", color: "#68b0cf", img: "./assets/card_kevlar.webp", desc: "Prowokacja." },
  { name: "Medyk Polowy", cost: 2, type: "minion", target: "none", atk: 2, hp: 3, badge: "OKRZYK", color: "#66d18a", img: "./assets/card_medkit.webp", desc: "Okrzyk: +3 HP boh." },
  { name: "Inżynier Ognia", cost: 3, type: "minion", target: "none", atk: 3, hp: 2, badge: "OKRZYK", color: "#f29435", img: "./assets/card_molotov.webp", desc: "Okrzyk: 2 obr. wrogowi." },
  { name: "Łowca Zombi", cost: 3, type: "minion", target: "none", atk: 4, hp: 3, badge: "AGONIA", color: "#d14343", img: "./assets/card_machete.webp", desc: "Agonia: dobierz 1." },
  { name: "Szturmowiec", cost: 4, type: "minion", target: "none", atk: 4, hp: 3, badge: "SZARŻA", color: "#e8593a", img: "./assets/card_shotgun.webp", desc: "Szarża." },
  { name: "Rzeźnik", cost: 5, type: "minion", target: "none", atk: 4, hp: 6, badge: "PROWOKACJA", color: "#d99d3b", img: "./assets/enemy_butcher.webp", desc: "Prowokacja. +2 Panc." },
  { name: "Zarażony", cost: 1, type: "minion", target: "none", atk: 1, hp: 2, badge: "AGONIA", color: "#9ee03a", img: "./assets/enemy_spore.webp", desc: "Agonia: 1 obr. wrog." },
  { name: "Nóż Taktyczny", cost: 1, type: "spell", target: "enemy", color: "#d84848", img: "./assets/card_knife.webp", desc: "Zadaj 3 obr. w cel." },
  { name: "Płyta Balist.", cost: 2, type: "spell", target: "none", color: "#68b0cf", img: "./assets/card_kevlar.webp", desc: "+4 Panc. · Dobierz 1." },
  { name: "Mołotow", cost: 3, type: "spell", target: "none", color: "#f29435", img: "./assets/card_molotov.webp", desc: "2 obr. wszystkim wrog." },
  { name: "Surowica", cost: 2, type: "spell", target: "none", color: "#5ce0a0", img: "./assets/card_serum.webp", desc: "+5 HP boh. · Dob. 1." },
  { name: "Adrenalina", cost: 1, type: "spell", target: "friendly", color: "#b7e63e", img: "./assets/card_dirty_syringe.webp", desc: "Daj +2/+2 stronnikowi." },
  { name: "Strzelba 12G", cost: 4, type: "spell", target: "enemy", color: "#e8523a", img: "./assets/card_shotgun.webp", desc: "Zadaj 6 obr. w cel." },
];

const BANNERS = {
  1: "TWOJA TURA",
  2: "TURA PACJENTA ZERO",
  4: "ZWYCIĘSTWO! SEKTOR CZYSTY",
  5: "PORAŻKA — BUNKIER UPADŁ",
};

const floatBuf = new ArrayBuffer(4);
const floatU32 = new Uint32Array(floatBuf);
const floatF32 = new Float32Array(floatBuf);
const bitsToF32 = (u) => { floatU32[0] = u >>> 0; return floatF32[0]; };
const hex64 = (lo, hi) => `0x${(hi >>> 0).toString(16).padStart(8, "0")}${(lo >>> 0).toString(16).padStart(8, "0")}`;
const randomSeed = () => {
  const a = new Uint32Array(2);
  crypto.getRandomValues(a);
  return { lo: a[0] >>> 0, hi: (a[1] & 0x7fffffff) >>> 0 };
};

function loadImage(src) {
  return new Promise((resolve) => {
    const im = new Image();
    im.decoding = "async";
    im.onload = () => resolve(im);
    im.onerror = () => resolve(null);
    im.src = src;
  });
}

class SektorHsHost {
  constructor() {
    this.canvas = document.getElementById("game-canvas");
    this.ctx = this.canvas.getContext("2d");
    this.audio = new HorrorAudio();

    this.assets = { board: null, enemyHero: null, playerHero: null, cards: new Map() };
    this.wasm = null;
    this.handle = 0n;
    this.snapPtr = 0;
    this.eventPtr = 0;
    this.snap = null;

    this.handRects = [];
    this.pBoardRects = [];
    this.eBoardRects = [];
    this.enemyHeroRect = { cx: 640, cy: 62, rx: 52, ry: 46 };
    this.playerHeroRect = { cx: 640, cy: 436, rx: 48, ry: 40 };
    this.heroPowerRect = { cx: 742, cy: 438, r: 30 };

    this.pointer = { x: 640, y: 360 };
    this.hoveredCard = -1;
    this.hoveredMinion = null; // { side, idx }
    this.selection = null; // { kind: "attack", idx } | { kind: "spell", handIdx, target }
    this.aiTimer = 0;
    this.replay = { active: false, index: 0, total: 0, timer: 0 };
    this.lastAnimSeq = 0;
    this.floats = [];
    this.toast = "";
    this.toastTimer = 0;
    this.lastPhase = -1;
    this.lastFrameMs = 0;

    this.el = {
      seed: document.getElementById("seed-display"),
      btnReplay: document.getElementById("btn-replay"),
      btnNew: document.getElementById("btn-new"),
      btnMute: document.getElementById("btn-mute"),
      btnStart: document.getElementById("btn-start"),
      btnEndTurn: document.getElementById("btn-end-turn"),
      btnEndReplay: document.getElementById("btn-end-replay"),
      btnEndRestart: document.getElementById("btn-end-restart"),
      titlePanel: document.getElementById("title-panel"),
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

  async _preload() {
    const uniqueImgs = [...new Set(CARDS.map((c) => c.img))];
    const tasks = [
      loadImage("./assets/bg_bunker.webp").then((im) => { this.assets.board = im; }),
      loadImage("./assets/enemy_patient_zero.webp").then((im) => { this.assets.enemyHero = im; }),
      loadImage("./assets/card_kevlar.webp").then((im) => { this.assets.playerHero = im; }),
    ];
    uniqueImgs.forEach((src) => {
      tasks.push(loadImage(src).then((im) => { if (im) this.assets.cards.set(src, im); }));
    });
    await Promise.all(tasks);
  }

  async init() {
    this._bindEvents();
    this._resize();
    window.addEventListener("resize", () => this._resize());

    const [resp, info] = await Promise.all([
      fetch("./sektor_hs.wasm"),
      fetch("./hs-build-info.json").then((r) => (r.ok ? r.json() : null)).catch(() => null),
      this._preload(),
    ]);
    const bytes = await resp.arrayBuffer();
    const { instance } = await WebAssembly.instantiate(bytes, {});
    this.wasm = instance.exports;
    if (typeof this.wasm.__wasm_call_ctors === "function") this.wasm.__wasm_call_ctors();

    this.snapPtr = this.wasm.blood_alloc(SCRATCH_WORDS * 4, 16) >>> 0;
    this.eventPtr = this.wasm.blood_alloc(EVENT_WORDS * 4, 16) >>> 0;
    const seed = randomSeed();
    this.handle = this.wasm.hs_init(seed.lo, seed.hi);

    if (info) {
      this.el.infoBlood.textContent = info.bloodVersion.split(" (")[0];
      this.el.infoWasm.textContent = `WASM: ${(info.rawBytes / 1024).toFixed(1)} KiB (${(info.gzipBytes / 1024).toFixed(1)} KiB gz)`;
    } else {
      this.el.infoWasm.textContent = `WASM: ${(bytes.byteLength / 1024).toFixed(1)} KiB`;
    }

    this._refreshSnapshot();
    this._syncUI();
    this.lastFrameMs = performance.now();
    requestAnimationFrame((t) => this._loop(t));
  }

  _resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width * dpr));
    const h = Math.max(180, Math.round(rect.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  _toLogical(ev) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((ev.clientX - rect.left) / rect.width) * LOGICAL_W,
      y: ((ev.clientY - rect.top) / rect.height) * LOGICAL_H,
    };
  }

  _inEllipse(pt, e) {
    const dx = (pt.x - e.cx) / e.rx;
    const dy = (pt.y - e.cy) / e.ry;
    return dx * dx + dy * dy <= 1.15;
  }

  _bindEvents() {
    const unlock = () => this.audio.unlock();
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });

    this.el.btnStart.addEventListener("click", () => { this.audio.unlock(); this.dispatch(ACT.START_MATCH, 0, 0); });
    this.el.btnEndTurn.addEventListener("click", () => {
      this.audio.unlock();
      if (this.snap?.phase === PHASE.PLAYER_TURN && !this.replay.active) {
        this.selection = null;
        this.dispatch(ACT.END_TURN, 0, 0);
      }
    });
    this.el.btnNew.addEventListener("click", () => { this.audio.unlock(); this.restart(); });
    this.el.btnEndRestart.addEventListener("click", () => { this.audio.unlock(); this.restart(); });
    this.el.btnReplay.addEventListener("click", () => { this.audio.unlock(); this.startReplay(); });
    this.el.btnEndReplay.addEventListener("click", () => { this.audio.unlock(); this.startReplay(); });
    this.el.btnMute.addEventListener("click", () => {
      this.audio.unlock();
      const next = !this.audio.muted;
      this.audio.setMuted(next);
      this.el.btnMute.setAttribute("aria-pressed", String(next));
      this.el.btnMute.textContent = next ? "♪ Audio: Wył." : "♪ Audio: Wł.";
    });

    this.canvas.addEventListener("pointermove", (ev) => {
      const pt = this._toLogical(ev);
      this.pointer = pt;
      this.hoveredCard = -1;
      for (let i = this.handRects.length - 1; i >= 0; i--) {
        const r = this.handRects[i];
        if (r && pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h) {
          this.hoveredCard = i;
          break;
        }
      }
      this.hoveredMinion = null;
      for (let i = 0; i < this.pBoardRects.length; i++) {
        if (this._inEllipse(pt, this.pBoardRects[i])) { this.hoveredMinion = { side: "p", idx: i }; break; }
      }
      if (!this.hoveredMinion) {
        for (let i = 0; i < this.eBoardRects.length; i++) {
          if (this._inEllipse(pt, this.eBoardRects[i])) { this.hoveredMinion = { side: "e", idx: i }; break; }
        }
      }
      this.canvas.style.cursor = (this.hoveredCard >= 0 || this.hoveredMinion || this.selection) ? "pointer" : "default";
    });

    this.canvas.addEventListener("pointerdown", (ev) => {
      this.audio.unlock();
      if (!this.snap || this.replay.active || this.snap.phase !== PHASE.PLAYER_TURN) return;
      if (ev.button === 2) { this.selection = null; return; }
      const pt = this._toLogical(ev);
      this.pointer = pt;

      // 1. If targeting with an active selection (minion attack or targeted spell).
      if (this.selection) {
        if (this.selection.kind === "attack") {
          for (let i = 0; i < this.eBoardRects.length; i++) {
            if (this._inEllipse(pt, this.eBoardRects[i])) {
              this.dispatch(ACT.ATTACK, this.selection.idx, i);
              this.selection = null;
              return;
            }
          }
          if (this._inEllipse(pt, this.enemyHeroRect)) {
            this.dispatch(ACT.ATTACK, this.selection.idx, 255);
            this.selection = null;
            return;
          }
          this.selection = null;
          return;
        }
        if (this.selection.kind === "spell") {
          if (this.selection.target === "enemy") {
            for (let i = 0; i < this.eBoardRects.length; i++) {
              if (this._inEllipse(pt, this.eBoardRects[i])) {
                this.dispatch(ACT.PLAY_CARD, this.selection.handIdx, i);
                this.selection = null;
                return;
              }
            }
            if (this._inEllipse(pt, this.enemyHeroRect)) {
              this.dispatch(ACT.PLAY_CARD, this.selection.handIdx, 255);
              this.selection = null;
              return;
            }
          } else if (this.selection.target === "friendly") {
            for (let i = 0; i < this.pBoardRects.length; i++) {
              if (this._inEllipse(pt, this.pBoardRects[i])) {
                this.dispatch(ACT.PLAY_CARD, this.selection.handIdx, i);
                this.selection = null;
                return;
              }
            }
          }
          this.selection = null;
          return;
        }
      }

      // 2. Hand cards.
      for (let i = this.handRects.length - 1; i >= 0; i--) {
        const r = this.handRects[i];
        if (r && pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h) {
          this._playOrTargetHand(i);
          return;
        }
      }

      // 3. Player Hero Power button.
      const hdx = pt.x - this.heroPowerRect.cx;
      const hdy = pt.y - this.heroPowerRect.cy;
      if (hdx * hdx + hdy * hdy <= this.heroPowerRect.r * this.heroPowerRect.r) {
        this.dispatch(ACT.HERO_POWER, 0, 0);
        return;
      }

      // 4. Select ready friendly minion to attack!
      for (let i = 0; i < this.pBoardRects.length; i++) {
        if (this._inEllipse(pt, this.pBoardRects[i])) {
          const m = this.snap.pBoard[i];
          if (m && (m.flags & 4) !== 0) {
            this.selection = { kind: "attack", idx: i };
            this._showToast("Wybierz cel ataku (wróg lub Prowokacja)");
          } else {
            this._showToast("Stronnik śpi lub już atakował w tej turze");
          }
          return;
        }
      }
    });

    this.canvas.addEventListener("contextmenu", (ev) => { ev.preventDefault(); this.selection = null; });

    window.addEventListener("keydown", (ev) => {
      if (ev.repeat) return;
      const k = ev.key.toLowerCase();
      if (k === "escape") { this.selection = null; return; }
      if (k === "m") { this.el.btnMute.click(); return; }
      if (k === "r") { this.restart(); return; }
      if (!this.snap || this.replay.active) return;
      if (this.snap.phase === PHASE.TITLE && (k === "enter" || k === " ")) {
        ev.preventDefault();
        this.dispatch(ACT.START_MATCH, 0, 0);
        return;
      }
      if (this.snap.phase === PHASE.PLAYER_TURN) {
        if (k === "e" || k === " ") {
          ev.preventDefault();
          this.selection = null;
          this.dispatch(ACT.END_TURN, 0, 0);
        } else if (k === "h") {
          this.dispatch(ACT.HERO_POWER, 0, 0);
        } else if (k >= "1" && k <= "8") {
          const idx = Number(k) - 1;
          if (idx < this.snap.pHand.length) this._playOrTargetHand(idx);
        }
      } else if ((this.snap.phase === PHASE.VICTORY || this.snap.phase === PHASE.DEFEAT) && k === "enter") {
        this.restart();
      }
    });
  }

  _playOrTargetHand(idx) {
    const inst = this.snap.pHand[idx];
    if (!inst) return;
    const def = CARDS[inst.kind] || CARDS[0];
    if (this.snap.pMana < def.cost) {
      this._showToast(`Za mało many (wymagane ${def.cost})`);
      return;
    }
    if (def.type === "minion") {
      if (this.snap.pBoard.length >= 5) {
        this._showToast("Plansza pełna (maks. 5 stronników)");
        return;
      }
      this.dispatch(ACT.PLAY_CARD, idx, 254);
    } else if (def.target === "none") {
      this.dispatch(ACT.PLAY_CARD, idx, 254);
    } else if (def.target === "enemy") {
      this.selection = { kind: "spell", handIdx: idx, target: "enemy" };
      this._showToast(`Wybierz cel dla: ${def.name}`);
    } else if (def.target === "friendly") {
      if (this.snap.pBoard.length === 0) {
        this._showToast("Brak sojuszniczego stronnika do wzmocnienia");
        return;
      }
      this.selection = { kind: "spell", handIdx: idx, target: "friendly" };
      this._showToast(`Wybierz stronnika dla: ${def.name}`);
    }
  }

  restart() {
    this.replay.active = false;
    this.selection = null;
    this.aiTimer = 0;
    const s = randomSeed();
    this.dispatch(ACT.RESTART, s.lo, s.hi);
    this._showToast("Nowy pojedynek");
  }

  startReplay() {
    const total = this.wasm.hs_replay_begin(this.handle) >>> 0;
    if (total === 0) return;
    this.replay = { active: true, index: 0, total, timer: 0.25 };
    this.selection = null;
    this.aiTimer = 0;
    this._refreshSnapshot();
    this._drainEvents();
    this._syncUI();
    this._showToast(`Replay: 0 / ${total}`);
  }

  dispatch(kind, a, b) {
    const rc = this.wasm.hs_step(this.handle, kind >>> 0, a >>> 0, b >>> 0) >>> 0;
    this._drainEvents();
    this._refreshSnapshot();
    if (rc === 0) {
      if (kind === ACT.ATTACK) this._showToast("Niedozwolony atak (Prowokacja / sen!)");
      else this._showToast("Ruch niedozwolony");
    } else if (this.snap?.phase === PHASE.ENEMY_TURN && !this.replay.active) {
      this.aiTimer = 0.48;
    }
    this._syncUI();
    return rc;
  }

  _drainEvents() {
    const need = this.wasm.hs_events_len(this.handle) >>> 0;
    if (need === 0 || need > EVENT_WORDS) { this.wasm.hs_clear_events(this.handle); return; }
    this.wasm.hs_events_ptr(this.handle, this.eventPtr, EVENT_WORDS);
    const m = new Uint32Array(this.wasm.memory.buffer, this.eventPtr, need);
    const ac = m[0] >>> 0;
    let off = 2;
    for (let i = 0; i < ac && off + 2 < need; i++) {
      this.audio.play(m[off] >>> 0, bitsToF32(m[off + 1]), bitsToF32(m[off + 2]));
      off += 3;
    }
    this.wasm.hs_clear_events(this.handle);
  }

  _refreshSnapshot() {
    const need = this.wasm.hs_snapshot_len(this.handle) >>> 0;
    if (need === 0 || need > SCRATCH_WORDS) return;
    this.wasm.hs_snapshot_ptr(this.handle, this.snapPtr, SCRATCH_WORDS);
    const u = new Uint32Array(this.wasm.memory.buffer, this.snapPtr, need);
    if ((u[0] >>> 0) !== SNAP_MAGIC) return;

    const pHandLen = u[11] >>> 0;
    const pBoardLen = u[12] >>> 0;
    const eBoardLen = u[22] >>> 0;
    let off = 44;
    const pHand = [];
    for (let i = 0; i < pHandLen; i++) { pHand.push({ uid: u[off] >>> 0, kind: u[off + 1] >>> 0 }); off += 2; }
    const pBoard = [];
    for (let i = 0; i < pBoardLen; i++) {
      pBoard.push({ uid: u[off] >>> 0, kind: u[off + 1] >>> 0, atk: u[off + 2] >>> 0, hp: u[off + 3] >>> 0, maxHp: u[off + 4] >>> 0, flags: u[off + 5] >>> 0 });
      off += 7;
    }
    const eBoard = [];
    for (let i = 0; i < eBoardLen; i++) {
      eBoard.push({ uid: u[off] >>> 0, kind: u[off + 1] >>> 0, atk: u[off + 2] >>> 0, hp: u[off + 3] >>> 0, maxHp: u[off + 4] >>> 0, flags: u[off + 5] >>> 0 });
      off += 7;
    }
    const pCount = off < need ? (u[off] >>> 0) : 0;
    off += 1;
    const particles = [];
    for (let i = 0; i < pCount && off + 4 < need; i++) {
      particles.push({ x: bitsToF32(u[off]), y: bitsToF32(u[off + 1]), size: bitsToF32(u[off + 2]), kind: u[off + 3] >>> 0, alpha: bitsToF32(u[off + 4]) });
      off += 5;
    }

    const animSeq = u[29] >>> 0;
    const anim = { kind: u[25] >>> 0, src: u[26] >>> 0, dst: u[27] >>> 0, amount: u[28] | 0, seq: animSeq };
    if (animSeq !== this.lastAnimSeq && animSeq > 0) {
      this.lastAnimSeq = animSeq;
      if (anim.amount !== 0) {
        let fx = 640;
        let fy = anim.kind === 2 || anim.kind === 4 ? 430 : 84;
        if (anim.dst < 5) {
          fx = 640 + (anim.dst - 2) * 124;
          fy = anim.kind === 2 ? 338 : 196;
        }
        this.floats.push({
          text: anim.amount > 0 ? `+${anim.amount}` : String(anim.amount),
          x: fx,
          y: fy,
          color: anim.amount > 0 ? "#76e691" : "#ff4d42",
          life: 1.0,
        });
      }
    }

    this.snap = {
      phase: u[2] >>> 0,
      turn: u[3] >>> 0,
      pHp: u[5] >>> 0,
      pArmor: u[6] >>> 0,
      pMana: u[7] >>> 0,
      pMaxMana: u[8] >>> 0,
      pHeroUsed: u[9] !== 0,
      pDeck: u[10] >>> 0,
      pGrave: u[13] >>> 0,
      pTotal: u[14] >>> 0,
      eHp: u[15] >>> 0,
      eArmor: u[16] >>> 0,
      eMana: u[17] >>> 0,
      eMaxMana: u[18] >>> 0,
      eHeroUsed: u[19] !== 0,
      eDeck: u[20] >>> 0,
      eHandLen: u[21] >>> 0,
      eGrave: u[23] >>> 0,
      eTotal: u[24] >>> 0,
      checksum: hex64(u[30], u[31]),
      seedHex: hex64(u[32], u[33]),
      time: bitsToF32(u[34]),
      shakeX: bitsToF32(u[35]),
      shakeY: bitsToF32(u[36]),
      candleFlicker: bitsToF32(u[37]),
      fogOffset: bitsToF32(u[38]),
      flashKind: u[39] >>> 0,
      flashAlpha: bitsToF32(u[40]),
      bannerKind: u[41] >>> 0,
      bannerTimer: bitsToF32(u[42]),
      enemyBob: bitsToF32(u[43]),
      pHand,
      pBoard,
      eBoard,
      particles,
    };
  }

  _showToast(msg) { this.toast = msg; this.toastTimer = 2.0; }

  _syncUI() {
    const s = this.snap;
    if (!s) return;
    this.el.seed.textContent = s.seedHex.slice(0, 12);
    const rlen = this.wasm.hs_replay_len(this.handle) >>> 0;
    this.el.btnReplay.disabled = rlen === 0 || this.replay.active;
    this.el.btnEndReplay.disabled = rlen === 0 || this.replay.active;
    const pSum = s.pDeck + s.pHand.length + s.pBoard.length + s.pGrave;
    this.el.infoCards.textContent = `Karty: ${pSum}/${s.pTotal}`;
    this.el.infoChecksum.textContent = `CRC: ${s.checksum.slice(0, 12)}`;

    this.el.titlePanel.hidden = s.phase !== PHASE.TITLE;
    this.el.endPanel.hidden = !(s.phase === PHASE.VICTORY || s.phase === PHASE.DEFEAT);
    this.el.btnEndTurn.hidden = s.phase !== PHASE.PLAYER_TURN || this.replay.active;

    if (s.phase !== this.lastPhase) {
      this.lastPhase = s.phase;
      if (s.phase === PHASE.VICTORY) {
        this.el.endEyebrow.textContent = "ZWYCIĘSTWO · ARENA OCZYSZCZONA";
        this.el.endTitle.textContent = "Pacjent Zero pokonany";
        this.el.endCopy.textContent = `Pozostałe HP: ${s.pHp}/30 (Pancerz: ${s.pArmor}) · Tura ${s.turn}.`;
      } else if (s.phase === PHASE.DEFEAT) {
        this.el.endEyebrow.textContent = "PORAŻKA · KWARANTANNA PADŁA";
        this.el.endTitle.textContent = "Bunkier stracony";
        this.el.endCopy.textContent = `HP Pacjenta Zero: ${s.eHp}/30 · Tura ${s.turn}.`;
      }
    }
  }

  _loop(nowMs) {
    const dt = Math.min(0.1, Math.max(0.0, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;

    if (this.wasm && this.handle !== 0n) {
      this.wasm.hs_tick(this.handle, Math.round(dt * 1000));
      if (this.replay.active) {
        this.replay.timer -= dt;
        if (this.replay.timer <= 0) {
          const r = this.wasm.hs_replay_step(this.handle, this.replay.index) >>> 0;
          this._drainEvents();
          this.replay.index += 1;
          this.replay.timer = 0.34;
          if (r === 2 || this.replay.index >= this.replay.total) {
            this.replay.active = false;
            this._showToast("Replay zakończony");
          }
          this._refreshSnapshot();
          this._syncUI();
        } else {
          this._refreshSnapshot();
        }
      } else {
        if (this.snap?.phase === PHASE.ENEMY_TURN) {
          this.aiTimer -= dt;
          if (this.aiTimer <= 0) {
            this.dispatch(ACT.AI_STEP, 0, 0);
            if (this.snap?.phase === PHASE.ENEMY_TURN) this.aiTimer = 0.48;
          }
        }
        this._refreshSnapshot();
      }
    }

    if (this.toastTimer > 0) this.toastTimer = Math.max(0, this.toastTimer - dt);
    this.floats = this.floats.filter((f) => { f.y -= dt * 42; f.life -= dt * 1.1; return f.life > 0; });
    this._render();
    requestAnimationFrame((t) => this._loop(t));
  }

  _render() {
    const ctx = this.ctx;
    const s = this.snap;
    if (!ctx || !s) return;
    ctx.save();
    ctx.scale(this.canvas.width / LOGICAL_W, this.canvas.height / LOGICAL_H);
    ctx.translate(s.shakeX, s.shakeY);

    // 1. Hand-painted Hearthstone bunker arena background.
    if (this.assets.board) ctx.drawImage(this.assets.board, -12, -12, LOGICAL_W + 24, LOGICAL_H + 24);
    ctx.fillStyle = "rgba(6, 10, 8, 0.38)";
    ctx.fillRect(-20, -20, LOGICAL_W + 40, LOGICAL_H + 40);

    // Subtle horizontal Hearthstone battlefield seam.
    ctx.strokeStyle = "rgba(210, 186, 108, 0.25)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(150, 256);
    ctx.lineTo(1130, 256);
    ctx.stroke();

    // 2. Heroes + Hero Powers + Enemy hand card backs + Mana crystals.
    this._drawEnemyHero(ctx, s);
    this._drawPlayerHeroAndMana(ctx, s);

    // 3. Minion Lanes (Enemy upper, Player lower).
    this.eBoardRects = this._drawBoardRow(ctx, s.eBoard, 184, "e", s);
    this.pBoardRects = this._drawBoardRow(ctx, s.pBoard, 318, "p", s);

    // 4. Particles from Blood SoA pool.
    this._drawParticles(ctx, s);

    // 5. Player Hand (fanned Hearthstone cards).
    this._drawHand(ctx, s);

    // 6. Targeting arrow for Attacks and Spells!
    this._drawTargetingArrow(ctx, s);

    // 7. Floating damage/heal numbers.
    for (const f of this.floats) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, f.life * 1.4);
      ctx.font = "900 32px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.strokeStyle = "#000";
      ctx.lineWidth = 5;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }

    // 8. Flashes, vignette, banners, toast.
    if (s.flashAlpha > 0.01) {
      ctx.fillStyle = `rgba(${s.flashKind === 4 ? "90,220,150" : "220,40,36"}, ${s.flashAlpha * 0.28})`;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    }
    this._drawBanner(ctx, s);
    if (this.toastTimer > 0 && this.toast) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, this.toastTimer);
      ctx.font = "700 12px ui-monospace, monospace";
      const tw = Math.max(190, Math.min(360, ctx.measureText(this.toast).width + 28));
      ctx.fillStyle = "rgba(10, 15, 12, 0.94)";
      ctx.beginPath(); ctx.roundRect(LOGICAL_W - tw - 24, 18, tw, 30, 6); ctx.fill();
      ctx.strokeStyle = "#e3c93b"; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = "#f4f7f2"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(this.toast, LOGICAL_W - tw / 2 - 24, 33);
      ctx.restore();
    }

    ctx.restore();
  }

  _drawEnemyHero(ctx, s) {
    const h = this.enemyHeroRect;
    const isTarget = this.selection && ((this.selection.kind === "attack" && !s.eBoard.some((m) => (m.flags & 1) !== 0)) || (this.selection.kind === "spell" && this.selection.target === "enemy"));
    this._drawHeroMedallion(ctx, h, this.assets.enemyHero, "PACJENT ZERO", s.eHp, s.eArmor, "#a3e635", isTarget);

    // Enemy card backs on left.
    for (let i = 0; i < Math.min(s.eHandLen, 6); i++) {
      const cx = 365 + i * 26;
      ctx.fillStyle = "#2b211a";
      ctx.beginPath(); ctx.roundRect(cx, 16, 44, 62, 5); ctx.fill();
      ctx.strokeStyle = "#8a7038"; ctx.lineWidth = 1.5; ctx.stroke();
    }
    // Enemy Hero Power + Deck count + Mana.
    ctx.fillStyle = "rgba(12,16,14,0.88)";
    ctx.beginPath(); ctx.roundRect(722, 34, 150, 56, 8); ctx.fill();
    ctx.strokeStyle = "#9ee03a"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = "#d9e8cb"; ctx.font = "800 10.5px ui-monospace, monospace"; ctx.textAlign = "left";
    ctx.fillText(`WYŁOM (2) · ${s.eHeroUsed ? "Użyto" : "Gotowe"}`, 734, 54);
    ctx.fillStyle = "#98c4e8";
    ctx.fillText(`MANA ${s.eMana}/${s.eMaxMana} · Talia ${s.eDeck}`, 734, 74);
  }

  _drawPlayerHeroAndMana(ctx, s) {
    const h = this.playerHeroRect;
    this._drawHeroMedallion(ctx, h, this.assets.playerHero, "DOWÓDCA", s.pHp, s.pArmor, "#68b0cf", false);

    // Clickable Hearthstone Hero Power medallion right next to Player Hero!
    const hp = this.heroPowerRect;
    const ready = s.phase === PHASE.PLAYER_TURN && !s.pHeroUsed && s.pMana >= 2;
    ctx.save();
    if (ready) { ctx.shadowColor = "#76e691"; ctx.shadowBlur = 16; }
    ctx.fillStyle = ready ? "#1f3d32" : "#222724";
    ctx.beginPath(); ctx.arc(hp.cx, hp.cy, hp.r, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = ready ? "#e3c93b" : "#4b524a"; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = ready ? "#f7f3e8" : "#808880";
    ctx.font = "900 10px ui-monospace, monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("MOC [H]", hp.cx, hp.cy - 10);
    ctx.fillStyle = ready ? "#76e691" : "#6b706b";
    ctx.font = "800 10px system-ui, sans-serif";
    ctx.fillText("+2P +1HP", hp.cx, hp.cy + 6);
    // Cost gem.
    ctx.fillStyle = ready ? "#c93824" : "#3a3d3b";
    ctx.beginPath(); ctx.arc(hp.cx, hp.cy - hp.r + 2, 11, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#ffe680"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.font = "900 12px ui-monospace, monospace";
    ctx.fillText("2", hp.cx, hp.cy - hp.r + 3);
    ctx.restore();

    // Growing Hearthstone Mana Crystal Bar (1..10) on the left!
    const mx = 112;
    const my = 442;
    ctx.save();
    ctx.fillStyle = "rgba(10, 14, 16, 0.9)";
    ctx.beginPath(); ctx.roundRect(mx, my - 22, 336, 44, 22); ctx.fill();
    ctx.strokeStyle = "#4d82a8"; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = "#cce8ff"; ctx.font = "900 14px ui-monospace, monospace"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.fillText(`${s.pMana}/${s.pMaxMana}`, mx + 16, my + 1);
    for (let i = 0; i < 10; i++) {
      const cx = mx + 76 + i * 25;
      const filled = i < s.pMana;
      const unlocked = i < s.pMaxMana;
      ctx.fillStyle = filled ? "#3daeff" : unlocked ? "#1d384f" : "#151a1c";
      ctx.beginPath();
      ctx.moveTo(cx, my - 11); ctx.lineTo(cx + 8, my); ctx.lineTo(cx, my + 11); ctx.lineTo(cx - 8, my);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = filled ? "#bfe6ff" : "#3a556b"; ctx.lineWidth = 1.2; ctx.stroke();
    }
    ctx.restore();

    // Player deck readout right side.
    ctx.save();
    ctx.fillStyle = "rgba(12,16,14,0.88)";
    ctx.beginPath(); ctx.roundRect(826, 424, 144, 42, 8); ctx.fill();
    ctx.strokeStyle = "#68b0cf"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = "#e6efe4"; ctx.font = "800 11.5px ui-monospace, monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(`TALIA: ${s.pDeck} · CM: ${s.pGrave}`, 898, 445);
    ctx.restore();
  }

  _drawHeroMedallion(ctx, h, img, label, hp, armor, accent, isTarget) {
    ctx.save();
    if (isTarget) { ctx.shadowColor = "#ff4a3d"; ctx.shadowBlur = 22; }
    ctx.beginPath(); ctx.ellipse(h.cx, h.cy, h.rx + 4, h.ry + 4, 0, 0, Math.PI * 2);
    ctx.fillStyle = isTarget ? "#ff4a3d" : "#706852"; ctx.fill();
    ctx.shadowBlur = 0;

    ctx.save();
    ctx.beginPath(); ctx.ellipse(h.cx, h.cy, h.rx, h.ry, 0, 0, Math.PI * 2); ctx.clip();
    if (img) ctx.drawImage(img, h.cx - h.rx, h.cy - h.ry, h.rx * 2, h.ry * 2);
    else { ctx.fillStyle = "#18221e"; ctx.fillRect(h.cx - h.rx, h.cy - h.ry, h.rx * 2, h.ry * 2); }
    ctx.restore();

    ctx.strokeStyle = isTarget ? "#ff8880" : accent; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(h.cx, h.cy, h.rx, h.ry, 0, 0, Math.PI * 2); ctx.stroke();

    // Nameplate.
    ctx.fillStyle = "rgba(10, 14, 12, 0.92)";
    ctx.beginPath(); ctx.roundRect(h.cx - 58, h.cy + h.ry - 14, 116, 20, 6); ctx.fill();
    ctx.strokeStyle = accent; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = "#f7f3e8"; ctx.font = "800 9.5px ui-monospace, monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(label, h.cx, h.cy + h.ry - 4);

    // Ruby HP drop gem (bottom-right of portrait).
    ctx.fillStyle = "#b81d24";
    ctx.beginPath(); ctx.arc(h.cx + h.rx - 4, h.cy + h.ry - 12, 18, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#f2c6c6"; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.font = "900 15px ui-monospace, monospace";
    ctx.fillText(String(hp), h.cx + h.rx - 4, h.cy + h.ry - 11);

    // Steel Armor shield badge (top-right).
    if (armor > 0) {
      ctx.fillStyle = "#3f7a96";
      ctx.beginPath(); ctx.arc(h.cx + h.rx - 4, h.cy - h.ry + 16, 15, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#cce8ff"; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.font = "900 13px ui-monospace, monospace";
      ctx.fillText(String(armor), h.cx + h.rx - 4, h.cy - h.ry + 17);
    }
    ctx.restore();
  }

  _drawBoardRow(ctx, board, cy, side, s) {
    const rects = [];
    const n = board.length;
    if (n === 0) return rects;
    const gap = 132;
    const startX = 640 - ((n - 1) * gap) / 2;
    const enemyHasTaunt = s.eBoard.some((m) => (m.flags & 1) !== 0);

    for (let i = 0; i < n; i++) {
      const m = board[i];
      const def = CARDS[m.kind] || CARDS[0];
      const cx = startX + i * gap;
      const rx = 42;
      const ry = 48;
      rects.push({ cx, cy, rx, ry });

      const taunt = (m.flags & 1) !== 0;
      const ready = side === "p" && s.phase === PHASE.PLAYER_TURN && (m.flags & 4) !== 0;
      const isSelected = this.selection?.kind === "attack" && side === "p" && this.selection.idx === i;
      const validTarget = this.selection && (
        (this.selection.kind === "attack" && side === "e" && (!enemyHasTaunt || taunt)) ||
        (this.selection.kind === "spell" && this.selection.target === "enemy" && side === "e") ||
        (this.selection.kind === "spell" && this.selection.target === "friendly" && side === "p")
      );

      ctx.save();
      if (isSelected) { ctx.shadowColor = "#ffe266"; ctx.shadowBlur = 24; }
      else if (validTarget) { ctx.shadowColor = "#ff4a3d"; ctx.shadowBlur = 20; }
      else if (ready) { ctx.shadowColor = "#58f57b"; ctx.shadowBlur = 18; }

      // Taunt shield hexagonal frame!
      if (taunt) {
        ctx.fillStyle = "#8a8268";
        ctx.beginPath();
        ctx.moveTo(cx, cy - ry - 11);
        ctx.lineTo(cx + rx + 10, cy - 22);
        ctx.lineTo(cx + rx + 8, cy + 36);
        ctx.lineTo(cx, cy + ry + 11);
        ctx.lineTo(cx - rx - 8, cy + 36);
        ctx.lineTo(cx - rx - 10, cy - 22);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#f0df9e"; ctx.lineWidth = 2.5; ctx.stroke();
      }

      // Outer oval rim.
      ctx.beginPath(); ctx.ellipse(cx, cy, rx + 3, ry + 3, 0, 0, Math.PI * 2);
      ctx.fillStyle = ready ? "#58f57b" : validTarget ? "#ff4a3d" : "#6b6554";
      ctx.fill();
      ctx.shadowBlur = 0;

      // Clipped painted portrait.
      ctx.save();
      ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.clip();
      const im = this.assets.cards.get(def.img);
      if (im) ctx.drawImage(im, cx - rx - 2, cy - ry - 2, rx * 2 + 4, ry * 2 + 4);
      else { ctx.fillStyle = "#1b2420"; ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2); }
      ctx.restore();

      // Attack amber gem (bottom-left).
      ctx.fillStyle = "#d99220";
      ctx.beginPath(); ctx.arc(cx - rx + 6, cy + ry - 10, 15, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#ffe599"; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.font = "900 14px ui-monospace, monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(String(m.atk), cx - rx + 6, cy + ry - 9);

      // Health ruby gem (bottom-right).
      ctx.fillStyle = m.hp < m.maxHp ? "#e03a28" : "#a81c22";
      ctx.beginPath(); ctx.arc(cx + rx - 6, cy + ry - 10, 15, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#ffc4c4"; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.font = "900 14px ui-monospace, monospace";
      ctx.fillText(String(m.hp), cx + rx - 6, cy + ry - 9);

      // Sleep "Zzz" indicator if summoning sick.
      if (side === "p" && s.phase === PHASE.PLAYER_TURN && (m.flags & 4) === 0 && !taunt) {
        ctx.fillStyle = "#b8d6f5"; ctx.font = "900 12px ui-monospace, monospace";
        ctx.fillText("Zzz", cx + rx - 6, cy - ry + 6);
      }
      // Deathrattle skull badge (bottom-center).
      if ((m.flags & 24) !== 0) {
        ctx.fillStyle = "#161a18";
        ctx.beginPath(); ctx.arc(cx, cy + ry + 2, 9, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#d8d4be"; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.fillStyle = "#f2eed8"; ctx.font = "900 10px ui-monospace, monospace";
        ctx.fillText("†", cx, cy + ry + 3);
      }

      // Hover name strip.
      if (this.hoveredMinion?.side === side && this.hoveredMinion?.idx === i) {
        ctx.fillStyle = "rgba(8,12,10,0.92)";
        ctx.beginPath(); ctx.roundRect(cx - 60, cy - ry - 28, 120, 20, 5); ctx.fill();
        ctx.strokeStyle = def.color; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = "#f7f3e8"; ctx.font = "800 10px system-ui, sans-serif";
        ctx.fillText(def.name, cx, cy - ry - 18);
      }
      ctx.restore();
    }
    return rects;
  }

  _drawHand(ctx, s) {
    this.handRects = [];
    const n = s.pHand.length;
    if (n === 0 || s.phase === PHASE.TITLE) return;
    const cw = 130;
    const ch = 182;
    const gap = Math.min(12, Math.max(-34, (1040 - n * cw) / Math.max(1, n - 1)));
    const totalW = n * cw + (n - 1) * gap;
    const startX = (LOGICAL_W - totalW) / 2;
    const baseY = 528;

    const order = [];
    for (let i = 0; i < n; i++) if (i !== this.hoveredCard) order.push(i);
    if (this.hoveredCard >= 0 && this.hoveredCard < n) order.push(this.hoveredCard);

    const rects = new Array(n);
    for (const i of order) {
      const def = CARDS[s.pHand[i].kind] || CARDS[0];
      const isHover = i === this.hoveredCard && s.phase === PHASE.PLAYER_TURN && !this.replay.active;
      const canPlay = s.phase === PHASE.PLAYER_TURN && s.pMana >= def.cost && (def.type !== "minion" || s.pBoard.length < 5);
      const x = startX + i * (cw + gap);
      const y = baseY - (isHover ? 18 : 0);
      rects[i] = { x, y, w: cw, h: ch };

      ctx.save();
      if (isHover) {
        ctx.translate(x + cw / 2, y + ch / 2);
        ctx.scale(1.05, 1.05);
        ctx.translate(-(x + cw / 2), -(y + ch / 2));
        ctx.shadowColor = "#ffe675"; ctx.shadowBlur = 24;
      } else if (canPlay) {
        ctx.shadowColor = "#58f57b"; ctx.shadowBlur = 12;
      } else {
        ctx.shadowColor = "rgba(0,0,0,0.72)"; ctx.shadowBlur = 12;
      }

      ctx.fillStyle = def.type === "minion" ? "#3b3528" : "#223438";
      ctx.beginPath(); ctx.roundRect(x, y, cw, ch, 10); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = isHover ? "#ffe680" : canPlay ? "#58f57b" : "#444a42";
      ctx.lineWidth = isHover ? 2.6 : 1.8; ctx.stroke();

      // Portrait window.
      const px = x + cw / 2;
      const py = y + 52;
      ctx.save();
      ctx.beginPath(); ctx.ellipse(px, py, 49, 42, 0, 0, Math.PI * 2); ctx.clip();
      const im = this.assets.cards.get(def.img);
      if (im) ctx.drawImage(im, px - 52, py - 46, 104, 104);
      ctx.restore();
      ctx.strokeStyle = "#c9b06b"; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.ellipse(px, py, 49, 42, 0, 0, Math.PI * 2); ctx.stroke();

      // Name ribbon.
      ctx.fillStyle = "#171c19";
      ctx.beginPath(); ctx.roundRect(x + 6, y + 90, cw - 12, 23, 5); ctx.fill();
      ctx.strokeStyle = def.color; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = "#f7f3e8"; ctx.font = "800 10px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(def.name, px, y + 102, cw - 16);

      // Effect text box.
      ctx.fillStyle = "#101412";
      ctx.beginPath(); ctx.roundRect(x + 8, y + 118, cw - 16, 52, 5); ctx.fill();
      ctx.fillStyle = def.color; ctx.font = "800 8.5px ui-monospace, monospace";
      ctx.fillText(def.type === "minion" ? (def.badge || "STRONNIK") : "ZAKLĘCIE", px, y + 129);
      ctx.fillStyle = "#e0e8de"; ctx.font = "600 9.5px system-ui, sans-serif";
      this._wrapText(ctx, def.desc, px, y + 145, cw - 24, 11.5);

      // Mana cost gem (top-left).
      ctx.fillStyle = canPlay ? "#2285d6" : "#3a3f42";
      ctx.beginPath(); ctx.arc(x + 14, y + 14, 14, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#d9f0ff"; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.font = "900 14px ui-monospace, monospace";
      ctx.fillText(String(def.cost), x + 14, y + 15);

      // Minion Attack/Health gems on bottom corners!
      if (def.type === "minion") {
        ctx.fillStyle = "#d99220";
        ctx.beginPath(); ctx.arc(x + 14, y + ch - 12, 13, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#ffe599"; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.font = "900 13px ui-monospace, monospace";
        ctx.fillText(String(def.atk), x + 14, y + ch - 11);

        ctx.fillStyle = "#a81c22";
        ctx.beginPath(); ctx.arc(x + cw - 14, y + ch - 12, 13, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#ffc4c4"; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.fillStyle = "#fff";
        ctx.fillText(String(def.hp), x + cw - 14, y + ch - 11);
      }
      ctx.restore();
    }
    this.handRects = rects;
  }

  _drawTargetingArrow(ctx, s) {
    if (!this.selection || s.phase !== PHASE.PLAYER_TURN) return;
    let ox = 640; let oy = 500;
    if (this.selection.kind === "attack" && this.pBoardRects[this.selection.idx]) {
      ox = this.pBoardRects[this.selection.idx].cx;
      oy = this.pBoardRects[this.selection.idx].cy;
    } else if (this.selection.kind === "spell" && this.handRects[this.selection.handIdx]) {
      const r = this.handRects[this.selection.handIdx];
      ox = r.x + r.w / 2; oy = r.y + r.h / 2;
    }
    ctx.save();
    ctx.strokeStyle = this.selection.target === "friendly" ? "#8fe34c" : "#ff4a3d";
    ctx.lineWidth = 6;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(this.pointer.x, this.pointer.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = ctx.strokeStyle;
    ctx.beginPath(); ctx.arc(this.pointer.x, this.pointer.y, 12, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  _drawParticles(ctx, s) {
    for (const p of s.particles) {
      let col = `rgba(180,224,150,${p.alpha})`;
      if (p.kind === 1) col = `rgba(255,200,88,${p.alpha})`;
      else if (p.kind === 2) col = `rgba(148,220,118,${p.alpha * 0.4})`;
      else if (p.kind === 3) col = `rgba(220,32,32,${p.alpha})`;
      else if (p.kind === 4) col = `rgba(255,138,36,${p.alpha})`;
      else if (p.kind === 5) col = `rgba(116,192,224,${p.alpha})`;
      else if (p.kind === 6) col = `rgba(148,232,56,${p.alpha})`;
      else if (p.kind === 7) col = `rgba(92,224,160,${p.alpha})`;
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    }
  }

  _drawBanner(ctx, s) {
    if (s.bannerTimer <= 0.04 || !BANNERS[s.bannerKind]) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, s.bannerTimer * 1.6);
    ctx.fillStyle = "rgba(8,12,10,0.86)";
    ctx.fillRect(0, 244, LOGICAL_W, 54);
    ctx.strokeStyle = "#e3c93b"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(220, 244); ctx.lineTo(1060, 244); ctx.moveTo(220, 298); ctx.lineTo(1060, 298); ctx.stroke();
    ctx.fillStyle = "#fff7df"; ctx.font = "900 22px ui-monospace, monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(BANNERS[s.bannerKind], LOGICAL_W / 2, 271);
    ctx.restore();
  }

  _wrapText(ctx, text, cx, y, maxW, lineH) {
    const words = text.split(" ");
    let line = ""; let cy = y;
    for (const w of words) {
      const t = line ? `${line} ${w}` : w;
      if (ctx.measureText(t).width > maxW && line) { ctx.fillText(line, cx, cy); line = w; cy += lineH; }
      else line = t;
    }
    if (line) ctx.fillText(line, cx, cy);
  }
}

new SektorHsHost().init().catch((err) => {
  console.error("Failed to initialize SEKTOR ZERO: Arena:", err);
  const el = document.getElementById("info-wasm");
  if (el) el.textContent = `Błąd WASM: ${err.message}`;
});
