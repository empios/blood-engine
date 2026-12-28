// PROTOKÓŁ KWARANTANNY — Stół Dowodzenia BSL-4
// Zero-dependency Canvas 2D host driving freestanding Blood WASM (sektor_hs.wasm, ABI v2 "BSL4").
import { HorrorAudio } from "./audio.js";

const SNAP_MAGIC = 0x42534c34; // "BSL4"
const ABI_EXPECTED = 2;
const ACT = {
  START_MATCH: 0,
  PLAY_CARD: 1,
  ATTACK: 2,
  USE_PROTOCOL: 3,
  END_TURN: 4,
  AI_STEP: 5,
  RESTART: 6,
  MOVE_UNIT: 7,
  OVERDRIVE: 8,
};

const PAL = {
  void: "#0a0c0b",
  panel: "#171c19",
  panelAlt: "#202722",
  panelHi: "#2b332d",
  edge: "#2f3832",
  edgeHi: "#465249",
  edgeBright: "#69766b",
  text: "#d8d5c8",
  muted: "#929a8d",
  dim: "#596157",
  ap: "#c9d955",
  apDim: "#4b5420",
  hazard: "#d99c26",
  blood: "#c42e29",
  bloodFlash: "#ff5b4a",
  armor: "#6f8e91",
  serum: "#5ec29f",
  bio: "#7fa335",
};

const FONTS = {
  display: '"Barlow Condensed", "Chakra Petch", "Bahnschrift", "DIN Condensed", "Roboto Condensed", system-ui, sans-serif',
  sans: '"IBM Plex Sans", "Inter", system-ui, -apple-system, sans-serif',
  mono: '"IBM Plex Mono", "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
};

const CAT_INFO = {
  unit: { label: "ODDZIAŁ", color: PAL.serum },
  weapon: { label: "UZBROJENIE", color: PAL.hazard },
  protocol: { label: "PROTOKÓŁ", color: PAL.armor },
  serum: { label: "SERUM", color: PAL.bio },
  strain: { label: "MUTANT", color: PAL.bio },
};

const CARD_META = {
  0: { name: "Zwiadowca", cat: "unit", cost: 1, noise: 0, target: "player", atk: 2, hp: 2, art: "card_knife", desc: "DESANT: gotowy do ataku w tej samej turze." },
  1: { name: "Saper", cat: "unit", cost: 2, noise: 0, target: "player", atk: 2, hp: 4, art: "card_kevlar", desc: "Ognioodporny. EFEKT: usuwa 1 skażenie z kolumny." },
  2: { name: "Pirotechnik", cat: "unit", cost: 2, noise: 1, target: "player", atk: 2, hp: 3, art: "card_molotov", desc: "EFEKT: podpala kolumnę (ogień 1) i odpala zapłon." },
  3: { name: "Ekspert BSL-4", cat: "unit", cost: 3, noise: 0, target: "player", atk: 3, hp: 3, art: "card_machete", desc: "ODWET: +1 AP rezerwy i −2 HAŁAS po śmierci." },
  4: { name: "Nóż Taktyczny", cat: "weapon", cost: 1, noise: 0, target: "enemy", art: "card_knife", desc: "2 obr. w kolumnie (4 obr. krytyk w ogniu lub bez bio)." },
  5: { name: "Maczeta", cat: "weapon", cost: 2, noise: 1, target: "enemy", art: "card_machete", desc: "3 obr., WYCISZA Odwet i 1 obr. obok. Sterylne cięcie.", shortDesc: "3 obr., WYCISZA Odwet, 1 obr. obok." },
  6: { name: "Strzelba Kal. 12", cat: "weapon", cost: 2, noise: 3, target: "enemy", art: "card_shotgun", push: true, desc: "5 obr. + ODRZUT (kolizja +2 obr.) + 2 obr. w bossa." },
  7: { name: "Mołotow", cat: "protocol", cost: 2, noise: 2, target: "any", art: "card_molotov", desc: "Ogień (2) w kolumnie i (1) obok. Odpala zapłon bio!" },
  8: { name: "Płyta Kevlar", cat: "protocol", cost: 1, noise: 0, target: "player", art: "card_kevlar", desc: "Pusta: BARIERA 0/5. Zajęta: +3 PANC i +2 dla Dowódcy." },
  9: { name: "Apteczka BSL-4", cat: "serum", cost: 1, noise: 0, target: "player", art: "card_medkit", desc: "Leczy +4 HP (oddział lub Dowódca) i −2 inf/bio." },
  10: { name: "Brudna Strzykawka", cat: "serum", cost: 0, noise: 0, target: "any", art: "card_dirty_syringe", desc: "Swój: +3 ATK, DESANT, +1 AP (+2 inf, +1 bio)." },
  11: { name: "Serum-0", cat: "serum", cost: 3, noise: 0, target: "any", art: "card_serum", desc: "Czyści cały pas bio, +4 HP, +PANC/stos, −3 HAŁAS." },
  12: { name: "Nosiciel Zarodników", shortName: "Nosiciel", cat: "strain", cost: 0, noise: 0, target: "enemy", atk: 1, hp: 2, art: "enemy_spore", desc: "ODWET: +bio (normal), wybuch (ogień), czysto (Maczeta)." },
  13: { name: "Zakażony Medyk", cat: "strain", cost: 0, noise: 0, target: "enemy", atk: 1, hp: 4, art: "enemy_medic", desc: "INTENCJA: +1 bio i +2 HP / +1 ATK sąsiednim mutantom." },
  14: { name: "Rzeźnik Sektora", cat: "strain", cost: 0, noise: 0, target: "enemy", atk: 3, hp: 7, art: "enemy_butcher", desc: "PRZEBICIE: 2× obr. w BARIERĘ i ODRZUT oddziału." },
  15: { name: "Awatar Zero", cat: "strain", cost: 0, noise: 0, target: "enemy", atk: 3, hp: 5, art: "enemy_patient_zero", desc: "ODWET: +2 bio na 3 kolumny i −6 obr. dla Pacjenta Zero." },
};

const GLOSSARY = {
  BARIERA: "Ognioodporna zapora w kolumnie blokująca wyłom.",
  DESANT: "Jednostka może atakować już w turze wystawienia.",
  ODWET: "Efekt po śmierci (Maczeta wycisza go sterylnie).",
  ZAPŁON: "Ogień + Bio = wybuch 2× bio i reakcja łańcuchowa.",
};

// Fixed 1280×720 layout constants (zero vertical collisions!)
const W = 1280;
const H = 720;
const COL_START_X = 274;
const COL_W = 122;
const COL_GAP = 20;
const COL_STEP = COL_W + COL_GAP; // 142
const colX = (c) => COL_START_X + c * COL_STEP;
const colCx = (c) => colX(c) + COL_W * 0.5; // 335, 477, 619, 761, 903

const E_ROW_Y = 166;
const ROW_H = 134;
const E_ROW_CY = E_ROW_Y + ROW_H * 0.5; // 233
const HAZARD_Y = 303;
const HAZARD_H = 26;
const P_ROW_Y = 332;
const P_ROW_CY = P_ROW_Y + ROW_H * 0.5; // 399

const LEFT_PANEL = { x: 24, y: 166, w: 224, h: 300 };
const RIGHT_INFO = { x: 1024, y: 166, w: 232, h: 134 };
const END_TURN_BTN = { x: 1024, y: 332, w: 232, h: 74 };
const DECK_BOX = { x: 1024, y: 414, w: 232, h: 52 };

const CMD_PANEL = { x: 24, y: 484, w: 230, h: 220 };
const PROTOCOL_BTN = { x: 38, y: 576, w: 202, h: 34 };
const AP_RAIL = { x: 38, y: 620, w: 202, h: 66 }; // 2×5 LEDs; col 3..4 (6..9) clickable Overdrive!

const HAND_AREA = { x: 274, y: 490, w: 982, h: 196 };
const CARD_W = 128;
const CARD_H = 196;

function chamfer(ctx, x, y, w, h, c = 8) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w - c, y);
  ctx.lineTo(x + w, y + c);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + c, y + h);
  ctx.lineTo(x, y + h - c);
  ctx.closePath();
}

function drawHatch(ctx, x, y, w, h, color, step = 10) {
  ctx.save();
  chamfer(ctx, x, y, w, h, 7);
  ctx.clip();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let d = -h; d < w + h; d += step) {
    ctx.moveTo(x + d, y);
    ctx.lineTo(x + d - h, y + h);
  }
  ctx.stroke();
  ctx.restore();
}

function wrapText(ctx, text, x, y, maxW, lineH, maxLines = 4) {
  if (maxLines <= 1) {
    let clipped = text;
    if (ctx.measureText(clipped).width > maxW) {
      while (clipped.length > 2 && ctx.measureText(`${clipped}…`).width > maxW) {
        clipped = clipped.slice(0, -1);
      }
      clipped = `${clipped.trim()}…`;
    }
    ctx.fillText(clipped, x, y);
    return;
  }
  const words = text.split(" ");
  let line = "";
  let row = 0;
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y + row * lineH);
      row += 1;
      line = words[i];
      if (row >= maxLines - 1) {
        const rest = words.slice(i).join(" ");
        let clipped = rest;
        while (clipped.length > 3 && ctx.measureText(`${clipped}…`).width > maxW) {
          clipped = clipped.slice(0, -1);
        }
        ctx.fillText(clipped === rest ? clipped : `${clipped.trim()}…`, x, y + row * lineH);
        return;
      }
    } else {
      line = test;
    }
  }
  if (line && row < maxLines) ctx.fillText(line, x, y + row * lineH);
}

function decodeLog(entry) {
  const turn = entry.tc & 0xffff;
  const code = (entry.tc >>> 16) & 0xffff;
  const col = entry.cv & 0xff;
  const srcKind = (entry.cv >>> 8) & 0xff;
  const val = (entry.cv >>> 16) & 0xffff;
  const ndRaw = entry.nf & 0xff;
  const nd = ndRaw > 127 ? ndRaw - 256 : ndRaw;
  const colLbl = col < 5 ? `K${col + 1}` : "—";
  const nm = CARD_META[srcKind]?.name ?? "Zdarzenie";
  const t = `T${String(turn).padStart(2, "0")}`;
  switch (code) {
    case 1: return `${t} [${colLbl}] Wystawiono: ${nm}`;
    case 2: return `${t} [${colLbl}] ${nm}: −${val} obr.${nd > 0 ? ` (+${nd} H)` : ""}`;
    case 3: return `${t} [${colLbl}] Protokół ${nm}`;
    case 4: return `${t} [${colLbl}] Serum: ${nm}`;
    case 5: return `${t} [${colLbl}] ${nm} atak −${val}`;
    case 6: return `${t} [${colLbl}] WYŁOM! −${val} HP Dowódcy`;
    case 7: return `${t} [${colLbl}] KOLIZJA! +${val} obr.`;
    case 8: return `${t} [${colLbl}] ZAPŁON AEROZOLU! ${val} obr.`;
    case 9: return `${t} [${colLbl}] MUTACJA jednostki!`;
    case 10: return `${t} [${colLbl}] BARIERA 0/${val} gotowa`;
    case 11: return `${t} [AP] OVERDRIVE +1 AP (+1 H)`;
    case 12: return `${t} [AP] ZWARCIE! −${val} HP`;
    case 13: return `${t} ALARM 10! WYŁOM KWARANTANNY`;
    case 14: return `${t} [${colLbl}] Zrzut: ${nm}`;
    case 15: return `${t} [${colLbl}] Mutant ${nm} (${val})`;
    case 16: return `${t} [${colLbl}] Ruch oddziału`;
    case 17: return `${t} [${colLbl}] Serum-0: oczyszczono ${val}`;
    case 18: return `${t} [${colLbl}] Odwet wyciszony`;
    case 19: return `${t} [BOSS] −${val} HP Pacjent Zero`;
    default: return `${t} Sygnał systemowy`;
  }
}

class Bsl4Host {
  constructor() {
    this.canvas = document.getElementById("game-canvas");
    this.ctx = this.canvas.getContext("2d");
    this.audio = new HorrorAudio();
    this.muted = false;

    this.turnPill = document.getElementById("turn-pill");
    this.titlePanel = document.getElementById("title-panel");
    this.endPanel = document.getElementById("end-panel");
    this.endEyebrow = document.getElementById("end-eyebrow");
    this.endTitle = document.getElementById("end-title");
    this.endCopy = document.getElementById("end-copy");
    this.devDrawer = document.getElementById("dev-drawer");
    this.btnDev = document.getElementById("btn-dev");
    this.btnMute = document.getElementById("btn-mute");
    this.btnReplay = document.getElementById("btn-replay");
    this.infoWasm = document.getElementById("info-wasm");
    this.infoSeed = document.getElementById("info-seed");
    this.infoCards = document.getElementById("info-cards");
    this.infoChecksum = document.getElementById("info-checksum");
    this.handA11y = document.getElementById("hand-a11y");

    this.ex = null;
    this.handle = 0n;
    this.snapPtr = 0;
    this.evPtr = 0;
    this.snap = null;
    this.buildInfo = null;
    this.assets = {};

    this.pointer = { x: -100, y: -100 };
    this.hoverHand = -1;
    this.hoverSlot = null; // { side: 'player'|'enemy', col }
    this.hoverPushDir = 0; // -1 left, 0 auto, 1 right
    this.selectedHand = -1;
    this.selectedUnitCol = -1;
    this.protocolMode = false;
    this.moveMode = false;
    this.pushDirPref = 0; // 0=auto, 1=-1(left), 2=+1(right)

    this.handRects = [];
    this.pushBtnRects = [];
    this.floats = [];
    this.lastAnimSeq = 0;
    this.lastPreviewKey = "";
    this.lastA11yText = "";

    this.aiTimer = 0;
    this.replayMode = false;
    this.replayIdx = 0;
    this.replayLen = 0;
    this.replayTimer = 0;
    this.lastTs = 0;
    this.rafId = 0;
  }

  async init() {
    this._bindEvents();
    await this._loadAssets();
    await this._loadWasm();
    this._newSeededSession();
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame((ts) => this._loop(ts));
  }

  async _loadAssets() {
    const names = [
      "bg_bunker",
      "enemy_medic", "enemy_spore", "enemy_butcher", "enemy_patient_zero",
      "card_knife", "card_kevlar", "card_molotov", "card_machete",
      "card_medkit", "card_dirty_syringe", "card_shotgun", "card_serum",
    ];
    await Promise.all(names.map((n) => new Promise((resolve) => {
      const img = new Image();
      img.onload = () => { this.assets[n] = img; resolve(); };
      img.onerror = () => resolve();
      img.src = `./assets/${n}.webp`;
    })));
  }

  async _loadWasm() {
    const [wasmRes, infoRes] = await Promise.all([
      fetch("./sektor_hs.wasm"),
      fetch("./hs-build-info.json").catch(() => null),
    ]);
    if (!wasmRes.ok) throw new Error(`HTTP ${wasmRes.status}`);
    if (infoRes && infoRes.ok) this.buildInfo = await infoRes.json();
    const { instance } = await WebAssembly.instantiate(await wasmRes.arrayBuffer(), {});
    this.ex = instance.exports;
    if (typeof this.ex.__wasm_call_ctors === "function") this.ex.__wasm_call_ctors();
    if ((this.ex.hs_abi_version() >>> 0) !== ABI_EXPECTED) {
      throw new Error(`ABI mismatch: expected ${ABI_EXPECTED}`);
    }
    this.snapPtr = this.ex.blood_alloc(1024 * 4, 16) >>> 0;
    this.evPtr = this.ex.blood_alloc(256 * 4, 16) >>> 0;
    if (this.buildInfo) {
      const rawKb = (this.buildInfo.rawBytes / 1024).toFixed(1);
      const gzKb = (this.buildInfo.gzipBytes / 1024).toFixed(1);
      this.infoWasm.textContent = `WASM: ${rawKb} KiB / ${gzKb} KiB gz`;
    }
  }

  _newSeededSession() {
    if (this.handle) this.ex.hs_destroy(this.handle);
    const seed = (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0;
    this.handle = this.ex.hs_init(seed, 0x42534c34);
    this._clearSelection();
    this.replayMode = false;
    this.floats = [];
    this.lastAnimSeq = 0;
    this._refreshSnap();
    this._syncUI();
  }

  _clearSelection() {
    this.selectedHand = -1;
    this.selectedUnitCol = -1;
    this.protocolMode = false;
    this.moveMode = false;
    this.pushDirPref = 0;
    this._updatePreview(0, 0, 0);
  }

  _updatePreview(mode, a, b) {
    if (!this.ex || !this.handle) return;
    const key = `${mode}:${a}:${b}:${this.snap?.stepLo ?? 0}`;
    if (key === this.lastPreviewKey) return;
    this.lastPreviewKey = key;
    this.ex.hs_preview(this.handle, mode, a, b);
    this._refreshSnap(true);
  }

  _bindEvents() {
    document.getElementById("btn-start").addEventListener("click", () => {
      this.audio.unlock();
      this._step(ACT.START_MATCH, 0, 0);
    });
    document.getElementById("btn-new").addEventListener("click", () => this._restartMatch());
    document.getElementById("btn-end-restart").addEventListener("click", () => this._restartMatch());
    document.getElementById("btn-replay").addEventListener("click", () => this._startReplay());
    document.getElementById("btn-end-replay").addEventListener("click", () => this._startReplay());
    this.btnMute.addEventListener("click", () => this._toggleMute());
    this.btnDev.addEventListener("click", () => this._toggleDev());

    this.canvas.addEventListener("pointermove", (e) => this._onPointerMove(e));
    this.canvas.addEventListener("pointerdown", (e) => this._onPointerDown(e));
    this.canvas.addEventListener("pointerleave", () => {
      this.pointer.x = -100;
      this.pointer.y = -100;
      this.hoverHand = -1;
      this.hoverSlot = null;
      if (this.selectedHand < 0 && this.selectedUnitCol < 0 && !this.protocolMode) {
        this._updatePreview(0, 0, 0);
      }
    });

    window.addEventListener("keydown", (e) => this._onKeyDown(e));
  }

  _toggleMute() {
    this.muted = !this.muted;
    this.audio.setMuted(this.muted);
    const muted = this.muted;
    this.btnMute.setAttribute("aria-pressed", String(muted));
    this.btnMute.textContent = muted ? "Audio: Wył. [M]" : "Audio: Wł. [M]";
  }

  _toggleDev() {
    const open = this.devDrawer.hidden;
    this.devDrawer.hidden = !open;
    this.btnDev.setAttribute("aria-expanded", String(open));
  }

  _restartMatch() {
    this.audio.unlock();
    const seed = (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0;
    this.replayMode = false;
    this._clearSelection();
    this.floats = [];
    this.lastAnimSeq = 0;
    this._step(ACT.RESTART, seed, 0x42534c34);
  }

  _startReplay() {
    if (!this.ex || !this.handle) return;
    const len = this.ex.hs_replay_begin(this.handle) >>> 0;
    if (len === 0) return;
    this.replayMode = true;
    this.replayIdx = 0;
    this.replayLen = len;
    this.replayTimer = 0.25;
    this._clearSelection();
    this.floats = [];
    this.lastAnimSeq = 0;
    this._refreshSnap();
    this._syncUI();
  }

  _step(kind, a, b) {
    if (!this.ex || !this.handle) return 0;
    const res = this.ex.hs_step(this.handle, kind, a, b) >>> 0;
    this._flushEvents();
    this._refreshSnap();
    this.lastPreviewKey = "";
    this._syncUI();
    return res;
  }

  _flushEvents() {
    const need = this.ex.hs_events_len(this.handle) >>> 0;
    if (need > 0 && need <= 256) {
      this.ex.hs_events_ptr(this.handle, this.evPtr, 256);
      const u = new Uint32Array(this.ex.memory.buffer, this.evPtr, need);
      const f = new Float32Array(this.ex.memory.buffer, this.evPtr, need);
      const audioCount = u[0] >>> 0;
      const fxCount = u[1] >>> 0;
      let off = 2;
      for (let i = 0; i < audioCount; i++) {
        this.audio.play(u[off] >>> 0, f[off + 1], f[off + 2]);
        off += 3;
      }
      for (let i = 0; i < fxCount; i++) off += 5;
    }
    this.ex.hs_clear_events(this.handle);
  }

  _refreshSnap(keepSeq = false) {
    const need = this.ex.hs_snapshot_len(this.handle) >>> 0;
    if (need < 145 || need > 1024) return;
    this.ex.hs_snapshot_ptr(this.handle, this.snapPtr, 1024);
    const u = new Uint32Array(this.ex.memory.buffer, this.snapPtr, need);
    const f = new Float32Array(this.ex.memory.buffer, this.snapPtr, need);
    const i32 = new Int32Array(this.ex.memory.buffer, this.snapPtr, need);
    if ((u[0] >>> 0) !== SNAP_MAGIC) return;

    const tiles = [];
    for (let c = 0; c < 5; c++) {
      const w = u[44 + c] >>> 0;
      tiles.push({
        bio: w & 0xf,
        fire: (w >>> 4) & 0xf,
        dropKind: (w >>> 8) & 0xff,
        flags: (w >>> 16) & 0xff,
      });
    }

    const preview = {
      valid: u[49] >>> 0,
      apCost: u[50] >>> 0,
      noiseDelta: i32[51],
      overloadDelta: i32[52],
      dmg: [i32[53], i32[54], i32[55], i32[56], i32[57]],
      chainMask: u[58] >>> 0,
      killMask: u[59] >>> 0,
      silenceMask: u[60] >>> 0,
      pushFrom: u[61] >>> 0,
      pushTo: u[62] >>> 0,
      bossDmg: i32[63],
    };

    const readUnit = (base, col) => {
      const packed = u[base + 7] >>> 0;
      const flags = packed & 0xff;
      const dByte = (packed >>> 24) & 0xff;
      return {
        col,
        uid: u[base] >>> 0,
        kind: u[base + 1] >>> 0,
        atk: u[base + 2] >>> 0,
        hp: u[base + 3] >>> 0,
        maxHp: u[base + 4] >>> 0,
        armor: u[base + 5] >>> 0,
        infection: u[base + 6] >>> 0,
        flags,
        present: (flags & 1) !== 0,
        isBarrier: (flags & 2) !== 0,
        isToken: (flags & 4) !== 0,
        fireImmune: (flags & 8) !== 0,
        canAct: (flags & 16) !== 0,
        moved: (flags & 32) !== 0,
        silenced: (flags & 64) !== 0,
        intentKind: (packed >>> 8) & 0xff,
        intentVal: (packed >>> 16) & 0xff,
        intentDir: dByte > 127 ? dByte - 256 : dByte,
      };
    };

    const pLane = [];
    for (let c = 0; c < 5; c++) pLane.push(readUnit(64 + c * 8, c));
    const eLane = [];
    for (let c = 0; c < 5; c++) eLane.push(readUnit(104 + c * 8, c));

    const logCount = u[144] >>> 0;
    let off = 145;
    const logs = [];
    for (let i = 0; i < logCount; i++) {
      logs.push({ tc: u[off] >>> 0, cv: u[off + 1] >>> 0, nf: u[off + 2] >>> 0 });
      off += 3;
    }

    const handLen = u[21] >>> 0;
    const hand = [];
    for (let i = 0; i < handLen; i++) {
      hand.push({ uid: u[off] >>> 0, kind: u[off + 1] >>> 0 });
      off += 2;
    }

    const pCount = u[off] >>> 0;
    off += 1;
    const particles = [];
    for (let i = 0; i < pCount; i++) {
      particles.push({ x: f[off], y: f[off + 1], size: f[off + 2], kind: u[off + 3] >>> 0, alpha: f[off + 4] });
      off += 5;
    }

    const anim = {
      kind: u[25] >>> 0,
      srcCol: u[26] >>> 0,
      dstCol: u[27] >>> 0,
      amount: i32[28],
      seq: u[29] >>> 0,
    };

    this.snap = {
      phase: u[2] >>> 0,
      turn: u[3] >>> 0,
      stepLo: u[4] >>> 0,
      pHp: u[5] >>> 0,
      pArmor: u[6] >>> 0,
      ap: u[7] >>> 0,
      reserveAp: u[8] >>> 0,
      overload: u[9] >>> 0,
      lockedAp: u[10] >>> 0,
      protocolUsed: u[11] === 1,
      turnNoiseSpent: u[12] >>> 0,
      noise: u[13] >>> 0,
      breach: u[14] >>> 0,
      eHp: u[15] >>> 0,
      eArmor: u[16] >>> 0,
      avatarSpawned: u[17] === 1,
      nextDropCol: u[18] >>> 0,
      nextDropKind: u[19] >>> 0,
      deckLen: u[20] >>> 0,
      handLen,
      graveLen: u[22] >>> 0,
      totalCards: u[23] >>> 0,
      boardCards: u[24] >>> 0,
      anim,
      checksum: (BigInt(u[31] >>> 0) << 32n) | BigInt(u[30] >>> 0),
      seed: (BigInt(u[33] >>> 0) << 32n) | BigInt(u[32] >>> 0),
      fx: {
        time: f[34],
        shakeX: f[35],
        shakeY: f[36],
        flicker: f[37],
        fogOffset: f[38],
        flashKind: u[39] >>> 0,
        flashAlpha: f[40],
        bannerKind: u[41] >>> 0,
        bannerTimer: f[42],
        enemyBob: f[43],
      },
      tiles,
      preview,
      pLane,
      eLane,
      logs,
      hand,
      particles,
    };

    if (!keepSeq && anim.seq !== this.lastAnimSeq && anim.amount !== 0) {
      this.lastAnimSeq = anim.seq;
      let fxPos = 620;
      let fyPos = 230;
      if (anim.dstCol < 5) {
        fxPos = colCx(anim.dstCol);
        fyPos = anim.kind === 2 || anim.kind === 4 ? P_ROW_CY - 20 : E_ROW_CY - 20;
      } else if (anim.dstCol === 255) {
        if (anim.kind === 7 || anim.kind === 8) {
          fxPos = 140;
          fyPos = 540;
        } else {
          fxPos = 620;
          fyPos = 96;
        }
      }
      const txt = anim.amount > 0 ? `+${anim.amount}` : `${anim.amount}`;
      const col = anim.amount > 0 ? PAL.serum : PAL.bloodFlash;
      this.floats.push({ x: fxPos, y: fyPos, text: txt, color: col, life: 1.05 });
    }
  }

  _syncUI() {
    const s = this.snap;
    if (!s) return;

    this.infoSeed.textContent = `SEED: ${s.seed.toString(16).slice(0, 8)}`;
    this.infoChecksum.textContent = `CRC: ${s.checksum.toString(16).slice(0, 10)}`;
    this.infoCards.textContent = `KARTY: ${s.deckLen}+${s.handLen}+${s.boardCards}+${s.graveLen}=${s.totalCards}`;
    this.btnReplay.disabled = this.replayMode || (this.ex.hs_replay_len(this.handle) >>> 0) === 0;

    if (s.phase === 0) {
      this.turnPill.textContent = "OCZEKIWANIE";
      this.turnPill.dataset.phase = "title";
    } else if (s.phase === 1) {
      this.turnPill.textContent = `TURA ${String(s.turn).padStart(2, "0")} · TWOJA KOLEJ`;
      this.turnPill.dataset.phase = "player";
    } else if (s.phase === 2) {
      this.turnPill.textContent = `TURA ${String(s.turn).padStart(2, "0")} · RUCH SKAŻENIA`;
      this.turnPill.dataset.phase = "enemy";
    } else if (s.phase === 3) {
      this.turnPill.textContent = `TURA ${String(s.turn).padStart(2, "0")} · KWARANTANNA OK`;
      this.turnPill.dataset.phase = "end";
    } else {
      this.turnPill.textContent = `TURA ${String(s.turn).padStart(2, "0")} · WYŁOM SEKTORA`;
      this.turnPill.dataset.phase = "enemy";
    }

    this.titlePanel.hidden = s.phase !== 0;
    const ended = s.phase === 3 || s.phase === 4;
    this.endPanel.hidden = !ended || this.replayMode;
    if (ended && !this.replayMode) {
      this.endEyebrow.textContent = s.phase === 3 ? "KWARANTANNA UTRZYMANA" : "SEKTOR UTRACONY";
      this.endTitle.textContent = s.phase === 3 ? "PACJENT ZERO ZNEUTRALIZOWANY" : "WYŁOM CAŁKOWITY";
      this.endCopy.textContent = `Tura ${s.turn} · HP Dowódcy: ${s.pHp}/30 · HP Bossa: ${s.eHp}/30 · Hałas końcowy: ${s.noise}/10 · CRC: ${s.checksum.toString(16).slice(0, 10)}.`;
    }

    const a11y = `Tura ${s.turn}, ${s.phase === 1 ? "Twoja kolej" : s.phase === 2 ? "Ruch wroga" : "Koniec"}, AP ${s.ap}, Hałas ${s.noise}/10, HP ${s.pHp}/30, Boss ${s.eHp}/30, Kart w ręce ${s.handLen}`;
    if (a11y !== this.lastA11yText) {
      this.lastA11yText = a11y;
      this.handA11y.textContent = a11y;
    }
  }

  _toCanvasCoords(e) {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * W,
      y: ((e.clientY - r.top) / r.height) * H,
    };
  }

  _hitRect(pt, rect) {
    return pt.x >= rect.x && pt.x <= rect.x + rect.w && pt.y >= rect.y && pt.y <= rect.y + rect.h;
  }

  _findHandHit(pt) {
    // Respect visual z-order: hovered card drawn on top gets checked FIRST!
    if (this.hoverHand >= 0 && this.handRects[this.hoverHand]) {
      const hr = this.handRects[this.hoverHand];
      if (this._hitRect(pt, hr.hit)) return this.hoverHand;
    }
    for (let i = this.handRects.length - 1; i >= 0; i--) {
      if (this._hitRect(pt, this.handRects[i].hit)) return i;
    }
    return -1;
  }

  _findBoardHit(pt) {
    for (let c = 0; c < 5; c++) {
      if (this._hitRect(pt, { x: colX(c), y: E_ROW_Y, w: COL_W, h: ROW_H })) return { side: "enemy", col: c };
      if (this._hitRect(pt, { x: colX(c), y: P_ROW_Y, w: COL_W, h: ROW_H })) return { side: "player", col: c };
    }
    return null;
  }

  _onPointerMove(e) {
    const pt = this._toCanvasCoords(e);
    this.pointer = pt;
    const s = this.snap;
    if (!s || s.phase !== 1 || this.replayMode) {
      this.canvas.style.cursor = "default";
      return;
    }

    const hHit = this._findHandHit(pt);
    const bHit = hHit < 0 ? this._findBoardHit(pt) : null;
    this.hoverHand = hHit;
    this.hoverSlot = bHit;

    // Update Blood-computed live preview!
    if (this.selectedHand >= 0 && bHit) {
      this._updatePreview(1, this.selectedHand, bHit.col | (this.pushDirPref << 8));
    } else if (this.protocolMode && bHit) {
      this._updatePreview(3, bHit.col, 0);
    } else if (this.selectedUnitCol >= 0 && bHit && bHit.side === "enemy" && bHit.col === this.selectedUnitCol) {
      this._updatePreview(2, this.selectedUnitCol, 0);
    } else if (this._hitRect(pt, AP_RAIL) && pt.y >= AP_RAIL.y + 42 && pt.x >= AP_RAIL.x + 41) {
      this._updatePreview(5, 0, 0);
    } else if (hHit >= 0 && this.selectedHand < 0) {
      const def = CARD_META[s.hand[hHit].kind];
      const defCol = bHit ? bHit.col : 2;
      this._updatePreview(1, hHit, defCol | (this.pushDirPref << 8));
      void def;
    } else {
      this._updatePreview(0, 0, 0);
    }

    const interactive = hHit >= 0 || bHit !== null ||
      this._hitRect(pt, END_TURN_BTN) ||
      this._hitRect(pt, PROTOCOL_BTN) ||
      (this._hitRect(pt, AP_RAIL) && pt.y >= AP_RAIL.y + 42 && pt.x >= AP_RAIL.x + 41) ||
      this.pushBtnRects.some((r) => this._hitRect(pt, r));
    this.canvas.style.cursor = interactive ? "pointer" : "default";
  }

  _onPointerDown(e) {
    this.audio.unlock();
    const s = this.snap;
    if (!s || s.phase !== 1 || this.replayMode) return;
    const pt = this._toCanvasCoords(e);

    // Push direction selector buttons inside SKANER (for Shotgun).
    for (const pb of this.pushBtnRects) {
      if (this._hitRect(pt, pb)) {
        this.pushDirPref = pb.dir;
        this.lastPreviewKey = "";
        return;
      }
    }

    if (this._hitRect(pt, END_TURN_BTN)) {
      this._clearSelection();
      this._step(ACT.END_TURN, 0, 0);
      return;
    }

    if (this._hitRect(pt, PROTOCOL_BTN)) {
      if (this.protocolMode) {
        this._clearSelection();
        this._step(ACT.USE_PROTOCOL, 255, 0);
      } else if (!s.protocolUsed && s.ap >= 2) {
        this._clearSelection();
        this.protocolMode = true;
      }
      return;
    }

    // Overdrive red LEDs (cols 3..4 of the 2x5 AP rail).
    if (this._hitRect(pt, AP_RAIL) && pt.y >= AP_RAIL.y + 42 && pt.x >= AP_RAIL.x + 41) {
      this._clearSelection();
      this._step(ACT.OVERDRIVE, 0, 0);
      return;
    }

    const hHit = this._findHandHit(pt);
    if (hHit >= 0) {
      const meta = CARD_META[s.hand[hHit].kind];
      if (this.selectedHand === hHit) {
        this._clearSelection();
      } else if (meta && s.ap >= meta.cost) {
        this._clearSelection();
        this.selectedHand = hHit;
      }
      return;
    }

    const bHit = this._findBoardHit(pt);
    if (bHit) {
      if (this.selectedHand >= 0) {
        const res = this._step(ACT.PLAY_CARD, this.selectedHand, bHit.col | (this.pushDirPref << 8));
        if (res === 1) this._clearSelection();
        return;
      }
      if (this.protocolMode) {
        if (this._step(ACT.USE_PROTOCOL, bHit.col, 0) === 1) this._clearSelection();
        return;
      }
      if (this.selectedUnitCol >= 0) {
        if (bHit.side === "player" && !s.pLane[bHit.col].present && Math.abs(bHit.col - this.selectedUnitCol) === 1) {
          if (this._step(ACT.MOVE_UNIT, this.selectedUnitCol, bHit.col) === 1) this._clearSelection();
          return;
        }
        if (bHit.side === "enemy" && bHit.col === this.selectedUnitCol) {
          if (this._step(ACT.ATTACK, this.selectedUnitCol, 0) === 1) this._clearSelection();
          return;
        }
        if (bHit.side === "player" && bHit.col === this.selectedUnitCol) {
          if (this._step(ACT.ATTACK, this.selectedUnitCol, 0) === 1) this._clearSelection();
          return;
        }
      }
      if (bHit.side === "player" && s.pLane[bHit.col].present && !s.pLane[bHit.col].isBarrier) {
        this.selectedUnitCol = bHit.col;
        return;
      }
    }

    this._clearSelection();
  }

  _onKeyDown(e) {
    if (e.key === "F1") { e.preventDefault(); this._toggleDev(); return; }
    if (e.key === "m" || e.key === "M") { this._toggleMute(); return; }
    if (e.key === "r" || e.key === "R") { this._restartMatch(); return; }
    if (e.key === "Escape") { this._clearSelection(); return; }
    const s = this.snap;
    if (!s || this.replayMode) return;
    if (s.phase === 0 && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      this.audio.unlock();
      this._step(ACT.START_MATCH, 0, 0);
      return;
    }
    if (s.phase !== 1) return;
    if (e.key === "e" || e.key === "E") { this._clearSelection(); this._step(ACT.END_TURN, 0, 0); return; }
    if (e.key === "h" || e.key === "H") {
      if (this.protocolMode) { this._clearSelection(); this._step(ACT.USE_PROTOCOL, 255, 0); }
      else if (!s.protocolUsed && s.ap >= 2) { this._clearSelection(); this.protocolMode = true; }
      return;
    }
    if (e.key === "o" || e.key === "O") { this._clearSelection(); this._step(ACT.OVERDRIVE, 0, 0); return; }
    if (e.key === "q" || e.key === "Q") {
      if (this.selectedUnitCol >= 0) {
        const right = this.selectedUnitCol + 1;
        const left = this.selectedUnitCol - 1;
        if (right < 5 && !s.pLane[right].present) this._step(ACT.MOVE_UNIT, this.selectedUnitCol, right);
        else if (left >= 0 && !s.pLane[left].present) this._step(ACT.MOVE_UNIT, this.selectedUnitCol, left);
        this._clearSelection();
      }
      return;
    }
    if (e.key === "ArrowLeft" && this.selectedHand >= 0) { this.pushDirPref = 1; this.lastPreviewKey = ""; return; }
    if (e.key === "ArrowRight" && this.selectedHand >= 0) { this.pushDirPref = 2; this.lastPreviewKey = ""; return; }
    if (e.key >= "1" && e.key <= "8") {
      const idx = Number(e.key) - 1;
      if (idx < s.handLen) {
        const meta = CARD_META[s.hand[idx].kind];
        if (meta && s.ap >= meta.cost) {
          this._clearSelection();
          this.selectedHand = idx;
        }
      }
    }
  }

  _loop(ts) {
    const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;

    if (this.ex && this.handle) {
      this.ex.hs_tick(this.handle, Math.round(dt * 1000));
      if (this.replayMode) {
        this.replayTimer -= dt;
        if (this.replayTimer <= 0) {
          if (this.replayIdx < this.replayLen) {
            this.ex.hs_replay_step(this.handle, this.replayIdx);
            this._flushEvents();
            this.replayIdx += 1;
            this.replayTimer = 0.36;
          } else {
            this.replayMode = false;
          }
          this._syncUI();
        }
      } else if (this.snap && this.snap.phase === 2) {
        this.aiTimer -= dt;
        if (this.aiTimer <= 0) {
          this._step(ACT.AI_STEP, 0, 0);
          this.aiTimer = 0.42;
        }
      } else {
        this.aiTimer = 0.32;
      }
      this._refreshSnap(true);
    }

    for (let i = this.floats.length - 1; i >= 0; i--) {
      this.floats[i].y -= dt * 42;
      this.floats[i].life -= dt;
      if (this.floats[i].life <= 0) this.floats.splice(i, 1);
    }

    this._render();
    this.rafId = requestAnimationFrame((t) => this._loop(t));
  }

  _render() {
    const ctx = this.ctx;
    const s = this.snap;
    if (!s) return;
    this.pushBtnRects = [];

    ctx.save();
    ctx.translate(s.fx.shakeX, s.fx.shakeY);

    // 1. Background bunker art + living fluorescent flicker / orange alarm lamp / drifting bio mist.
    ctx.fillStyle = PAL.void;
    ctx.fillRect(-20, -20, W + 40, H + 40);
    if (this.assets.bg_bunker) {
      ctx.drawImage(this.assets.bg_bunker, 0, 0, W, H);
    }
    const dimAlpha = 0.56 + (1.0 - s.fx.flicker) * 0.16;
    ctx.fillStyle = `rgba(6, 9, 8, ${dimAlpha.toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);

    // Left overhead emergency lamp glow synced to WASM flicker!
    const alarmPow = (s.noise >= 7 ? 0.24 : 0.10) * s.fx.flicker;
    const lamp = ctx.createRadialGradient(140, 120, 10, 140, 180, 420);
    lamp.addColorStop(0, `rgba(217, 110, 32, ${alarmPow.toFixed(3)})`);
    lamp.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = lamp;
    ctx.fillRect(0, 0, W, H);

    // Subtle drifting biohazard ventilation fog driven by WASM fogOffset!
    const fogX = ((s.fx.fogOffset * 0.9) % W) - W;
    const fog = ctx.createLinearGradient(fogX, 0, fogX + W, 0);
    fog.addColorStop(0, "rgba(127, 163, 53, 0)");
    fog.addColorStop(0.5, s.noise >= 7 ? "rgba(180, 56, 40, 0.08)" : "rgba(127, 163, 53, 0.06)");
    fog.addColorStop(1, "rgba(127, 163, 53, 0)");
    ctx.fillStyle = fog;
    ctx.fillRect(0, 155, W, 190);

    // Directional tactical vignette
    const vig = ctx.createRadialGradient(W * 0.5, H * 0.45, 290, W * 0.5, H * 0.5, 820);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(3,5,4,0.68)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    // 2. Top diegetic Noise/Alarm telemetry bar (y: 8..36)
    this._drawNoiseBar(ctx, s);

    // 3. Boss CRT Monitor, Drop Marker & Breach Meter (y: 44..152)
    this._drawTopRow(ctx, s);

    // 4. Fixed 2×5 Corridor lanes + Hazard Strip
    this._drawCorridor(ctx, s);

    // 5. Left Flank: SKANER / LOG (over clipboard zone)
    this._drawScannerLog(ctx, s);

    // 6. Right Flank: Quick chem card + End Turn industrial switch + Deck/Grave
    this._drawRightFlank(ctx, s);

    // 7. Bottom-Left: DOWÓDCA console (bespoke tactical helmet, PROTOKÓŁ [H], 2×5 LED AP rail)
    this._drawCommanderConsole(ctx, s);

    // 8. Bottom Center-Right: Rectangular cut-corner dossier hand
    this._drawHand(ctx, s);

    // 9. Particle.SoA layer (sparks, fire, bio aerosol, shockwave rings!)
    this._drawParticles(ctx, s.particles);

    // 10. Tactical Bézier crosshair reticle when targeting
    this._drawTargetingReticle(ctx, s);

    // 11. Floating numbers at exact column/hero coordinates
    for (const fl of this.floats) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, fl.life));
      ctx.font = `800 24px ${FONTS.mono}`;
      ctx.textAlign = "center";
      ctx.fillStyle = "#060807";
      ctx.fillText(fl.text, fl.x + 2, fl.y + 2);
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, fl.x, fl.y);
      ctx.restore();
    }

    // 12. Subtle phase stamp (confined to hazard strip — NEVER obscures cards!)
    if (s.fx.bannerTimer > 0 && s.phase !== 0) {
      const a = Math.min(1, s.fx.bannerTimer * 2.2);
      ctx.save();
      ctx.globalAlpha = a;
      const bTxt = s.fx.bannerKind === 3 ? "ALARM 10 · WYŁOM KWARANTANNY" :
        s.fx.bannerKind === 2 ? "RUCH SKAŻENIA" :
        s.fx.bannerKind === 1 ? "TWOJA KOLEJ · WYDAJ ROZKAZY" :
        s.fx.bannerKind === 4 ? "SEKTOR OCZYSZCZONY" : "SEKTOR UTRACONY";
      const bc = s.fx.bannerKind === 3 || s.fx.bannerKind === 2 ? PAL.bloodFlash : PAL.hazard;
      chamfer(ctx, 410, HAZARD_Y - 1, 460, 28, 6);
      ctx.fillStyle = "rgba(10,12,11,0.94)";
      ctx.fill();
      ctx.strokeStyle = bc;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.font = `800 14px ${FONTS.display}`;
      ctx.textAlign = "center";
      ctx.fillStyle = bc;
      ctx.fillText(bTxt, 640, HAZARD_Y + 18);
      ctx.restore();
    }

    // 13. Full-screen flash overlay
    if (s.fx.flashAlpha > 0.01) {
      const fc = s.fx.flashKind === 1 ? `rgba(196,46,41,${s.fx.flashAlpha * 0.4})` :
        s.fx.flashKind === 4 ? `rgba(94,194,159,${s.fx.flashAlpha * 0.25})` :
        `rgba(217,156,38,${s.fx.flashAlpha * 0.22})`;
      ctx.fillStyle = fc;
      ctx.fillRect(0, 0, W, H);
    }

    ctx.restore();
  }

  _drawNoiseBar(ctx, s) {
    chamfer(ctx, 274, 8, 732, 30, 5);
    ctx.fillStyle = "rgba(14,18,16,0.92)";
    ctx.fill();
    ctx.strokeStyle = s.noise >= 7 ? PAL.blood : PAL.edge;
    ctx.lineWidth = 1;
    ctx.stroke();

    const status = s.noise >= 7 ? "ALARM (+1 ATK)" : s.noise >= 4 ? "UWAGA (+1 SPORE)" : "CISZA (-2 / TURA)";
    const sc = s.noise >= 7 ? PAL.bloodFlash : s.noise >= 4 ? PAL.hazard : PAL.serum;
    ctx.font = `700 12px ${FONTS.mono}`;
    ctx.textAlign = "left";
    ctx.fillStyle = PAL.muted;
    ctx.fillText("HAŁAS", 290, 27);

    const previewAdd = s.preview.valid ? Math.max(0, s.preview.noiseDelta) : 0;
    const bx = 342;
    for (let i = 0; i < 10; i++) {
      const sx = bx + i * 28;
      const lit = i < s.noise;
      const willLit = !lit && i < s.noise + previewAdd;
      const baseCol = i >= 7 ? PAL.blood : i >= 4 ? PAL.hazard : PAL.bio;
      ctx.fillStyle = lit ? baseCol : willLit ? "rgba(255,91,74,0.45)" : "#1b211d";
      ctx.fillRect(sx, 15, 22, 15);
      if (willLit && Math.floor(s.fx.time * 8) % 2 === 0) {
        ctx.strokeStyle = PAL.bloodFlash;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(sx, 15, 22, 15);
      }
    }

    ctx.textAlign = "right";
    ctx.fillStyle = sc;
    const addTxt = previewAdd > 0 ? `  [+${previewAdd}]` : s.preview.valid && s.preview.noiseDelta < 0 ? `  [${s.preview.noiseDelta}]` : "";
    ctx.fillText(`${s.noise}/10 · ${status}${addTxt}`, 992, 27);
  }

  _drawTopRow(ctx, s) {
    // Left: Incoming drop telemetry box
    chamfer(ctx, 24, 46, 232, 106, 8);
    ctx.fillStyle = "rgba(18,22,19,0.92)";
    ctx.fill();
    ctx.strokeStyle = PAL.edgeHi;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const dropMeta = CARD_META[s.nextDropKind] ?? CARD_META[12];
    ctx.font = `700 11px ${FONTS.mono}`;
    ctx.textAlign = "left";
    ctx.fillStyle = PAL.hazard;
    ctx.fillText(`NASTĘPNY ZRZUT · KOL. ${s.nextDropCol + 1}`, 38, 66);
    if (this.assets[dropMeta.art]) {
      ctx.save();
      chamfer(ctx, 38, 76, 88, 60, 4);
      ctx.clip();
      ctx.drawImage(this.assets[dropMeta.art], 38, 76, 88, 60);
      ctx.restore();
      ctx.strokeStyle = PAL.bio;
      ctx.lineWidth = 1;
      ctx.strokeRect(38, 76, 88, 60);
    }
    ctx.font = `700 13px ${FONTS.display}`;
    ctx.fillStyle = PAL.text;
    wrapText(ctx, dropMeta.name, 136, 94, 110, 15, 2);
    ctx.font = `600 11px ${FONTS.mono}`;
    ctx.fillStyle = PAL.bio;
    ctx.fillText(`ATK ${dropMeta.atk}  HP ${dropMeta.hp}`, 136, 130);

    // Center: Pacjent Zero CRT Thermal Monitor with live EKG!
    const mx = 274;
    const my = 46;
    const mw = 732;
    const mh = 106;
    chamfer(ctx, mx, my, mw, mh, 10);
    ctx.fillStyle = "#101613";
    ctx.fill();
    ctx.strokeStyle = s.eHp <= 12 ? PAL.bloodFlash : PAL.bio;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Thermal boss portrait (rectangular, ZERO ellipse!)
    const px = mx + 14;
    const py = my + 12 + Math.round(s.fx.enemyBob * 0.25);
    ctx.save();
    chamfer(ctx, px, my + 12, 128, 82, 5);
    ctx.clip();
    if (this.assets.enemy_patient_zero) {
      ctx.drawImage(this.assets.enemy_patient_zero, px, py - 8, 128, 102);
    }
    ctx.fillStyle = "rgba(75, 112, 32, 0.24)";
    ctx.fillRect(px, my + 12, 128, 82);
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    for (let sy = my + 14; sy < my + 94; sy += 4) ctx.fillRect(px, sy, 128, 1);
    ctx.restore();
    ctx.strokeStyle = PAL.edgeHi;
    ctx.lineWidth = 1;
    ctx.strokeRect(px, my + 12, 128, 82);

    // Name, 30-seg HP bar & preview boss damage
    ctx.textAlign = "left";
    ctx.font = `800 22px ${FONTS.display}`;
    ctx.fillStyle = PAL.text;
    ctx.fillText("PACJENT ZERO", mx + 158, my + 34);
    const bossTitleW = ctx.measureText("PACJENT ZERO").width;
    ctx.font = `700 12px ${FONTS.mono}`;
    ctx.fillStyle = PAL.bio;
    ctx.fillText(s.avatarSpawned ? "AWATAR AKTYWNY" : "FAZA I · RDZEŃ", mx + 158 + bossTitleW + 16, my + 33);

    const bossPrevDmg = s.preview.valid ? Math.max(0, s.preview.bossDmg) : 0;
    ctx.textAlign = "right";
    ctx.font = `800 20px ${FONTS.mono}`;
    ctx.fillStyle = PAL.bloodFlash;
    ctx.fillText(`${s.eHp}/30 HP${bossPrevDmg > 0 ? `  [-${bossPrevDmg}]` : ""}`, mx + mw - 18, my + 34);

    // 30-segment HP bar
    const hbx = mx + 158;
    const hby = my + 44;
    const segW = 14.2;
    for (let i = 0; i < 30; i++) {
      const sx = hbx + i * (segW + 4.0);
      const alive = i < s.eHp;
      const previewLoss = alive && i >= s.eHp - bossPrevDmg;
      ctx.fillStyle = previewLoss ? PAL.hazard : alive ? PAL.blood : "#1e2420";
      ctx.fillRect(sx, hby, segW, 14);
    }

    // Live scrolling EKG waveform accelerated by noise!
    const ekx = mx + 158;
    const eky = my + 82;
    const ekw = 550;
    ctx.strokeStyle = "rgba(127, 163, 53, 0.25)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ekx, eky);
    ctx.lineTo(ekx + ekw, eky);
    ctx.stroke();

    const bpm = s.noise >= 7 ? 3.8 : s.noise >= 4 ? 2.4 : 1.5;
    ctx.strokeStyle = s.noise >= 7 ? PAL.bloodFlash : PAL.bio;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= ekw; i += 5) {
      const t = ((i / 110) - s.fx.time * bpm) % 1;
      const u = t < 0 ? t + 1 : t;
      let dy = 0;
      if (u > 0.10 && u < 0.16) dy = -5;
      else if (u >= 0.42 && u < 0.45) dy = 6;
      else if (u >= 0.45 && u < 0.49) dy = -20;
      else if (u >= 0.49 && u < 0.54) dy = 11;
      else if (u >= 0.62 && u < 0.72) dy = -6;
      const yy = eky + dy * (s.eHp > 0 ? 1 : 0);
      if (i === 0) ctx.moveTo(ekx + i, yy);
      else ctx.lineTo(ekx + i, yy);
    }
    ctx.stroke();

    // Right: Breach gauge & thresholds
    chamfer(ctx, 1024, 46, 232, 106, 8);
    ctx.fillStyle = "rgba(18,22,19,0.92)";
    ctx.fill();
    ctx.strokeStyle = s.breach >= 7 ? PAL.blood : PAL.edgeHi;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.font = `700 11px ${FONTS.mono}`;
    ctx.fillStyle = PAL.hazard;
    ctx.fillText("LICZNIK WYŁOMU", 1040, 66);
    ctx.font = `800 22px ${FONTS.mono}`;
    ctx.fillStyle = s.breach >= 7 ? PAL.bloodFlash : PAL.text;
    ctx.fillText(`${s.breach}/10`, 1040, 94);
    ctx.font = `500 11px ${FONTS.sans}`;
    ctx.fillStyle = PAL.muted;
    ctx.fillText("Pusta kolumna = atak w Dowódcę", 1040, 118);
    ctx.fillText("Hałas 10 = Awatar Zero + 2 obr.", 1040, 136);
  }

  _drawCorridor(ctx, s) {
    for (let c = 0; c < 5; c++) {
      const x = colX(c);
      const th = s.tiles[c];
      const eu = s.eLane[c];
      const pu = s.pLane[c];
      const chainHit = s.preview.valid && ((s.preview.chainMask & (1 << c)) !== 0);
      const willKill = s.preview.valid && ((s.preview.killMask & (1 << c)) !== 0);
      const willSilence = s.preview.valid && ((s.preview.silenceMask & (1 << c)) !== 0);
      const prevDmg = s.preview.valid ? s.preview.dmg[c] : 0;

      // Enemy lane clamp
      const isEnemyTarget = this.hoverSlot?.col === c && (this.selectedHand >= 0 || this.selectedUnitCol === c);
      chamfer(ctx, x, E_ROW_Y, COL_W, ROW_H, 8);
      ctx.fillStyle = eu.present ? "#1c2019" : "rgba(18,22,19,0.52)";
      ctx.fill();
      ctx.strokeStyle = isEnemyTarget || chainHit ? PAL.hazard : eu.present ? "#5b6944" : PAL.edge;
      ctx.lineWidth = isEnemyTarget || chainHit ? 2.4 : 1.2;
      ctx.stroke();

      if (eu.present) {
        this._drawUnit(ctx, eu, x, E_ROW_Y, true, s.fx.enemyBob, willSilence, prevDmg, willKill, chainHit);
      } else {
        ctx.font = `600 11px ${FONTS.mono}`;
        ctx.textAlign = "center";
        ctx.fillStyle = PAL.dim;
        ctx.fillText(`KOL. ${c + 1}`, x + COL_W * 0.5, E_ROW_CY + 4);
        if (s.nextDropCol === c) {
          ctx.strokeStyle = "rgba(127,163,53,0.65)";
          ctx.setLineDash([5, 4]);
          ctx.strokeRect(x + 14, E_ROW_Y + 18, COL_W - 28, ROW_H - 36);
          ctx.setLineDash([]);
          ctx.fillStyle = PAL.bio;
          ctx.fillText("▼ ZRZUT", x + COL_W * 0.5, E_ROW_CY + 24);
        }
      }

      // Push arrow preview if shotgun targeting this column!
      if (s.preview.valid && s.preview.pushFrom === c && s.preview.pushTo !== 255) {
        const dirTxt = s.preview.pushTo === 254 ? "ŚCIANA +2!" : s.preview.pushTo > c ? "→ ODRZUT" : "← ODRZUT";
        ctx.font = `700 11px ${FONTS.mono}`;
        ctx.textAlign = "center";
        ctx.fillStyle = PAL.hazard;
        ctx.fillText(dirTxt, x + COL_W * 0.5, E_ROW_Y - 4);
      }

      // Hazard chemistry strip (BIO × FIRE)
      chamfer(ctx, x, HAZARD_Y, COL_W, HAZARD_H, 4);
      ctx.fillStyle = chainHit ? "rgba(217,156,38,0.28)" : th.fire > 0 ? "rgba(196,46,41,0.26)" : th.bio > 0 ? "rgba(127,163,53,0.24)" : "rgba(14,18,16,0.85)";
      ctx.fill();
      ctx.strokeStyle = chainHit ? PAL.hazard : th.fire > 0 ? PAL.bloodFlash : th.bio > 0 ? PAL.bio : PAL.edge;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.font = `700 11px ${FONTS.mono}`;
      ctx.textAlign = "center";
      if (chainHit) {
        ctx.fillStyle = PAL.hazard;
        ctx.fillText(`ZAPŁON! ${prevDmg} OBR`, x + COL_W * 0.5, HAZARD_Y + 17);
      } else if (th.fire > 0) {
        ctx.fillStyle = PAL.bloodFlash;
        ctx.fillText(`OGIEŃ ×${th.fire}`, x + COL_W * 0.5, HAZARD_Y + 17);
      } else if (th.bio > 0) {
        ctx.fillStyle = PAL.bio;
        ctx.fillText(`BIO ×${th.bio}`, x + COL_W * 0.5, HAZARD_Y + 17);
      } else {
        ctx.fillStyle = PAL.dim;
        ctx.fillText(`K${c + 1} CZYSTA`, x + COL_W * 0.5, HAZARD_Y + 17);
      }

      // Player defense lane clamp
      const moveValid = this.selectedUnitCol >= 0 && !pu.present && Math.abs(c - this.selectedUnitCol) === 1 && !s.pLane[this.selectedUnitCol].moved && s.ap >= 1;
      const isPlayerTarget = (this.hoverSlot?.col === c && (this.selectedHand >= 0 || this.protocolMode)) || this.selectedUnitCol === c;
      chamfer(ctx, x, P_ROW_Y, COL_W, ROW_H, 8);
      ctx.fillStyle = pu.present ? "#171f1d" : moveValid ? "rgba(201,217,85,0.12)" : "rgba(15,19,17,0.56)";
      ctx.fill();
      ctx.strokeStyle = isPlayerTarget ? PAL.hazard : moveValid ? PAL.ap : pu.canAct ? PAL.ap : PAL.edgeHi;
      ctx.lineWidth = isPlayerTarget || pu.canAct || moveValid ? 2.2 : 1.2;
      ctx.stroke();

      if (pu.present) {
        this._drawUnit(ctx, pu, x, P_ROW_Y, false, 0, false, 0, false, false);
      } else {
        ctx.font = `600 11px ${FONTS.mono}`;
        ctx.textAlign = "center";
        ctx.fillStyle = moveValid ? PAL.ap : PAL.dim;
        ctx.fillText(moveValid ? "RUCH [1 AP]" : "PUSTA LINIA", x + COL_W * 0.5, P_ROW_CY + 4);
      }
    }
  }

  _drawUnit(ctx, u, x, y, isEnemy, bob, willSilence, prevDmg, willKill, chainHit) {
    const meta = CARD_META[u.kind] ?? CARD_META[0];
    const artY = y + 22;
    const artH = 68;

    if (u.isBarrier) {
      drawHatch(ctx, x + 8, y + 10, COL_W - 16, ROW_H - 36, "rgba(217,156,38,0.28)", 12);
      ctx.strokeStyle = PAL.armor;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 8, y + 10, COL_W - 16, ROW_H - 36);
      ctx.font = `800 12px ${FONTS.display}`;
      ctx.textAlign = "center";
      ctx.fillStyle = PAL.text;
      ctx.fillText("BARIERA BSL-4", x + COL_W * 0.5, y + 54);
      ctx.font = `600 10px ${FONTS.mono}`;
      ctx.fillStyle = PAL.armor;
      ctx.fillText("OGNIOODPORNA", x + COL_W * 0.5, y + 73);
    } else {
      // Portrait frame (rectangular 16:10, ZERO oval!)
      ctx.save();
      chamfer(ctx, x + 7, artY, COL_W - 14, artH, 4);
      ctx.clip();
      const img = this.assets[meta.art];
      if (img) {
        const yOff = isEnemy ? Math.round(bob * 0.28) : 0;
        ctx.drawImage(img, x + 7, artY - 12 + yOff, COL_W - 14, artH + 24);
      }
      ctx.fillStyle = isEnemy ? "rgba(85,105,36,0.22)" : "rgba(42,95,85,0.22)";
      ctx.fillRect(x + 7, artY, COL_W - 14, artH);
      ctx.restore();
      ctx.strokeStyle = isEnemy ? PAL.bio : PAL.serum;
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 7, artY, COL_W - 14, artH);

      // Top nameplate
      ctx.font = `700 11px ${FONTS.display}`;
      ctx.textAlign = "center";
      ctx.fillStyle = PAL.text;
      const shortName = meta.shortName ?? meta.name;
      ctx.fillText(shortName.length > 16 ? shortName.slice(0, 15) + "…" : shortName, x + COL_W * 0.5, y + 16);

      // Enemy intent badge OR player status tag
      if (isEnemy && u.intentKind > 0) {
        const itxt = u.intentKind === 3 ? "BIO+BUFF ↔" :
          u.intentKind === 4 ? `2×BAR ${u.intentDir < 0 ? "←" : "→"}` :
          u.intentKind === 2 ? `↓ ${u.intentVal} +BIO` : `↓ ${u.intentVal}`;
        ctx.fillStyle = "rgba(10,12,11,0.88)";
        ctx.fillRect(x + 10, y + 25, COL_W - 20, 17);
        ctx.font = `700 11px ${FONTS.mono}`;
        ctx.textAlign = "center";
        ctx.fillStyle = u.intentKind === 3 ? PAL.bio : PAL.hazard;
        ctx.fillText(itxt, x + COL_W * 0.5, y + 37);
      } else if (!isEnemy && !u.canAct) {
        drawHatch(ctx, x + 7, artY, COL_W - 14, artH, "rgba(10,12,11,0.42)", 10);
        ctx.fillStyle = "rgba(10,12,11,0.82)";
        ctx.fillRect(x + 18, y + 48, COL_W - 36, 17);
        ctx.font = `700 10px ${FONTS.mono}`;
        ctx.textAlign = "center";
        ctx.fillStyle = PAL.muted;
        ctx.fillText("ŁADOWANIE", x + COL_W * 0.5, y + 60);
      }

      if (willSilence || u.silenced) {
        ctx.fillStyle = "rgba(196,46,41,0.86)";
        ctx.fillRect(x + 12, y + 66, COL_W - 24, 16);
        ctx.font = `800 10px ${FONTS.mono}`;
        ctx.fillStyle = "#f7f3e8";
        ctx.fillText("✕ BEZ ODWETU", x + COL_W * 0.5, y + 78);
      }

      // Infection 3-segment meter for player units
      if (!isEnemy && u.infection > 0) {
        for (let k = 0; k < 3; k++) {
          ctx.fillStyle = k < u.infection ? PAL.bio : "#232a25";
          ctx.fillRect(x + 12 + k * 34, y + 83, 28, 5);
        }
      }
    }

    // Segmented HP bar (y + 93)
    const hpRatio = Math.max(0, Math.min(1, u.hp / Math.max(1, u.maxHp)));
    ctx.fillStyle = "#1f2421";
    ctx.fillRect(x + 8, y + 94, COL_W - 16, 7);
    ctx.fillStyle = hpRatio <= 0.4 ? PAL.bloodFlash : isEnemy ? PAL.bio : PAL.serum;
    ctx.fillRect(x + 8, y + 94, Math.round((COL_W - 16) * hpRatio), 7);

    // Bottom corner stat readouts (sharp steel squares — ZERO circles/gems!)
    ctx.fillStyle = "#111513";
    ctx.fillRect(x + 8, y + 106, 48, 22);
    ctx.strokeStyle = PAL.hazard;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(x + 8, y + 106, 48, 22);
    ctx.font = `800 12px ${FONTS.mono}`;
    ctx.textAlign = "center";
    ctx.fillStyle = PAL.hazard;
    ctx.fillText(u.isBarrier ? "ZAP" : `⚔${u.atk}`, x + 32, y + 121);

    ctx.fillStyle = "#111513";
    ctx.fillRect(x + COL_W - 56, y + 106, 48, 22);
    ctx.strokeStyle = u.hp < u.maxHp ? PAL.bloodFlash : PAL.text;
    ctx.strokeRect(x + COL_W - 56, y + 106, 48, 22);
    ctx.fillStyle = u.hp < u.maxHp ? PAL.bloodFlash : PAL.text;
    ctx.fillText(`${u.hp}/${u.maxHp}`, x + COL_W - 32, y + 121);

    if (u.armor > 0) {
      ctx.fillStyle = PAL.armor;
      ctx.fillRect(x + COL_W - 28, y + 4, 24, 17);
      ctx.font = `800 11px ${FONTS.mono}`;
      ctx.fillStyle = "#0a0c0b";
      ctx.fillText(`+${u.armor}`, x + COL_W - 16, y + 16);
    }

    if (prevDmg > 0 || chainHit) {
      ctx.fillStyle = willKill ? PAL.blood : "rgba(10,12,11,0.9)";
      ctx.fillRect(x + 12, y + 44, COL_W - 24, 22);
      ctx.strokeStyle = PAL.bloodFlash;
      ctx.strokeRect(x + 12, y + 44, COL_W - 24, 22);
      ctx.font = `800 12px ${FONTS.mono}`;
      ctx.fillStyle = "#fff5ee";
      ctx.fillText(willKill ? `-${prevDmg} ŚMIERĆ` : `-${prevDmg} OBR`, x + COL_W * 0.5, y + 59);
    }
  }

  _drawScannerLog(ctx, s) {
    const r = LEFT_PANEL;
    chamfer(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fillStyle = "rgba(17,21,19,0.94)";
    ctx.fill();
    ctx.strokeStyle = PAL.edgeHi;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Determine what to inspect in SKANER (hovered/selected card or hovered unit).
    let inspectKind = -1;
    let inspectHandIdx = -1;
    if (this.hoverHand >= 0 && s.hand[this.hoverHand]) {
      inspectKind = s.hand[this.hoverHand].kind;
      inspectHandIdx = this.hoverHand;
    } else if (this.selectedHand >= 0 && s.hand[this.selectedHand]) {
      inspectKind = s.hand[this.selectedHand].kind;
      inspectHandIdx = this.selectedHand;
    } else if (this.hoverSlot) {
      const u = this.hoverSlot.side === "enemy" ? s.eLane[this.hoverSlot.col] : s.pLane[this.hoverSlot.col];
      if (u.present) inspectKind = u.kind;
    }

    if (inspectKind >= 0 && CARD_META[inspectKind]) {
      const meta = CARD_META[inspectKind];
      const cat = CAT_INFO[meta.cat];
      ctx.textAlign = "left";
      ctx.font = `700 11px ${FONTS.mono}`;
      ctx.fillStyle = cat.color;
      ctx.fillText(`SKANER · ${cat.label}`, r.x + 12, r.y + 20);

      if (this.assets[meta.art]) {
        ctx.save();
        chamfer(ctx, r.x + 12, r.y + 28, r.w - 24, 118, 4);
        ctx.clip();
        ctx.drawImage(this.assets[meta.art], r.x + 12, r.y + 28, r.w - 24, 118);
        ctx.restore();
        ctx.strokeStyle = cat.color;
        ctx.strokeRect(r.x + 12, r.y + 28, r.w - 24, 118);
      }

      ctx.font = `800 18px ${FONTS.display}`;
      ctx.fillStyle = PAL.text;
      ctx.fillText(meta.name, r.x + 12, r.y + 168);

      ctx.font = `700 12px ${FONTS.mono}`;
      ctx.fillStyle = PAL.ap;
      ctx.fillText(`AP: ${meta.cost}`, r.x + 12, r.y + 188);
      ctx.fillStyle = meta.noise > 0 ? PAL.hazard : PAL.muted;
      ctx.fillText(`HAŁAS: +${meta.noise}`, r.x + 88, r.y + 188);

      ctx.font = `500 12px ${FONTS.sans}`;
      ctx.fillStyle = PAL.text;
      wrapText(ctx, meta.desc, r.x + 12, r.y + 210, r.w - 24, 16, 4);

      if (meta.push && inspectHandIdx >= 0) {
        const dirs = [{ dir: 1, lbl: "← LEWO" }, { dir: 0, lbl: "● AUTO" }, { dir: 2, lbl: "PRAWO →" }];
        dirs.forEach((d, idx) => {
          const bx = r.x + 12 + idx * 68;
          const by = r.y + 258;
          const rect = { x: bx, y: by, w: 64, h: 28, dir: d.dir };
          this.pushBtnRects.push(rect);
          ctx.fillStyle = this.pushDirPref === d.dir ? PAL.hazard : PAL.panelAlt;
          ctx.fillRect(bx, by, 64, 28);
          ctx.strokeStyle = PAL.edgeBright;
          ctx.strokeRect(bx, by, 64, 28);
          ctx.font = `700 10px ${FONTS.mono}`;
          ctx.textAlign = "center";
          ctx.fillStyle = this.pushDirPref === d.dir ? PAL.void : PAL.text;
          ctx.fillText(d.lbl, bx + 32, by + 18);
        });
      } else {
        // Contextual keyword glossary line
        const gKey = meta.desc.includes("BARIERA") ? "BARIERA" : meta.desc.includes("DESANT") ? "DESANT" : meta.desc.includes("ODWET") ? "ODWET" : "ZAPŁON";
        ctx.font = `500 11px ${FONTS.mono}`;
        ctx.fillStyle = PAL.muted;
        wrapText(ctx, `${gKey}: ${GLOSSARY[gKey]}`, r.x + 12, r.y + 266, r.w - 24, 14, 2);
      }
      return;
    }

    // Default: live 8-entry operational log ring from WASM!
    ctx.textAlign = "left";
    ctx.font = `700 12px ${FONTS.mono}`;
    ctx.fillStyle = PAL.hazard;
    ctx.fillText("LOG OPERACYJNY", r.x + 12, r.y + 22);
    ctx.fillStyle = PAL.edge;
    ctx.fillRect(r.x + 12, r.y + 28, r.w - 24, 1);

    const visible = s.logs.slice(-8).reverse();
    if (visible.length === 0) {
      ctx.font = `500 12px ${FONTS.sans}`;
      ctx.fillStyle = PAL.muted;
      wrapText(ctx, "Najedź na kartę lub jednostkę, aby otworzyć skaner efektów.", r.x + 12, r.y + 56, r.w - 24, 18, 4);
    } else {
      ctx.font = `500 11px ${FONTS.mono}`;
      visible.forEach((entry, i) => {
        ctx.fillStyle = i === 0 ? PAL.text : i < 3 ? PAL.muted : PAL.dim;
        wrapText(ctx, decodeLog(entry), r.x + 12, r.y + 48 + i * 30, r.w - 24, 13, 2);
      });
    }
  }

  _drawRightFlank(ctx, s) {
    // Quick chemistry & control cheat-card
    const ri = RIGHT_INFO;
    chamfer(ctx, ri.x, ri.y, ri.w, ri.h, 8);
    ctx.fillStyle = "rgba(17,21,19,0.92)";
    ctx.fill();
    ctx.strokeStyle = PAL.edge;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.font = `700 11px ${FONTS.mono}`;
    ctx.fillStyle = PAL.hazard;
    ctx.fillText("MATRYCA TAKTYCZNA", ri.x + 14, ri.y + 22);
    ctx.font = `500 12px ${FONTS.sans}`;
    ctx.fillStyle = PAL.text;
    ctx.fillText("Ogień + Bio = wybuch 2×", ri.x + 14, ri.y + 46);
    ctx.fillText("Cicha tura = −2 HAŁAS", ri.x + 14, ri.y + 68);
    ctx.fillText("Odrzut = +2 obr. kolizji", ri.x + 14, ri.y + 90);
    ctx.fillStyle = PAL.muted;
    ctx.fillText("[Q] Ruch · [O] Overdrive", ri.x + 14, ri.y + 114);

    // Industrial End Turn Switch (integrated inside Canvas!)
    const eb = END_TURN_BTN;
    const isPlayer = s.phase === 1 && !this.replayMode;
    const noAp = s.ap === 0;
    chamfer(ctx, eb.x, eb.y, eb.w, eb.h, 8);
    ctx.fillStyle = !isPlayer ? "#2d1414" : noAp ? "#3c4318" : "#272213";
    ctx.fill();
    ctx.strokeStyle = !isPlayer ? PAL.blood : noAp ? PAL.ap : PAL.hazard;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    if (isPlayer) drawHatch(ctx, eb.x, eb.y + eb.h - 10, eb.w, 10, "rgba(217,156,38,0.45)", 14);
    ctx.textAlign = "center";
    ctx.font = `800 20px ${FONTS.display}`;
    ctx.fillStyle = !isPlayer ? PAL.bloodFlash : noAp ? PAL.ap : PAL.hazard;
    ctx.fillText(isPlayer ? "ZAKOŃCZ TURĘ [E]" : s.phase === 2 ? "RUCH SKAŻENIA…" : "KONIEC PARTII", eb.x + eb.w * 0.5, eb.y + 38);
    ctx.font = `600 11px ${FONTS.mono}`;
    ctx.fillStyle = PAL.muted;
    ctx.fillText(isPlayer ? `REZERWA → +${Math.min(2, s.ap)} AP` : `TURA ${s.turn}`, eb.x + eb.w * 0.5, eb.y + 56);

    // Deck / Grave / Reserve counters
    const db = DECK_BOX;
    chamfer(ctx, db.x, db.y, db.w, db.h, 6);
    ctx.fillStyle = "rgba(17,21,19,0.92)";
    ctx.fill();
    ctx.strokeStyle = PAL.edgeHi;
    ctx.stroke();
    ctx.font = `700 12px ${FONTS.mono}`;
    ctx.textAlign = "left";
    ctx.fillStyle = PAL.text;
    ctx.fillText(`MAGAZYNEK: ${s.deckLen}`, db.x + 12, db.y + 22);
    ctx.fillStyle = PAL.muted;
    ctx.fillText(`STRATY: ${s.graveLen}`, db.x + 12, db.y + 40);
    ctx.textAlign = "right";
    ctx.fillStyle = PAL.ap;
    ctx.fillText(`REZ ${s.reserveAp}/2`, db.x + db.w - 12, db.y + 31);
  }

  _drawCommanderConsole(ctx, s) {
    const r = CMD_PANEL;
    chamfer(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.fillStyle = "rgba(16,20,18,0.95)";
    ctx.fill();
    ctx.strokeStyle = s.pHp <= 10 ? PAL.bloodFlash : PAL.edgeHi;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Bespoke tactical helmet/visor vector portrait (NO card_kevlar reuse!)
    const hx = r.x + 14;
    const hy = r.y + 14;
    ctx.fillStyle = "#121815";
    ctx.fillRect(hx, hy, 64, 68);
    ctx.strokeStyle = PAL.armor;
    ctx.strokeRect(hx, hy, 64, 68);
    ctx.strokeStyle = "rgba(111,142,145,0.22)";
    ctx.beginPath();
    ctx.moveTo(hx, hy + 34); ctx.lineTo(hx + 64, hy + 34);
    ctx.moveTo(hx + 32, hy); ctx.lineTo(hx + 32, hy + 68);
    ctx.stroke();
    ctx.fillStyle = "#2b3634";
    ctx.beginPath();
    ctx.moveTo(hx + 16, hy + 58); ctx.lineTo(hx + 18, hy + 24);
    ctx.lineTo(hx + 24, hy + 14); ctx.lineTo(hx + 40, hy + 14);
    ctx.lineTo(hx + 46, hy + 24); ctx.lineTo(hx + 48, hy + 58);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = PAL.ap;
    ctx.fillRect(hx + 21, hy + 29, 22, 7); // Glowing tactical visor!
    ctx.fillStyle = "#171c19";
    ctx.fillRect(hx + 26, hy + 42, 12, 12); // Respirator canister

    ctx.textAlign = "left";
    ctx.font = `800 18px ${FONTS.display}`;
    ctx.fillStyle = PAL.text;
    ctx.fillText("DOWÓDCA", r.x + 90, r.y + 32);
    ctx.font = `800 18px ${FONTS.mono}`;
    ctx.fillStyle = s.pHp <= 10 ? PAL.bloodFlash : PAL.serum;
    ctx.fillText(`${s.pHp}/30 HP`, r.x + 90, r.y + 56);
    ctx.font = `700 12px ${FONTS.mono}`;
    ctx.fillStyle = PAL.armor;
    ctx.fillText(`PANC: ${s.pArmor}`, r.x + 90, r.y + 76);

    // PROTOKÓŁ [H] button
    const pb = PROTOCOL_BTN;
    const pReady = s.phase === 1 && !s.protocolUsed && s.ap >= 2;
    chamfer(ctx, pb.x, pb.y, pb.w, pb.h, 5);
    ctx.fillStyle = this.protocolMode ? PAL.hazard : pReady ? "#1f2a24" : "#141815";
    ctx.fill();
    ctx.strokeStyle = this.protocolMode ? PAL.hazard : pReady ? PAL.armor : PAL.edge;
    ctx.lineWidth = this.protocolMode ? 2 : 1.2;
    ctx.stroke();
    ctx.font = `700 12px ${FONTS.mono}`;
    ctx.textAlign = "center";
    ctx.fillStyle = this.protocolMode ? PAL.void : pReady ? PAL.text : PAL.dim;
    ctx.fillText(s.protocolUsed ? "PROTOKÓŁ [UŻYTO]" : "PROTOKÓŁ [H] · 2 AP", pb.x + pb.w * 0.5, pb.y + 21);

    // 2×5 LED ZASILANIE / AP rail (6..9 = clickable RED OVERDRIVE!)
    const rail = AP_RAIL;
    ctx.textAlign = "left";
    ctx.font = `700 10px ${FONTS.mono}`;
    ctx.fillStyle = PAL.ap;
    ctx.fillText(`ZASILANIE ${s.ap} AP`, rail.x, rail.y + 10);
    ctx.textAlign = "right";
    ctx.fillStyle = s.overload > 0 ? PAL.bloodFlash : PAL.muted;
    ctx.fillText(`OVERDRIVE [O] ${s.overload}/4`, rail.x + rail.w, rail.y + 10);

    for (let i = 0; i < 10; i++) {
      const row = Math.floor(i / 5);
      const col = i % 5;
      const lx = rail.x + col * 41;
      const ly = rail.y + 18 + row * 24;
      const isOdSlot = i >= 6;
      const odIdx = i - 6;
      const odLit = isOdSlot && odIdx < s.overload;
      const lit = !isOdSlot && i < s.ap;
      const locked = !isOdSlot && i >= (4 - s.lockedAp) && i < 4;
      ctx.fillStyle = odLit ? PAL.bloodFlash : lit ? PAL.ap : locked ? "#2d1a1a" : isOdSlot ? "#331616" : "#1f2621";
      ctx.fillRect(lx, ly, 36, 18);
      ctx.strokeStyle = isOdSlot ? PAL.blood : lit ? PAL.ap : PAL.edgeHi;
      ctx.lineWidth = isOdSlot ? 1.4 : 1;
      ctx.strokeRect(lx, ly, 36, 18);
      ctx.font = `700 10px ${FONTS.mono}`;
      ctx.textAlign = "center";
      ctx.fillStyle = lit || odLit ? PAL.void : isOdSlot ? PAL.bloodFlash : PAL.dim;
      ctx.fillText(isOdSlot ? "+1" : locked ? "×" : `${i + 1}`, lx + 18, ly + 13);
    }
  }

  _drawHand(ctx, s) {
    this.handRects = [];
    const n = s.hand.length;
    if (n === 0) return;
    const availW = HAND_AREA.w - CARD_W;
    const step = n <= 1 ? 0 : Math.min(CARD_W + 10, availW / (n - 1));
    const totalW = CARD_W + step * (n - 1);
    const startX = HAND_AREA.x + (HAND_AREA.w - totalW) * 0.5;

    // Precompute hitboxes first; draw non-hovered cards, then hovered/selected ON TOP!
    for (let i = 0; i < n; i++) {
      const bx = startX + i * step;
      const active = i === this.selectedHand || i === this.hoverHand;
      const by = active ? 484 : 494;
      this.handRects.push({ i, x: bx, y: by, hit: { x: bx, y: by, w: CARD_W, h: CARD_H } });
    }

    const drawOrder = [];
    for (let i = 0; i < n; i++) if (i !== this.hoverHand && i !== this.selectedHand) drawOrder.push(i);
    if (this.selectedHand >= 0 && this.selectedHand < n) drawOrder.push(this.selectedHand);
    if (this.hoverHand >= 0 && this.hoverHand < n && this.hoverHand !== this.selectedHand) drawOrder.push(this.hoverHand);

    for (const i of drawOrder) {
      const c = s.hand[i];
      const meta = CARD_META[c.kind] ?? CARD_META[0];
      const cat = CAT_INFO[meta.cat];
      const hr = this.handRects[i];
      const playable = s.phase === 1 && s.ap >= meta.cost;
      const isSelected = i === this.selectedHand;
      const isHovered = i === this.hoverHand;

      ctx.save();
      chamfer(ctx, hr.x, hr.y, CARD_W, CARD_H, 8);
      ctx.fillStyle = isSelected ? "#262d25" : isHovered && playable ? "#222923" : PAL.panel;
      ctx.fill();
      ctx.strokeStyle = isSelected ? PAL.hazard : isHovered && playable ? PAL.ap : playable ? PAL.edgeBright : PAL.edge;
      ctx.lineWidth = isSelected ? 2.6 : isHovered && playable ? 2 : 1.2;
      ctx.stroke();

      // Category left stripe
      ctx.fillStyle = playable ? cat.color : PAL.dim;
      ctx.fillRect(hr.x, hr.y + 8, 5, CARD_H - 16);

      // Header: AP cell + Noise indicator
      ctx.fillStyle = playable ? PAL.ap : "#2b302c";
      ctx.fillRect(hr.x + 10, hr.y + 8, 26, 22);
      ctx.font = `800 13px ${FONTS.mono}`;
      ctx.textAlign = "center";
      ctx.fillStyle = playable ? PAL.void : PAL.dim;
      ctx.fillText(`${meta.cost}`, hr.x + 23, hr.y + 24);

      ctx.textAlign = "right";
      ctx.font = `700 10px ${FONTS.mono}`;
      ctx.fillStyle = meta.noise > 0 ? PAL.hazard : PAL.muted;
      ctx.fillText(meta.noise > 0 ? `H+${meta.noise}` : `[${i + 1}]`, hr.x + CARD_W - 8, hr.y + 23);

      // 16:10 art window (rectangular!)
      if (this.assets[meta.art]) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(hr.x + 10, hr.y + 34, CARD_W - 18, 68);
        ctx.clip();
        ctx.drawImage(this.assets[meta.art], hr.x + 10, hr.y + 34, CARD_W - 18, 68);
        if (meta.cat === "unit") {
          ctx.fillStyle = "rgba(94,194,159,0.22)";
          ctx.fillRect(hr.x + 10, hr.y + 34, CARD_W - 18, 68);
        }
        ctx.restore();
      }
      ctx.strokeStyle = PAL.edgeHi;
      ctx.strokeRect(hr.x + 10, hr.y + 34, CARD_W - 18, 68);

      // Title + Category
      ctx.textAlign = "left";
      ctx.font = `800 13px ${FONTS.display}`;
      ctx.fillStyle = playable ? PAL.text : PAL.muted;
      wrapText(ctx, meta.name, hr.x + 10, hr.y + 118, CARD_W - 18, 13, 1);

      ctx.font = `700 10px ${FONTS.mono}`;
      ctx.fillStyle = playable ? cat.color : PAL.dim;
      ctx.fillText(meta.cat === "unit" ? `ODDZIAŁ · ${meta.atk}/${meta.hp}` : cat.label, hr.x + 10, hr.y + 132);

      // Description (readable 11px!)
      ctx.font = `500 11px ${FONTS.sans}`;
      ctx.fillStyle = playable ? PAL.text : PAL.muted;
      wrapText(ctx, meta.shortDesc ?? meta.desc, hr.x + 10, hr.y + 148, CARD_W - 18, 13.5, 3);

      // Unplayable diagonal veil so playable dossiers always dominate!
      if (!playable && s.phase === 1) {
        drawHatch(ctx, hr.x, hr.y, CARD_W, CARD_H, "rgba(10,12,11,0.45)", 12);
        ctx.fillStyle = "rgba(10,12,11,0.82)";
        ctx.fillRect(hr.x + 22, hr.y + 58, CARD_W - 44, 20);
        ctx.font = `700 10px ${FONTS.mono}`;
        ctx.textAlign = "center";
        ctx.fillStyle = PAL.bloodFlash;
        ctx.fillText("BRAK AP", hr.x + CARD_W * 0.5, hr.y + 72);
      }
      ctx.restore();
    }
  }

  _drawParticles(ctx, particles) {
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
      if (p.kind === 8) {
        // Shockwave ring!
        ctx.strokeStyle = PAL.hazard;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 2.2, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.kind === 1 ? PAL.ap :
          p.kind === 3 ? PAL.bloodFlash :
          p.kind === 4 ? PAL.hazard :
          p.kind === 5 ? PAL.armor :
          p.kind === 6 ? PAL.bio :
          p.kind === 7 ? PAL.serum : "#a8b2a5";
        ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
      }
      ctx.restore();
    }
  }

  _drawTargetingReticle(ctx, s) {
    if (s.phase !== 1) return;
    let sx = 0;
    let sy = 0;
    if (this.selectedHand >= 0 && this.handRects[this.selectedHand]) {
      const hr = this.handRects[this.selectedHand];
      sx = hr.x + CARD_W * 0.5;
      sy = hr.y + 10;
    } else if (this.protocolMode) {
      sx = PROTOCOL_BTN.x + PROTOCOL_BTN.w * 0.5;
      sy = PROTOCOL_BTN.y + 8;
    } else if (this.selectedUnitCol >= 0) {
      sx = colCx(this.selectedUnitCol);
      sy = P_ROW_Y + 12;
    } else {
      return;
    }
    const tx = this.pointer.x;
    const ty = this.pointer.y;
    if (tx < 0 || ty < 0) return;

    ctx.save();
    ctx.strokeStyle = PAL.hazard;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo((sx + tx) * 0.5, Math.min(sy, ty) - 65, tx, ty);
    ctx.stroke();

    // Crosshair reticle [ + ]
    ctx.strokeRect(tx - 11, ty - 11, 22, 22);
    ctx.beginPath();
    ctx.moveTo(tx - 16, ty); ctx.lineTo(tx - 6, ty);
    ctx.moveTo(tx + 6, ty); ctx.lineTo(tx + 16, ty);
    ctx.moveTo(tx, ty - 16); ctx.lineTo(tx, ty - 6);
    ctx.moveTo(tx, ty + 6); ctx.lineTo(tx, ty + 16);
    ctx.stroke();
    ctx.restore();
  }
}

window.addEventListener("DOMContentLoaded", () => {
  const host = new Bsl4Host();
  host.init().catch((err) => {
    const el = document.getElementById("info-wasm");
    if (el) el.textContent = `BŁĄD WASM: ${err.message}`;
    console.error(err);
  });
});
