// BloodUI v2.0 — Quiet-precision Canvas 2D + DOM UI library for blood-engine.
// Matches pure Blood `engine_ui` (ui/src/*.blood) themes, layout math, and BUI1 draw lists.

export const BUI_MAGIC = 0x42554931; // "BUI1"

export const BUI_THEMES = {
  obsidian: {
    name: "Obsidian",
    bgVoid: "#09090b",
    bgPanel: "rgba(17, 17, 19, 0.88)",
    bgElevated: "#18181b",
    track: "#27272a",
    edge: "rgba(255, 255, 255, 0.11)",
    specular: "rgba(255, 255, 255, 0.08)",
    text: "#f4f4f5",
    muted: "#a1a1aa",
    brass: "#d4d4d8",
    accent: "#f4f4f5",
    ap: "#e4e4e7",
    ok: "#30a46c",
    warn: "#e5a000",
    danger: "#e5484d",
    bio: "#4cc38a",
  },
  paper: {
    name: "Paper",
    bgVoid: "#f4f4f5",
    bgPanel: "rgba(255, 255, 255, 0.94)",
    bgElevated: "#f4f4f5",
    track: "#e4e4e7",
    edge: "rgba(9, 9, 11, 0.12)",
    specular: "rgba(255, 255, 255, 0.9)",
    text: "#09090b",
    muted: "#52525b",
    brass: "#3f3f46",
    accent: "#09090b",
    ap: "#18181b",
    ok: "#16a34a",
    warn: "#d97706",
    danger: "#dc2626",
    bio: "#16a34a",
  },
  graphite: {
    name: "Graphite",
    bgVoid: "#100f0e",
    bgPanel: "rgba(23, 22, 20, 0.9)",
    bgElevated: "#201e1b",
    track: "#2d2a25",
    edge: "rgba(245, 235, 218, 0.12)",
    specular: "rgba(245, 235, 218, 0.07)",
    text: "#f3ede2",
    muted: "#a89f91",
    brass: "#dfd6c6",
    accent: "#d97736",
    ap: "#dfa330",
    ok: "#5aa36d",
    warn: "#dfa330",
    danger: "#d95040",
    bio: "#7fa865",
  },
  moss: {
    name: "Moss",
    bgVoid: "#080b0a",
    bgPanel: "rgba(15, 20, 18, 0.9)",
    bgElevated: "#161d1a",
    track: "#212c27",
    edge: "rgba(215, 238, 226, 0.12)",
    specular: "rgba(215, 238, 226, 0.07)",
    text: "#edf3ef",
    muted: "#98a89f",
    brass: "#cfe0d6",
    accent: "#4cc38a",
    ap: "#d5e2da",
    ok: "#4cc38a",
    warn: "#deb041",
    danger: "#e5534b",
    bio: "#4cc38a",
  },
};

export const FONT_DISPLAY = '"Chakra Petch", ui-sans-serif, system-ui, sans-serif';
export const FONT_SANS = '"Saira", ui-sans-serif, system-ui, sans-serif';
export const FONT_MONO = '"Kode Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

// 20 crisp single-weight 1.6px vector icons (Lucide / Phosphor discipline, 0..24 viewBox).
const ICON_PATHS = {
  hp: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/>',
  ammo: '<rect x="7" y="8" width="4" height="12" rx="1"/><path d="M7.5 8 9 4l1.5 4"/><rect x="13" y="8" width="4" height="12" rx="1"/><path d="M13.5 8 15 4l1.5 4"/>',
  power: '<path d="M13 2 3 14h8l-1 8 10-12h-8l1-8Z"/>',
  noise: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
  bio: '<circle cx="12" cy="12" r="2.2"/><circle cx="12" cy="7.5" r="3.4"/><circle cx="8.1" cy="14.25" r="3.4"/><circle cx="15.9" cy="14.25" r="3.4"/>',
  fire: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5Z"/>',
  skull: '<circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><path d="M8 20v2h8v-2"/><path d="m12.5 17-.5-1-.5 1h1Z"/><path d="M16 20a2 2 0 0 0 1.56-3.25 8 8 0 1 0-11.12 0A2 2 0 0 0 8 20"/>',
  key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/>',
  medkit: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M12 10.5v6"/><path d="M9 13.5h6"/>',
  eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>',
  load: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
  audio: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>',
  mute: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/>',
  replay: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  compass: '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
  target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  unlock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>',
};

export const ICON_NAMES = Object.keys(ICON_PATHS);

export function iconSvg(name, size = 16, stroke = "currentColor") {
  const body = ICON_PATHS[name] || ICON_PATHS.target;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

export function drawIcon(ctx, name, cx, cy, size = 15, color = "#f4f4f5") {
  const s = size / 24;
  ctx.save();
  ctx.translate(cx - size * 0.5, cy - size * 0.5);
  ctx.scale(s, s);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.0;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  switch (name) {
    case "hp":
      ctx.moveTo(12, 20.5);
      ctx.bezierCurveTo(4.5, 15.5, 3, 10.5, 6.2, 6.8);
      ctx.bezierCurveTo(8.5, 4.3, 10.9, 5.1, 12, 7.2);
      ctx.bezierCurveTo(13.1, 5.1, 15.5, 4.3, 17.8, 6.8);
      ctx.bezierCurveTo(21, 10.5, 19.5, 15.5, 12, 20.5);
      ctx.stroke();
      break;
    case "ammo":
      ctx.roundRect(7, 8, 4, 12, 1);
      ctx.roundRect(13, 8, 4, 12, 1);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(7.5, 8); ctx.lineTo(9, 4); ctx.lineTo(10.5, 8);
      ctx.moveTo(13.5, 8); ctx.lineTo(15, 4); ctx.lineTo(16.5, 8);
      ctx.stroke();
      break;
    case "shield":
      ctx.moveTo(12, 3); ctx.lineTo(5, 6); ctx.lineTo(5, 12);
      ctx.lineTo(12, 21); ctx.lineTo(19, 12); ctx.lineTo(19, 6);
      ctx.closePath();
      ctx.stroke();
      break;
    case "power":
      ctx.moveTo(13, 2); ctx.lineTo(4, 14); ctx.lineTo(11, 14);
      ctx.lineTo(10, 22); ctx.lineTo(20, 10); ctx.lineTo(13, 10);
      ctx.closePath();
      ctx.stroke();
      break;
    case "bio":
      ctx.arc(12, 7.5, 3.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath(); ctx.arc(8.1, 14.25, 3.4, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(15.9, 14.25, 3.4, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(12, 12, 1.8, 0, Math.PI * 2); ctx.fill();
      break;
    case "medkit":
      ctx.roundRect(3, 7, 18, 13, 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(12, 10.5); ctx.lineTo(12, 16.5);
      ctx.moveTo(9, 13.5); ctx.lineTo(15, 13.5);
      ctx.stroke();
      break;
    default:
      ctx.arc(12, 12, 8.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath(); ctx.arc(12, 12, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export async function loadUiAssets(basePath = "./assets/ui") {
  const out = { manifest: null, images: {} };
  try {
    const res = await fetch(`${basePath}/manifest.json`);
    if (!res.ok) return out;
    const manifest = await res.json();
    out.manifest = manifest;
    const entries = Object.entries(manifest.assets || {});
    await Promise.all(
      entries.map(
        ([key, info]) =>
          new Promise((resolve) => {
            const img = new Image();
            img.onload = () => { out.images[key] = img; resolve(); };
            img.onerror = () => resolve();
            const rel = info.file.replace(/^\.\/assets\/ui\//, "");
            img.src = `${basePath}/${rel}`;
          })
      )
    );
  } catch {
    // Clean vector surfaces render without raster dependency.
  }
  return out;
}

/** Optional 9-slice renderer for tactile textured modes. */
export function drawNineSlice(ctx, img, x, y, w, h, slicePx = 34, dstSlicePx = 16) {
  if (!img || !img.complete || img.naturalWidth === 0) return false;
  const sw = img.naturalWidth;
  const sh = img.naturalHeight;
  const sx = Math.min(slicePx, Math.floor(sw / 3));
  const sy = Math.min(slicePx, Math.floor(sh / 3));
  const dx = Math.min(dstSlicePx, Math.floor(w / 2));
  const dy = Math.min(dstSlicePx, Math.floor(h / 2));
  const smw = sw - sx * 2;
  const smh = sh - sy * 2;
  const dmw = Math.max(0, w - dx * 2);
  const dmh = Math.max(0, h - dy * 2);
  ctx.drawImage(img, 0, 0, sx, sy, x, y, dx, dy);
  ctx.drawImage(img, sw - sx, 0, sx, sy, x + w - dx, y, dx, dy);
  ctx.drawImage(img, 0, sh - sy, sx, sy, x, y + h - dy, dx, dy);
  ctx.drawImage(img, sw - sx, sh - sy, sx, sy, x + w - dx, y + h - dy, dx, dy);
  if (dmw > 0) {
    ctx.drawImage(img, sx, 0, smw, sy, x + dx, y, dmw, dy);
    ctx.drawImage(img, sx, sh - sy, smw, sy, x + dx, y + h - dy, dmw, dy);
  }
  if (dmh > 0) {
    ctx.drawImage(img, 0, sy, sx, smh, x, y + dy, dx, dmh);
    ctx.drawImage(img, sw - sx, sy, sx, smh, x + w - dx, y + dy, dx, dmh);
  }
  if (dmw > 0 && dmh > 0) {
    ctx.drawImage(img, sx, sy, smw, smh, x + dx, y + dy, dmw, dmh);
  }
  return true;
}

export class BloodCanvasUI {
  constructor(assets = null, themeKey = "obsidian") {
    this.assets = assets;
    this.theme = BUI_THEMES[themeKey] || BUI_THEMES.obsidian;
  }

  setTheme(themeKey) {
    this.theme = BUI_THEMES[themeKey] || BUI_THEMES.obsidian;
  }

  setAssets(assets) {
    this.assets = assets;
  }

  /** Quiet rounded surface with hairline border & subtle top specular edge (21st.dev craft). */
  panel(ctx, x, y, w, h, { radius = 10, accentBorder = null, nineSlice = false } = {}) {
    if (nineSlice && this.assets?.images?.panelFrame) {
      drawNineSlice(ctx, this.assets.images.panelFrame, x, y, w, h, 34, 14);
      return;
    }
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fillStyle = this.theme.bgPanel;
    ctx.fill();
    ctx.strokeStyle = accentBorder || this.theme.edge;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Subtle top specular inner edge
    ctx.beginPath();
    ctx.moveTo(x + radius, y + 0.5);
    ctx.lineTo(x + w - radius, y + 0.5);
    ctx.strokeStyle = this.theme.specular;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  bar(ctx, x, y, w, h, ratio, color, { label = "", valueText = "", icon = null } = {}) {
    const r = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
    const headOffset = label || icon || valueText ? 18 : 0;
    if (icon) drawIcon(ctx, icon, x + 6, y + 6, 12, this.theme.muted);
    if (label) {
      ctx.font = `500 11px ${FONT_SANS}`;
      ctx.textAlign = "left";
      ctx.fillStyle = this.theme.muted;
      ctx.fillText(label, x + (icon ? 18 : 0), y + 10);
    }
    if (valueText) {
      ctx.font = `500 11px ${FONT_MONO}`;
      ctx.textAlign = "right";
      ctx.fillStyle = this.theme.text;
      ctx.fillText(valueText, x + w, y + 10);
    }
    const by = y + headOffset;
    const bh = Math.max(6, Math.min(10, h - headOffset));
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, by, w, bh, bh * 0.5);
    ctx.fillStyle = this.theme.track;
    ctx.fill();
    const fillW = Math.round(w * r);
    if (fillW > 0) {
      ctx.beginPath();
      ctx.roundRect(x, by, Math.max(bh, fillW), bh, bh * 0.5);
      ctx.fillStyle = color;
      ctx.fill();
    }
    ctx.restore();
  }

  ledStrip(ctx, x, y, w, h, lit, total, color) {
    const gap = 4;
    const ph = Math.min(6, h);
    const py = y + Math.floor((h - ph) * 0.5);
    const pw = Math.max(4, (w - gap * (total - 1)) / Math.max(1, total));
    for (let i = 0; i < total; i++) {
      ctx.beginPath();
      ctx.roundRect(x + i * (pw + gap), py, pw, ph, ph * 0.5);
      ctx.fillStyle = i < lit ? color : this.theme.track;
      ctx.fill();
    }
  }

  slot(ctx, x, y, size, icon, qty = null, hotkey = null, active = false) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, size, size, 8);
    ctx.fillStyle = active ? this.theme.bgElevated : this.theme.bgVoid;
    ctx.fill();
    ctx.strokeStyle = active ? this.theme.accent : this.theme.edge;
    ctx.lineWidth = active ? 1.5 : 1;
    ctx.stroke();
    ctx.restore();

    if (icon) drawIcon(ctx, icon, x + size * 0.5, y + size * 0.5, Math.round(size * 0.36), active ? this.theme.text : this.theme.muted);
    if (hotkey) {
      ctx.font = `500 10px ${FONT_MONO}`;
      ctx.textAlign = "left";
      ctx.fillStyle = this.theme.muted;
      ctx.fillText(hotkey, x + 7, y + 14);
    }
    if (qty !== null) {
      ctx.font = `500 10px ${FONT_MONO}`;
      ctx.textAlign = "right";
      ctx.fillStyle = this.theme.text;
      ctx.fillText(String(qty), x + size - 7, y + size - 7);
    }
  }

  badge(ctx, x, y, text, color) {
    ctx.font = `500 10.5px ${FONT_SANS}`;
    const tw = ctx.measureText(text).width;
    const bw = tw + 16;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, bw, 20, 10);
    ctx.fillStyle = this.theme.bgElevated;
    ctx.fill();
    ctx.strokeStyle = this.theme.edge;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
    ctx.textAlign = "left";
    ctx.fillStyle = color;
    ctx.fillText(text, x + 8, y + 13.5);
  }

  minimap(ctx, x, y, w, h, tiles, mapW, mapH, px, py, exitX, exitY, exitOpen) {
    this.panel(ctx, x, y, w, h, { radius: 10 });
    const pad = 10;
    const cw = (w - pad * 2) / mapW;
    const ch = (h - pad * 2) / mapH;
    for (let ty = 0; ty < mapH; ty++) {
      for (let tx = 0; tx < mapW; tx++) {
        const raw = tiles[ty * mapW + tx] || 0;
        const tid = raw & 0xf;
        if (tid === 1) continue;
        ctx.fillStyle = tid === 2 ? "rgba(76, 195, 138, 0.35)" : tid === 3 ? (exitOpen ? this.theme.ok : this.theme.danger) : this.theme.track;
        ctx.fillRect(x + pad + tx * cw, y + pad + ty * ch, Math.ceil(cw), Math.ceil(ch));
      }
    }
    // Exit marker
    ctx.fillStyle = exitOpen ? this.theme.ok : this.theme.danger;
    ctx.fillRect(x + pad + exitX * cw, y + pad + exitY * ch, Math.max(4, cw), Math.max(4, ch));
    // Player beacon
    ctx.fillStyle = this.theme.text;
    ctx.beginPath();
    ctx.arc(x + pad + px * cw, y + pad + py * ch, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function createDialogController(dialogEl) {
  if (!dialogEl) return { open: () => {}, close: () => {} };
  if (!("closedBy" in HTMLDialogElement.prototype) && dialogEl.getAttribute("closedby") === "any") {
    const outside = (e) => {
      const r = dialogEl.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    dialogEl.addEventListener("pointerdown", (e) => { pressedOutside = outside(e); });
    dialogEl.addEventListener("pointerup", (e) => { if (pressedOutside && outside(e)) dialogEl.close(); });
  }
  dialogEl.addEventListener("close", () => { dialogEl.returnValue = ""; });
  return {
    open: () => { if (!dialogEl.open) dialogEl.showModal(); },
    close: (val = "") => { if (dialogEl.open) dialogEl.close(val); },
  };
}

export function createToastBus(containerEl) {
  let seq = 0;
  return {
    push(message, { tone = "neutral", durationMs = 2600, icon = "eye" } = {}) {
      if (!containerEl) return;
      const col = tone === "danger" ? "var(--bui-danger)" : tone === "warn" ? "var(--bui-warn)" : tone === "ok" ? "var(--bui-ok)" : "var(--bui-text-secondary)";
      const el = document.createElement("div");
      el.className = "bui-toast";
      el.id = `bui-toast-${++seq}`;
      el.setAttribute("role", "status");
      el.innerHTML = `${iconSvg(icon, 15, col)}<span></span>`;
      el.querySelector("span").textContent = message;
      containerEl.appendChild(el);
      window.setTimeout(() => el.remove(), durationMs);
    },
  };
}
