// Pure ES module Level Editor for blood-engine ("BLVL" v1 wire-compatible with engine/src/level_fmt.blood).
// Zero bundlers, zero external dependencies.

export const LEVEL_MAGIC = 0x424c564c; // "BLVL"
export const LEVEL_VERSION = 1;
export const MAP_W = 32;
export const MAP_H = 18;
export const TILE_SIZE = 48;
export const CELL_PX = 30; // 32*30 = 960, 18*30 = 540

// Tile flags matching engine/src/tilemap.blood
export const TF_SOLID = 1;
export const TF_OPAQUE = 2;
export const TF_HAZARD = 4;
export const TF_TRIGGER = 8;

// Object kinds matching engine/src/level_fmt.blood
export const OBJ_PLAYER = 1;
export const OBJ_EXIT = 2;
export const OBJ_CRATE = 3;
export const OBJ_ORB = 4;
export const OBJ_ENEMY_SPAWN = 5;
export const OBJ_TRIGGER = 6;
export const OBJ_TARGET = 7;

const FNV_OFFSET = 14695981039346656037n;
const FNV_PRIME = 1099511628211n;
const U64_MASK = 0xffffffffffffffffn;

function fnv1aFeedU32(h, x) {
  let v = x >>> 0;
  for (let s = 0; s < 4; s++) {
    h ^= BigInt((v >>> (s * 8)) & 0xff);
    h = (h * FNV_PRIME) & U64_MASK;
  }
  return h;
}

export function computeBlvlHash(words, width, height, tileSizeBits, objCount) {
  let h = FNV_OFFSET;
  h = fnv1aFeedU32(h, LEVEL_MAGIC);
  h = fnv1aFeedU32(h, LEVEL_VERSION);
  h = fnv1aFeedU32(h, width);
  h = fnv1aFeedU32(h, height);
  h = fnv1aFeedU32(h, tileSizeBits);
  h = fnv1aFeedU32(h, objCount);
  for (let i = 8; i < words.length; i++) {
    h = fnv1aFeedU32(h, words[i]);
  }
  return h;
}

function f32ToBits(v) {
  const buf = new ArrayBuffer(4);
  const dv = new DataView(buf);
  dv.setFloat32(0, Number.isFinite(v) ? v : 0, true);
  return dv.getUint32(0, true);
}

function bitsToF32(b) {
  const buf = new ArrayBuffer(4);
  const dv = new DataView(buf);
  dv.setUint32(0, b >>> 0, true);
  return dv.getFloat32(0, true);
}

export function encodeBlvl(width, height, tileSize, tiles, flags, objects) {
  const cellN = width * height;
  const objN = objects.length;
  const words = new Uint32Array(8 + cellN + objN * 6);
  const tsBits = f32ToBits(tileSize);
  words[0] = LEVEL_MAGIC;
  words[1] = LEVEL_VERSION;
  words[2] = width;
  words[3] = height;
  words[4] = tsBits;
  words[5] = objN;
  for (let i = 0; i < cellN; i++) {
    words[8 + i] = ((tiles[i] & 0x00ffffff) | ((flags[i] & 0xff) << 24)) >>> 0;
  }
  let off = 8 + cellN;
  for (const o of objects) {
    words[off++] = o.kind >>> 0;
    words[off++] = f32ToBits(o.x);
    words[off++] = f32ToBits(o.y);
    words[off++] = f32ToBits(o.w);
    words[off++] = f32ToBits(o.h);
    words[off++] = o.param >>> 0;
  }
  const digest = computeBlvlHash(words, width, height, tsBits, objN);
  words[6] = Number(digest & 0xffffffffn) >>> 0;
  words[7] = Number((digest >> 32n) & 0xffffffffn) >>> 0;

  const bytes = new Uint8Array(words.length * 4);
  const dv = new DataView(bytes.buffer);
  for (let i = 0; i < words.length; i++) {
    dv.setUint32(i * 4, words[i], true);
  }
  return { bytes, digest };
}

export function decodeBlvl(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 32 || (bytes.length % 4) !== 0) {
    return null;
  }
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const wc = bytes.length / 4;
  const words = new Uint32Array(wc);
  for (let i = 0; i < wc; i++) words[i] = dv.getUint32(i * 4, true);

  if (words[0] !== LEVEL_MAGIC || words[1] !== LEVEL_VERSION) return null;
  const width = words[2];
  const height = words[3];
  if (width === 0 || width > 128 || height === 0 || height > 128) return null;
  const tsBits = words[4];
  const tileSize = bitsToF32(tsBits);
  if (!Number.isFinite(tileSize) || tileSize < 1 || tileSize > 512) return null;
  const objN = words[5];
  if (objN > 512) return null;
  if (wc !== 8 + width * height + objN * 6) return null;

  const stored = BigInt(words[6]) | (BigInt(words[7]) << 32n);
  const actual = computeBlvlHash(words, width, height, tsBits, objN);
  if (stored !== actual) return null;

  const tiles = new Uint32Array(width * height);
  const flags = new Uint8Array(width * height);
  for (let i = 0; i < width * height; i++) {
    const packed = words[8 + i];
    tiles[i] = packed & 0x00ffffff;
    flags[i] = (packed >>> 24) & 0xff;
  }
  const objects = [];
  let off = 8 + width * height;
  for (let i = 0; i < objN; i++) {
    const o = {
      kind: words[off],
      x: bitsToF32(words[off + 1]),
      y: bitsToF32(words[off + 2]),
      w: bitsToF32(words[off + 3]),
      h: bitsToF32(words[off + 4]),
      param: words[off + 5],
    };
    off += 6;
    if (!Number.isFinite(o.x) || !Number.isFinite(o.y) || !Number.isFinite(o.w) || !Number.isFinite(o.h)) {
      return null;
    }
    objects.push(o);
  }
  return { width, height, tileSize, tiles, flags, objects, digest: actual };
}

/** Exact horizontal greedy merge mirroring engine/src/world_bake.blood */
export function computeGreedyBake(width, height, flags) {
  const boxes = [];
  for (let ty = 0; ty < height; ty++) {
    let tx = 0;
    while (tx < width) {
      if ((flags[ty * width + tx] & TF_SOLID) !== 0) {
        const startX = tx;
        while (tx < width && (flags[ty * width + tx] & TF_SOLID) !== 0) tx++;
        boxes.push({ x: startX, y: ty, w: tx - startX, h: 1 });
      } else {
        tx++;
      }
    }
  }
  return boxes;
}

const OBJ_META = {
  [OBJ_PLAYER]: { name: "OBJ_PLAYER", color: "#6cdba4", label: "P", w: 30, h: 44 },
  [OBJ_EXIT]: { name: "OBJ_EXIT", color: "#f2be6b", label: "E", w: 48, h: 48 },
  [OBJ_CRATE]: { name: "OBJ_CRATE", color: "#c28c4a", label: "C", w: 38, h: 38 },
  [OBJ_ORB]: { name: "OBJ_ORB", color: "#e8645a", label: "O", w: 36, h: 36 },
  [OBJ_ENEMY_SPAWN]: { name: "OBJ_ENEMY_SPAWN", color: "#d4423b", label: "Z", w: 36, h: 36 },
  [OBJ_TRIGGER]: { name: "OBJ_TRIGGER", color: "#e2a03f", label: "T", w: 48, h: 48 },
  [OBJ_TARGET]: { name: "OBJ_TARGET", color: "#ff968e", label: "X", w: 40, h: 40 },
};

if (typeof document !== "undefined" && document.getElementById("editor-canvas")) {
  const canvas = document.getElementById("editor-canvas");
  const ctx = canvas.getContext("2d");
  const statusEl = document.getElementById("editor-status");
  const coordsEl = document.getElementById("cursor-coords");
  const codeEl = document.getElementById("blood-code");
  const statSolid = document.getElementById("stat-solid");
  const statBaked = document.getElementById("stat-baked");
  const statObjs = document.getElementById("stat-objs");
  const statBytes = document.getElementById("stat-bytes");
  const statHash = document.getElementById("stat-hash");
  const btnBake = document.getElementById("btn-bake");
  const fileImport = document.getElementById("file-import");

  let tiles = new Uint32Array(MAP_W * MAP_H);
  let flags = new Uint8Array(MAP_W * MAP_H);
  let objects = [];
  let history = [];
  let activeTool = "solid";
  let showBake = true;
  let painting = false;
  let paintErase = false;
  let hoverCell = null;
  let lastCopyMsg = "";
  const copyTimers = new WeakMap();

  function setStatus(msg, isError = false) {
    statusEl.textContent = msg;
    statusEl.dataset.tone = isError ? "error" : "ok";
  }

  function pushUndo() {
    history.push({
      tiles: tiles.slice(),
      flags: flags.slice(),
      objects: objects.map((o) => ({ ...o })),
    });
    if (history.length > 32) history.shift();
  }

  function undo() {
    if (history.length === 0) {
      setStatus("Brak kroków do cofnięcia.");
      return;
    }
    const prev = history.pop();
    tiles = prev.tiles;
    flags = prev.flags;
    objects = prev.objects;
    refresh();
    setStatus("Cofnięto ostatnią zmianę.");
  }

  function loadPresetLab() {
    pushUndo();
    tiles.fill(0);
    flags.fill(0);
    objects = [];
    const setSolid = (x, y) => {
      tiles[y * MAP_W + x] = 1;
      flags[y * MAP_W + x] = TF_SOLID;
    };
    for (let x = 0; x < MAP_W; x++) { setSolid(x, 0); setSolid(x, MAP_H - 1); }
    for (let y = 1; y < MAP_H - 1; y++) { setSolid(0, y); setSolid(MAP_W - 1, y); }
    for (let x = 4; x < 10; x++) setSolid(x, 13);
    for (let x = 12; x < 19; x++) setSolid(x, 10);
    for (let x = 21; x < 27; x++) setSolid(x, 12);
    for (let x = 6; x < 11; x++) setSolid(x, 7);
    for (let x = 20; x < 25; x++) setSolid(x, 6);
    for (let y = 13; y < 17; y++) setSolid(15, y);

    objects.push(
      { kind: OBJ_PLAYER, x: 200, y: 730, w: 30, h: 44, param: 0 },
      { kind: OBJ_CRATE, x: 420, y: 760, w: 38, h: 38, param: 0 },
      { kind: OBJ_CRATE, x: 464, y: 760, w: 38, h: 38, param: 0 },
      { kind: OBJ_CRATE, x: 442, y: 718, w: 36, h: 36, param: 0 },
      { kind: OBJ_ORB, x: 640, y: 410, w: 36, h: 36, param: 0 },
      { kind: OBJ_TARGET, x: 1100, y: 230, w: 40, h: 40, param: 1 },
      { kind: OBJ_EXIT, x: 1416, y: 744, w: 48, h: 48, param: 0 },
    );
    const stats = refresh();
    setStatus(`Wczytano preset Arena Lab (${stats.solidCount} TF_SOLID → ${stats.bakedCount} static boxes).`);
  }

  function loadPresetBunker() {
    pushUndo();
    tiles.fill(0);
    flags.fill(0);
    objects = [];
    const set = (x, y, id, fl) => { tiles[y * MAP_W + x] = id; flags[y * MAP_W + x] = fl; };
    for (let x = 0; x < MAP_W; x++) { set(x, 0, 1, TF_SOLID | TF_OPAQUE); set(x, MAP_H - 1, 1, TF_SOLID | TF_OPAQUE); }
    for (let y = 1; y < MAP_H - 1; y++) { set(0, y, 1, TF_SOLID | TF_OPAQUE); set(MAP_W - 1, y, 1, TF_SOLID | TF_OPAQUE); }
    for (let y = 1; y < 12; y++) set(9, y, 1, TF_SOLID | TF_OPAQUE);
    for (let y = 6; y < MAP_H - 1; y++) set(21, y, 1, TF_SOLID | TF_OPAQUE);
    for (let x = 12; x < 18; x++) set(x, 12, 2, TF_HAZARD);
    for (let x = 13; x < 17; x++) set(x, 4, 2, TF_HAZARD);
    set(27, 4, 3, TF_TRIGGER);
    objects.push(
      { kind: OBJ_PLAYER, x: 192, y: 432, w: 30, h: 44, param: 0 },
      { kind: OBJ_ENEMY_SPAWN, x: 744, y: 408, w: 36, h: 36, param: 1 },
      { kind: OBJ_ENEMY_SPAWN, x: 1224, y: 552, w: 36, h: 36, param: 2 },
      { kind: OBJ_EXIT, x: 1320, y: 216, w: 48, h: 48, param: 1 },
    );
    refresh();
    setStatus("Wczytano preset Bunkier Kwasowy (kwas + trigger + spawnery).");
  }

  function clearGrid() {
    pushUndo();
    tiles.fill(0);
    flags.fill(0);
    objects = [];
    refresh();
    setStatus("Wyczyszczono siatkę poziomu.");
  }

  function selectTool(tool) {
    activeTool = tool;
    document.querySelectorAll(".ed-tool-btn").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.tool === tool));
    });
  }

  function generateBloodCode() {
    const lines = [
      "pub fn build_custom_level() -> engine.level_fmt.LevelData {",
      `    let lvl = engine.level_fmt.LevelData.new(${MAP_W}, ${MAP_H}, ${TILE_SIZE}.0)`,
    ];
    let tileCount = 0;
    for (let y = 0; y < MAP_H; y++) {
      let x = 0;
      while (x < MAP_W) {
        const fl = flags[y * MAP_W + x];
        const tid = tiles[y * MAP_W + x];
        if (fl === 0 && tid === 0) { x++; continue; }
        const start = x;
        while (x < MAP_W && flags[y * MAP_W + x] === fl && tiles[y * MAP_W + x] === tid) x++;
        const flName = fl === (TF_SOLID | TF_OPAQUE) ? "TF_SOLID | TF_OPAQUE"
          : fl === TF_SOLID ? "TF_SOLID"
          : fl === TF_HAZARD ? "TF_HAZARD"
          : fl === TF_TRIGGER ? "TF_TRIGGER"
          : String(fl);
        if (x - start > 1) {
          lines.push(`    for tx in ${start}..${x} { lvl.map.set_cell(tx.to_i32(), ${y}, ${tid}, engine.tilemap.${flName}) }`);
        } else {
          lines.push(`    lvl.map.set_cell(${start}, ${y}, ${tid}, engine.tilemap.${flName})`);
        }
        tileCount++;
        if (tileCount >= 28) { lines.push("    // ... (pełna mapa w pliku .blvl)"); break; }
      }
      if (tileCount >= 28) break;
    }
    for (const o of objects) {
      const m = OBJ_META[o.kind] || OBJ_META[OBJ_CRATE];
      lines.push(`    let _ = lvl.add_object(engine.level_fmt.LevelObject { kind: engine.level_fmt.${m.name}, x: ${o.x.toFixed(1)}, y: ${o.y.toFixed(1)}, w: ${o.w.toFixed(1)}, h: ${o.h.toFixed(1)}, param: ${o.param} })`);
    }
    lines.push("    lvl");
    lines.push("}");
    return lines.join("\n");
  }

  function render() {
    ctx.fillStyle = "#070b09";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Painted cells
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        const fl = flags[y * MAP_W + x];
        const px = x * CELL_PX;
        const py = y * CELL_PX;
        if ((fl & TF_SOLID) !== 0) {
          ctx.fillStyle = (fl & TF_OPAQUE) !== 0 ? "#24352e" : "#2d4239";
          ctx.fillRect(px, py, CELL_PX, CELL_PX);
          ctx.fillStyle = "rgba(182, 224, 198, 0.08)";
          ctx.fillRect(px, py, CELL_PX, 3);
        } else if ((fl & TF_HAZARD) !== 0) {
          ctx.fillStyle = "rgba(75, 196, 138, 0.34)";
          ctx.fillRect(px, py, CELL_PX, CELL_PX);
          ctx.fillStyle = "#6cdba4";
          ctx.fillRect(px + 4, py + 12, CELL_PX - 8, 3);
        } else if ((fl & TF_TRIGGER) !== 0) {
          ctx.fillStyle = "rgba(226, 160, 63, 0.24)";
          ctx.fillRect(px, py, CELL_PX, CELL_PX);
          ctx.strokeStyle = "#e2a03f";
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 3.5, py + 3.5, CELL_PX - 7, CELL_PX - 7);
        }
      }
    }

    // Crisp tactical gridlines
    ctx.strokeStyle = "rgba(154, 184, 168, 0.09)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= MAP_W; x++) {
      ctx.moveTo(x * CELL_PX + 0.5, 0);
      ctx.lineTo(x * CELL_PX + 0.5, canvas.height);
    }
    for (let y = 0; y <= MAP_H; y++) {
      ctx.moveTo(0, y * CELL_PX + 0.5);
      ctx.lineTo(canvas.width, y * CELL_PX + 0.5);
    }
    ctx.stroke();

    // Greedy bake static collision boxes overlay
    if (showBake) {
      const boxes = computeGreedyBake(MAP_W, MAP_H, flags);
      ctx.save();
      ctx.strokeStyle = "rgba(226, 160, 63, 0.72)";
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 3]);
      for (const b of boxes) {
        ctx.strokeRect(b.x * CELL_PX + 1.5, b.y * CELL_PX + 1.5, b.w * CELL_PX - 3, b.h * CELL_PX - 3);
      }
      ctx.restore();
    }

    // Objects / spawners
    ctx.font = '700 12px "Kode Mono", ui-monospace, monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const o of objects) {
      const m = OBJ_META[o.kind] || OBJ_META[OBJ_CRATE];
      const cx = (o.x / TILE_SIZE) * CELL_PX;
      const cy = (o.y / TILE_SIZE) * CELL_PX;
      const rw = Math.max(18, (o.w / TILE_SIZE) * CELL_PX);
      const rh = Math.max(18, (o.h / TILE_SIZE) * CELL_PX);
      ctx.fillStyle = "rgba(8, 12, 10, 0.85)";
      ctx.fillRect(cx - rw * 0.5, cy - rh * 0.5, rw, rh);
      ctx.strokeStyle = m.color;
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - rw * 0.5, cy - rh * 0.5, rw, rh);
      ctx.fillStyle = m.color;
      ctx.fillText(m.label, cx, cy + 0.5);
    }

    // Hover cursor reticle
    if (hoverCell) {
      ctx.strokeStyle = "#ebe6d6";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(hoverCell.x * CELL_PX + 1, hoverCell.y * CELL_PX + 1, CELL_PX - 2, CELL_PX - 2);
    }
    ctx.textBaseline = "alphabetic";
  }

  function refresh() {
    let solidCount = 0;
    for (let i = 0; i < flags.length; i++) if ((flags[i] & TF_SOLID) !== 0) solidCount++;
    const boxes = computeGreedyBake(MAP_W, MAP_H, flags);
    const { bytes, digest } = encodeBlvl(MAP_W, MAP_H, TILE_SIZE, tiles, flags, objects);
    const savedPct = solidCount > 0 ? Math.round((1 - boxes.length / solidCount) * 100) : 0;

    statSolid.textContent = String(solidCount);
    statBaked.textContent = `${boxes.length} boxów (−${savedPct}%)`;
    statObjs.textContent = `${objects.length} / 512`;
    statBytes.textContent = `${bytes.length} B`;
    statHash.textContent = digest.toString(16).padStart(16, "0").slice(0, 12);
    codeEl.textContent = generateBloodCode();
    render();
    return { solidCount, bakedCount: boxes.length };
  }

  function cellFromEvent(e) {
    const r = canvas.getBoundingClientRect();
    const x = Math.floor((((e.clientX - r.left) / r.width) * canvas.width) / CELL_PX);
    const y = Math.floor((((e.clientY - r.top) / r.height) * canvas.height) / CELL_PX);
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return null;
    return { x, y };
  }

  function applyToolAt(cell, erase) {
    if (!cell) return;
    const idx = cell.y * MAP_W + cell.x;
    const wx = (cell.x + 0.5) * TILE_SIZE;
    const wy = (cell.y + 0.5) * TILE_SIZE;

    if (erase || activeTool === "empty") {
      tiles[idx] = 0;
      flags[idx] = 0;
      objects = objects.filter((o) => Math.hypot(o.x - wx, o.y - wy) > TILE_SIZE * 0.45);
    } else if (activeTool === "solid") {
      tiles[idx] = 1;
      flags[idx] = TF_SOLID;
    } else if (activeTool === "hazard") {
      tiles[idx] = 2;
      flags[idx] = TF_HAZARD;
    } else if (activeTool === "trigger") {
      tiles[idx] = 3;
      flags[idx] = TF_TRIGGER;
    } else {
      const kindMap = {
        player: OBJ_PLAYER, exit: OBJ_EXIT, crate: OBJ_CRATE, orb: OBJ_ORB, spawn: OBJ_ENEMY_SPAWN,
      };
      const kind = kindMap[activeTool];
      if (!kind) return;
      const meta = OBJ_META[kind];
      if (kind === OBJ_PLAYER || kind === OBJ_EXIT) {
        objects = objects.filter((o) => o.kind !== kind);
      } else {
        objects = objects.filter((o) => Math.hypot(o.x - wx, o.y - wy) > TILE_SIZE * 0.45);
      }
      if (objects.length < 512) {
        objects.push({ kind, x: wx, y: wy, w: meta.w, h: meta.h, param: 0 });
      }
    }
    refresh();
  }

  // Pointer drawing
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("pointerdown", (e) => {
    const cell = cellFromEvent(e);
    if (!cell) return;
    pushUndo();
    painting = true;
    paintErase = e.button === 2;
    canvas.setPointerCapture?.(e.pointerId);
    applyToolAt(cell, paintErase);
  });
  canvas.addEventListener("pointermove", (e) => {
    hoverCell = cellFromEvent(e);
    if (hoverCell) {
      coordsEl.textContent = `KURSOR: (${hoverCell.x}, ${hoverCell.y}) · ${hoverCell.x * TILE_SIZE}px, ${hoverCell.y * TILE_SIZE}px`;
    } else {
      coordsEl.textContent = "KURSOR: —";
    }
    if (painting && hoverCell) applyToolAt(hoverCell, paintErase);
    else render();
  });
  window.addEventListener("pointerup", () => { painting = false; });

  // Toolbar controls & roving tabindex fallback when focusgroup is unsupported
  const toolbar = document.querySelector('[role="toolbar"]');
  const toolBtns = [...document.querySelectorAll(".ed-tool-btn")];
  toolBtns.forEach((b) => b.addEventListener("click", () => selectTool(b.dataset.tool)));
  if (toolbar && !("focusGroup" in HTMLElement.prototype)) {
    toolBtns.forEach((b, i) => { b.tabIndex = i === 0 ? 0 : -1; });
    toolbar.addEventListener("focusin", ({ target }) => {
      if (toolBtns.includes(target)) toolBtns.forEach((b) => { b.tabIndex = b === target ? 0 : -1; });
    });
    toolbar.addEventListener("keydown", (e) => {
      const idx = toolBtns.indexOf(document.activeElement);
      if (idx < 0) return;
      let next = -1;
      if (e.key === "ArrowDown") next = (idx + 1) % toolBtns.length;
      else if (e.key === "ArrowUp") next = (idx - 1 + toolBtns.length) % toolBtns.length;
      else if (e.key === "Home") next = 0;
      else if (e.key === "End") next = toolBtns.length - 1;
      if (next >= 0) {
        e.preventDefault();
        toolBtns[next].focus();
      }
    });
  }

  // Hotkeys 1..9 & Z undo
  const KEY_TOOLS = {
    "1": "empty", "2": "solid", "3": "hazard", "4": "trigger",
    "5": "player", "6": "exit", "7": "crate", "8": "orb", "9": "spawn",
  };
  window.addEventListener("keydown", (e) => {
    if (KEY_TOOLS[e.key]) {
      selectTool(KEY_TOOLS[e.key]);
      setStatus(`Wybrano narzędzie: ${KEY_TOOLS[e.key]}.`);
    } else if (e.key === "z" || e.key === "Z") {
      undo();
    }
  });

  // Topbar actions
  document.getElementById("btn-undo").addEventListener("click", undo);
  btnBake.addEventListener("click", () => {
    showBake = !showBake;
    btnBake.setAttribute("aria-pressed", String(showBake));
    render();
    setStatus(showBake ? "Włączono podgląd Greedy Bake." : "Ukryto podgląd Greedy Bake.");
  });
  document.getElementById("btn-preset-lab").addEventListener("click", loadPresetLab);
  document.getElementById("btn-preset-bunker").addEventListener("click", loadPresetBunker);
  document.getElementById("btn-clear").addEventListener("click", clearGrid);

  document.getElementById("btn-export").addEventListener("click", () => {
    const { bytes, digest } = encodeBlvl(MAP_W, MAP_H, TILE_SIZE, tiles, flags, objects);
    const blob = new Blob([bytes], { type: "application/octet-stream" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sector-${digest.toString(16).slice(0, 8)}.blvl`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus(`Wyeksportowano ${bytes.length} B (BLVL v1, FNV-1a ${digest.toString(16).slice(0, 12)}).`);
  });

  document.getElementById("btn-import").addEventListener("click", () => fileImport.click());
  fileImport.addEventListener("change", async () => {
    const file = fileImport.files?.[0];
    if (!file) return;
    const bytes = new Uint8Array(await file.arrayBuffer());
    const dec = decodeBlvl(bytes);
    fileImport.value = "";
    if (!dec || dec.width !== MAP_W || dec.height !== MAP_H) {
      setStatus("Błąd: nieprawidłowy plik .blvl lub zła suma FNV-1a!", true);
      return;
    }
    pushUndo();
    tiles = dec.tiles;
    flags = dec.flags;
    objects = dec.objects;
    refresh();
    setStatus(`Zaimportowano ${file.name} (${bytes.length} B, FNV-1a zweryfikowany).`);
  });

  // Copy button using Invoker Commands + progressive fallback (Modern Web Guidance)
  function reportCopy(button, ok) {
    const tip = button.nextElementSibling;
    if (!tip) return;
    clearTimeout(copyTimers.get(button));
    button.removeAttribute("data-copied");
    button.removeAttribute("data-failed");
    let msg = ok ? "Skopiowano" : "Błąd kopiowania";
    if (msg === lastCopyMsg) msg += "\u00a0";
    lastCopyMsg = msg;
    tip.textContent = "";
    void button.offsetWidth;
    button.setAttribute(ok ? "data-copied" : "data-failed", "");
    requestAnimationFrame(() => { tip.textContent = msg; });
    copyTimers.set(button, setTimeout(() => {
      button.removeAttribute("data-copied");
      button.removeAttribute("data-failed");
      tip.textContent = "";
    }, 2000));
  }

  async function copyCode(button, target) {
    const text = target.innerText.trim();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      reportCopy(button, true);
    } catch {
      reportCopy(button, false);
    }
  }

  if ("CommandEvent" in window) {
    document.addEventListener("command", (event) => {
      if (event.command === "--copy") copyCode(event.source, event.target);
    }, true);
  } else {
    document.addEventListener("click", (event) => {
      if (event.defaultPrevented) return;
      const button = event.target.closest('button[command="--copy"]');
      if (!button) return;
      const target = document.getElementById(button.getAttribute("commandfor"));
      if (target) copyCode(button, target);
    });
  }

  // Boot with Arena Lab preset so canvas & telemetry shine immediately
  loadPresetLab();
  history = [];
}
