// BloodUI v3.0 — Diegetic tactical Canvas 2D + DOM UI library for blood-engine.
// Matches pure Blood `engine_ui` (ui/src/*.blood) themes, layout math, and BUI1 draw lists.

export const BUI_MAGIC = 0x42554931; // "BUI1"

export const BUI_THEME_IDS = ["bsl4", "amber", "signal", "paper"];

export const BUI_THEMES = {
  bsl4: {
    id: 0,
    name: "BSL-4",
    bgVoid: "#080c0a",
    bgPanel: "#0d1311",
    bgPanelAlpha: "rgba(13, 19, 17, 0.90)",
    bgElevated: "#161f1b",
    surface3: "#212d27",
    track: "rgba(255, 255, 255, 0.08)",
    edge: "#2f3b35",
    bracket: "#e2a03f",
    specular: "rgba(235, 230, 214, 0.1)",
    text: "#ebe6d6",
    textSecondary: "#b4beb1",
    muted: "#9aa898",
    brass: "#d9b46c",
    primaryBg: "#a82825",
    primaryHover: "#be2e2a",
    primaryFg: "#f7f3e6",
    accent: "#e2a03f",
    ap: "#e2a03f",
    ok: "#4bc48a",
    warn: "#e2a03f",
    danger: "#e8645a",
    bio: "#5ec29f",
    ghostFill: "rgba(232, 100, 90, 0.36)",
    sweepOk: "rgba(75, 196, 138, 0.16)",
    sweepWarn: "rgba(226, 160, 63, 0.14)",
  },
  amber: {
    id: 1,
    name: "Amber CRT",
    bgVoid: "#0c0a07",
    bgPanel: "#14100b",
    bgPanelAlpha: "rgba(20, 16, 11, 0.92)",
    bgElevated: "#1f1911",
    surface3: "#2d2418",
    track: "rgba(242, 205, 140, 0.10)",
    edge: "#4a3c28",
    bracket: "#efaa3e",
    specular: "rgba(245, 230, 200, 0.1)",
    text: "#f5e6c8",
    textSecondary: "#c9b592",
    muted: "#b09c7b",
    brass: "#efaa3e",
    primaryBg: "#8f530e",
    primaryHover: "#a46113",
    primaryFg: "#fff7e6",
    accent: "#efaa3e",
    ap: "#f8c873",
    ok: "#78b865",
    warn: "#efaa3e",
    danger: "#e86654",
    bio: "#8db86c",
    ghostFill: "rgba(232, 102, 84, 0.36)",
    sweepOk: "rgba(120, 184, 101, 0.16)",
    sweepWarn: "rgba(239, 170, 62, 0.14)",
  },
  signal: {
    id: 2,
    name: "Signal",
    bgVoid: "#09090b",
    bgPanel: "#100f12",
    bgPanelAlpha: "rgba(16, 15, 18, 0.92)",
    bgElevated: "#19171b",
    surface3: "#242126",
    track: "rgba(255, 255, 255, 0.08)",
    edge: "#38343c",
    bracket: "#e5484d",
    specular: "rgba(242, 238, 230, 0.09)",
    text: "#f2eee6",
    textSecondary: "#bab4ab",
    muted: "#a39d94",
    brass: "#d4d0c8",
    primaryBg: "#b0262c",
    primaryHover: "#c82d34",
    primaryFg: "#faf6ef",
    accent: "#f06266",
    ap: "#f06266",
    ok: "#46b57e",
    warn: "#e09f2d",
    danger: "#f06266",
    bio: "#46b57e",
    ghostFill: "rgba(240, 98, 102, 0.36)",
    sweepOk: "rgba(70, 181, 126, 0.16)",
    sweepWarn: "rgba(240, 98, 102, 0.14)",
  },
  paper: {
    id: 3,
    name: "Paper",
    bgVoid: "#efede6",
    bgPanel: "#faf8f3",
    bgPanelAlpha: "rgba(250, 248, 243, 0.95)",
    bgElevated: "#ebe8df",
    surface3: "#dcd8ce",
    track: "rgba(20, 24, 20, 0.12)",
    edge: "#beb9ad",
    bracket: "#9e2421",
    specular: "rgba(255, 255, 255, 0.9)",
    text: "#141816",
    textSecondary: "#383e39",
    muted: "#4f5650",
    brass: "#78350f",
    primaryBg: "#9e2421",
    primaryHover: "#7d1b18",
    primaryFg: "#fbf9f4",
    accent: "#9e2421",
    ap: "#9e2421",
    ok: "#157338",
    warn: "#9c4607",
    danger: "#9e2421",
    bio: "#157338",
    ghostFill: "rgba(158, 36, 33, 0.28)",
    sweepOk: "rgba(21, 115, 56, 0.16)",
    sweepWarn: "rgba(158, 36, 33, 0.13)",
  },
};

export const FONT_DISPLAY = '"Chakra Petch", ui-sans-serif, system-ui, sans-serif';
export const FONT_SANS = '"Saira", ui-sans-serif, system-ui, sans-serif';
export const FONT_MONO = '"Kode Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

// 20 crisp single-weight 1.65px vector icons (0..24 viewBox).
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

export function drawIcon(ctx, name, cx, cy, size = 15, color = "#ebe6d6") {
  const s = size / 24;
  ctx.save();
  ctx.translate(cx - size * 0.5, cy - size * 0.5);
  ctx.scale(s, s);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.85;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  switch (name) {
    case "hp":
      ctx.beginPath();
      ctx.moveTo(12, 20.5);
      ctx.bezierCurveTo(5.5, 16, 2.5, 12.2, 2.5, 8.6);
      ctx.arc(7, 8.2, 4.5, Math.PI, 0, false);
      ctx.arc(17, 8.2, 4.5, Math.PI, 0, false);
      ctx.bezierCurveTo(21.5, 12.2, 18.5, 16, 12, 20.5);
      ctx.stroke();
      break;
    case "power":
      ctx.beginPath();
      ctx.moveTo(13, 2); ctx.lineTo(4, 13.5); ctx.lineTo(11, 13.5);
      ctx.lineTo(10, 22); ctx.lineTo(20, 10); ctx.lineTo(13, 10);
      ctx.closePath(); ctx.stroke();
      break;
    case "ammo":
      ctx.strokeRect(7, 8, 4, 12);
      ctx.beginPath(); ctx.moveTo(7.3, 8); ctx.lineTo(9, 4); ctx.lineTo(10.7, 8); ctx.stroke();
      ctx.strokeRect(13, 8, 4, 12);
      ctx.beginPath(); ctx.moveTo(13.3, 8); ctx.lineTo(15, 4); ctx.lineTo(16.7, 8); ctx.stroke();
      break;
    case "medkit":
      ctx.strokeRect(3, 7, 18, 13);
      ctx.strokeRect(8.5, 3.5, 7, 3.5);
      ctx.beginPath(); ctx.moveTo(12, 10.5); ctx.lineTo(12, 16.5); ctx.moveTo(9, 13.5); ctx.lineTo(15, 13.5); ctx.stroke();
      break;
    case "shield":
      ctx.beginPath();
      ctx.moveTo(12, 21.5);
      ctx.lineTo(4.5, 16);
      ctx.lineTo(4.5, 6);
      ctx.lineTo(12, 2.5);
      ctx.lineTo(19.5, 6);
      ctx.lineTo(19.5, 16);
      ctx.closePath();
      ctx.stroke();
      break;
    case "bio":
      ctx.beginPath(); ctx.arc(12, 12, 2.2, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(12, 7.5, 3.4, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(8.1, 14.25, 3.4, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(15.9, 14.25, 3.4, 0, Math.PI * 2); ctx.stroke();
      break;
    case "noise":
      ctx.beginPath(); ctx.moveTo(4, 9); ctx.lineTo(8, 9); ctx.lineTo(12, 5.5); ctx.lineTo(12, 18.5); ctx.lineTo(8, 15); ctx.lineTo(4, 15); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.arc(12.5, 12, 4, -0.7, 0.7); ctx.stroke();
      ctx.beginPath(); ctx.arc(12.5, 12, 7.5, -0.75, 0.75); ctx.stroke();
      break;
    default:
      ctx.beginPath(); ctx.arc(12, 12, 8.5, 0, Math.PI * 2); ctx.stroke();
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
    // Crisp vector hardware renders without raster dependency.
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

export function traceChamferRect(ctx, x, y, w, h, cut = 9) {
  const c = Math.min(cut, w * 0.25, h * 0.25);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w - c, y);
  ctx.lineTo(x + w, y + c);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + c, y + h);
  ctx.lineTo(x, y + h - c);
  ctx.closePath();
}

export class BloodCanvasUI {
  constructor(assets = null, themeKey = "bsl4") {
    this.assets = assets;
    this.theme = BUI_THEMES[themeKey] || BUI_THEMES.bsl4;
  }

  setTheme(themeKey) {
    this.theme = BUI_THEMES[themeKey] || BUI_THEMES.bsl4;
  }

  setAssets(assets) {
    this.assets = assets;
  }

  /** Chamfered bulkhead panel with L-shaped corner brackets and top specular bevel. */
  panel(ctx, x, y, w, h, { chamfer = 10, accentBorder = null, brackets = true, header = null, headerColor = null } = {}) {
    ctx.save();
    traceChamferRect(ctx, x, y, w, h, chamfer);
    ctx.fillStyle = this.theme.bgPanelAlpha || this.theme.bgPanel;
    ctx.fill();
    ctx.strokeStyle = accentBorder || this.theme.edge;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Subtle top specular hairline
    ctx.beginPath();
    ctx.moveTo(x + 1, y + 0.5);
    ctx.lineTo(x + w - chamfer - 1, y + 0.5);
    ctx.strokeStyle = this.theme.specular;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Crisp L-shaped reticle corner brackets (top-left & bottom-right)
    if (brackets) {
      const b = 9;
      ctx.strokeStyle = accentBorder || this.theme.bracket;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x + 0.5, y + b); ctx.lineTo(x + 0.5, y + 0.5); ctx.lineTo(x + b, y + 0.5);
      ctx.moveTo(x + w - 0.5, y + h - b); ctx.lineTo(x + w - 0.5, y + h - 0.5); ctx.lineTo(x + w - b, y + h - 0.5);
      ctx.stroke();
    }

    // Optional docked tactical bezel header
    if (header) {
      ctx.beginPath();
      ctx.moveTo(x + 1, y + 24);
      ctx.lineTo(x + w - 1, y + 24);
      ctx.strokeStyle = this.theme.edge;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = headerColor || this.theme.muted;
      ctx.font = `600 12px ${FONT_DISPLAY}`;
      ctx.textAlign = "left";
      ctx.fillText(header.toUpperCase(), x + 10, y + 16);
      ctx.fillStyle = headerColor || this.theme.bracket;
      ctx.fillRect(x + w - chamfer - 12, y + 9, 5, 5);
    }
    ctx.restore();
  }

  /** Segmented slanted power-cell gauge (optional ghost trail). */
  bar(ctx, x, y, w, h, ratio, color, { label = "", valueText = "", icon = null, segments = 20, ghostRatio = 0 } = {}) {
    const r = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
    const gr = Math.max(r, Math.min(1, Number.isFinite(ghostRatio) ? ghostRatio : 0));
    const headOffset = label || icon || valueText ? 18 : 0;
    if (icon) drawIcon(ctx, icon, x + 6, y + 5.5, 13, this.theme.muted);
    if (label) {
      ctx.font = `600 12px ${FONT_DISPLAY}`;
      ctx.textAlign = "left";
      ctx.fillStyle = this.theme.muted;
      ctx.fillText(label.toUpperCase(), x + (icon ? 18 : 0), y + 10.5);
    }
    if (valueText) {
      ctx.font = `600 12px ${FONT_MONO}`;
      ctx.textAlign = "right";
      ctx.fillStyle = this.theme.text;
      ctx.fillText(valueText, x + w, y + 10.5);
    }
    const by = y + headOffset;
    const bh = Math.max(7, Math.min(11, h - headOffset));
    const gap = 2.5;
    const sw = (w - gap * (segments - 1)) / segments;
    const lit = Math.round(r * segments);
    const ghostLit = Math.round(gr * segments);
    ctx.save();
    for (let i = 0; i < segments; i++) {
      const cx = x + i * (sw + gap);
      const skew = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx + skew, by);
      ctx.lineTo(cx + sw + skew * 0.2, by);
      ctx.lineTo(cx + sw - skew * 0.8, by + bh);
      ctx.lineTo(cx, by + bh);
      ctx.closePath();
      if (i < lit) {
        ctx.fillStyle = color;
      } else if (i < ghostLit) {
        ctx.fillStyle = this.theme.ghostFill || "rgba(232, 100, 90, 0.36)";
      } else {
        ctx.fillStyle = this.theme.track;
      }
      ctx.fill();
    }
    ctx.restore();
  }

  /** Live bio-monitor ECG oscilloscope line. */
  ecg(ctx, x, y, w, h, timeMs, ratio = 1, color = null) {
    const lineCol = color || (ratio <= 0.3 ? this.theme.danger : ratio <= 0.6 ? this.theme.warn : this.theme.ok);
    const bpmScale = ratio <= 0.3 ? 1.9 : ratio <= 0.6 ? 1.35 : 0.95;
    const mid = y + h * 0.56;
    const amp = h * 0.42;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    // Subtle center baseline
    ctx.strokeStyle = this.theme.edge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, mid);
    ctx.lineTo(x + w, mid);
    ctx.stroke();
    // Heartbeat waveform
    ctx.strokeStyle = lineCol;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    const speed = (timeMs * 0.0014 * bpmScale) % 1;
    for (let px = 0; px <= w; px += 2) {
      const phase = ((px / 88) - speed + 10) % 1;
      let dy = 0;
      if (phase > 0.14 && phase < 0.2) dy = -0.18 * Math.sin(((phase - 0.14) / 0.06) * Math.PI);
      else if (phase > 0.26 && phase < 0.29) dy = 0.25;
      else if (phase >= 0.29 && phase < 0.33) dy = -1.0;
      else if (phase >= 0.33 && phase < 0.37) dy = 0.55;
      else if (phase > 0.44 && phase < 0.54) dy = -0.26 * Math.sin(((phase - 0.44) / 0.1) * Math.PI);
      const yy = mid + dy * amp;
      if (px === 0) ctx.moveTo(x + px, yy);
      else ctx.lineTo(x + px, yy);
    }
    ctx.stroke();
    ctx.restore();
  }

  /** Tilted shell-rack ammo pip strip. */
  ledStrip(ctx, x, y, w, h, lit, total, color) {
    const gap = 4;
    const pw = Math.max(5, (w - gap * (total - 1)) / Math.max(1, total));
    const skew = 2.5;
    for (let i = 0; i < total; i++) {
      const px = x + i * (pw + gap);
      ctx.beginPath();
      ctx.moveTo(px + skew, y);
      ctx.lineTo(px + pw + skew, y);
      ctx.lineTo(px + pw, y + h);
      ctx.lineTo(px, y + h);
      ctx.closePath();
      ctx.fillStyle = i < lit ? color : this.theme.track;
      ctx.fill();
    }
  }

  /** Chamfered recessed weapon/inventory bay. */
  slot(ctx, x, y, size, icon, qty = null, hotkey = null, active = false) {
    ctx.save();
    traceChamferRect(ctx, x, y, size, size, 7);
    ctx.fillStyle = active ? this.theme.bgElevated : this.theme.bgVoid;
    ctx.fill();
    ctx.strokeStyle = active ? this.theme.accent : this.theme.edge;
    ctx.lineWidth = active ? 1.5 : 1;
    ctx.stroke();
    if (active) {
      ctx.fillStyle = this.theme.accent;
      ctx.fillRect(x + 2, y + 2, 10, 2);
    }
    ctx.restore();

    if (icon) drawIcon(ctx, icon, x + size * 0.5, y + size * 0.52, Math.round(size * 0.33), active ? this.theme.text : this.theme.muted);
    if (hotkey) {
      ctx.font = `600 12px ${FONT_MONO}`;
      ctx.textAlign = "left";
      ctx.fillStyle = active ? this.theme.accent : this.theme.muted;
      ctx.fillText(hotkey, x + 6, y + 14.5);
    }
    if (qty !== null) {
      ctx.font = `600 12px ${FONT_MONO}`;
      ctx.textAlign = "right";
      ctx.fillStyle = this.theme.text;
      ctx.fillText(String(qty), x + size - 6, y + size - 6);
    }
  }

  /** Crisp angular tactical tag (no round SaaS pill). */
  badge(ctx, x, y, text, color) {
    const label = text.toUpperCase();
    ctx.font = `700 12px ${FONT_DISPLAY}`;
    const tw = ctx.measureText(label).width;
    const bw = tw + 16;
    ctx.save();
    traceChamferRect(ctx, x, y, bw, 22, 4);
    ctx.fillStyle = this.theme.bgElevated;
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
    ctx.textAlign = "left";
    ctx.fillStyle = color;
    ctx.fillText(label, x + 8, y + 15);
  }

  /** Interactive diegetic slider with label, tabular %, segmented track, and tactile thumb. */
  slider(ctx, x, y, w, h, ratio, color, { label = "POZIOM", valueText = null, focused = false, active = false, enabled = true } = {}) {
    const r = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
    const accent = enabled ? (color || this.theme.accent) : this.theme.muted;
    const textCol = enabled ? this.theme.text : this.theme.muted;

    ctx.save();
    // Subtle outer focus/hover plate
    traceChamferRect(ctx, x, y, w, h, 4);
    ctx.fillStyle = (focused || active) ? this.theme.bgElevated : this.theme.bgPanel;
    ctx.fill();
    ctx.strokeStyle = focused ? accent : (active ? this.theme.borderAccent || accent : this.theme.edge);
    ctx.lineWidth = focused ? 2 : 1;
    ctx.stroke();

    // Top row: uppercase label left + crisp percentage right
    ctx.font = `700 11px ${FONT_DISPLAY}`;
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    ctx.fillStyle = textCol;
    ctx.fillText(label.toUpperCase(), x + 10, y + 6);

    ctx.font = `600 11.5px ${FONT_MONO}`;
    ctx.textAlign = "right";
    ctx.fillStyle = accent;
    ctx.fillText(valueText ?? `${Math.round(r * 100)}%`, x + w - 10, y + 5.5);

    // Bottom track & segmented fill
    const tx = x + 10;
    const tw = Math.max(16, w - 20);
    const th = 8;
    const ty = y + h - 14;
    ctx.fillStyle = this.theme.bgVoid;
    ctx.fillRect(tx, ty, tw, th);
    ctx.strokeStyle = this.theme.edge;
    ctx.lineWidth = 1;
    ctx.strokeRect(tx + 0.5, ty + 0.5, tw - 1, th - 1);

    const fillW = Math.round(tw * r);
    if (fillW > 0) {
      ctx.fillStyle = accent;
      ctx.fillRect(tx + 1, ty + 1, Math.max(0, fillW - 2), th - 2);
      // Subtle tick notches across track
      ctx.fillStyle = this.theme.bgVoid;
      for (let i = 1; i < 10; i++) {
        const nx = Math.round(tx + (tw * i) / 10);
        if (nx < tx + fillW - 1) ctx.fillRect(nx, ty + 1, 1, th - 2);
      }
    }

    // Precision chamfered thumb handle
    const kx = tx + tw * r;
    const kw = 10;
    const kh = 16;
    const ky = ty + th * 0.5 - kh * 0.5;
    traceChamferRect(ctx, kx - kw * 0.5, ky, kw, kh, 2);
    ctx.fillStyle = (focused || active) ? this.theme.text : this.theme.bgElevated;
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.textBaseline = "alphabetic";
    ctx.restore();
  }

  /** Integrated radar minimap with docked bezel header and live sweep cone. */
  minimap(ctx, x, y, w, h, tiles, mapW, mapH, px, py, exitX, exitY, exitOpen, { title = null, sweepTime = 0 } = {}) {
    const headH = title ? 24 : 0;
    this.panel(ctx, x, y, w, h, { chamfer: 8, header: title, headerColor: exitOpen ? this.theme.ok : this.theme.muted });
    const pad = 8;
    const ix = x + pad;
    const iy = y + headH + pad;
    const iw = w - pad * 2;
    const ih = h - headH - pad * 2;
    const cw = iw / mapW;
    const ch = ih / mapH;

    // Crosshair tactical grid
    ctx.save();
    ctx.beginPath();
    ctx.rect(ix, iy, iw, ih);
    ctx.clip();
    ctx.strokeStyle = this.theme.edge;
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(ix + iw * 0.5, iy); ctx.lineTo(ix + iw * 0.5, iy + ih);
    ctx.moveTo(ix, iy + ih * 0.5); ctx.lineTo(ix + iw, iy + ih * 0.5);
    ctx.stroke();

    for (let ty = 0; ty < mapH; ty++) {
      for (let tx = 0; tx < mapW; tx++) {
        const raw = tiles[ty * mapW + tx] || 0;
        const tid = raw & 0xf;
        if (tid === 1) continue;
        ctx.fillStyle = tid === 2 ? this.theme.bio : tid === 3 ? (exitOpen ? this.theme.ok : this.theme.danger) : this.theme.track;
        ctx.fillRect(ix + tx * cw, iy + ty * ch, Math.ceil(cw), Math.ceil(ch));
      }
    }

    // Optional live sonar sweep line
    if (sweepTime > 0) {
      const ang = (sweepTime * 0.0018) % (Math.PI * 2);
      const cx = ix + px * cw;
      const cy = iy + py * ch;
      const r = Math.max(iw, ih) * 0.65;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, ang - 0.5, ang);
      ctx.closePath();
      ctx.fillStyle = exitOpen ? (this.theme.sweepOk || "rgba(75, 196, 138, 0.16)") : (this.theme.sweepWarn || "rgba(226, 160, 63, 0.14)");
      ctx.fill();
    }

    // Exit beacon
    ctx.fillStyle = exitOpen ? this.theme.ok : this.theme.danger;
    ctx.fillRect(ix + exitX * cw, iy + exitY * ch, Math.max(5, cw), Math.max(5, ch));
    // Player beacon
    ctx.fillStyle = this.theme.text;
    ctx.beginPath();
    ctx.arc(ix + px * cw, iy + py * ch, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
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
      const col = tone === "danger" ? "var(--bui-danger-fg)" : tone === "warn" ? "var(--bui-warn-fg)" : tone === "ok" ? "var(--bui-ok-fg)" : "var(--bui-accent-fg)";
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

function rgbaWord(c) {
  const r = (c >>> 24) & 0xff;
  const g = (c >>> 16) & 0xff;
  const b = (c >>> 8) & 0xff;
  const a = (c & 0xff) / 255;
  return `rgba(${r},${g},${b},${a.toFixed(3)})`;
}

/** Decodes a `"BUI1"` binary snapshot stream (ABI v1, op codes 1..20) from WASM linear memory. */
export function decodeBuiSnapshot(u32, f32) {
  if (!u32 || u32.length < 4 || (u32[0] >>> 0) !== BUI_MAGIC || (u32[1] >>> 0) !== 1) return null;
  const themeId = u32[2] >>> 0;
  const count = u32[3] >>> 0;
  if (u32.length < 4 + count * 10) return null;
  const cmds = [];
  for (let i = 0; i < count; i++) {
    const o = 4 + i * 10;
    cmds.push({
      op: u32[o] >>> 0,
      x: f32[o + 1], y: f32[o + 2], w: f32[o + 3], h: f32[o + 4],
      color: u32[o + 5] >>> 0,
      accent: u32[o + 6] >>> 0,
      val: f32[o + 7],
      auxA: u32[o + 8] >>> 0,
      auxB: u32[o + 9] >>> 0,
    });
  }
  return { themeId, cmds };
}

/** Shared Canvas 2D renderer for any `"BUI1"` stream (op codes 1..20, including editor controls). */
export function renderBuiStream(ctx, cmds, labels = {}, cui = null, skin = null) {
  const isDd = skin === "dd";
  const ddDisplay = '"Cinzel", Georgia, serif';
  const ddBody = '"Alegreya", Georgia, serif';
  const ddMono = '"Kode Mono", ui-monospace, Menlo, monospace';
  const drawRivet = (x, y) => {
    ctx.fillStyle = "#0a0705";
    ctx.fillRect(x - 1, y - 1, 4, 4);
    ctx.fillStyle = "#b58638";
    ctx.fillRect(x, y, 2, 2);
  };
  let clipDepth = 0;
  ctx.save();
  for (const c of cmds) {
    if (c.op === 12) {
      ctx.save(); ctx.beginPath(); ctx.rect(c.x, c.y, c.w, c.h); ctx.clip(); clipDepth++;
    } else if (c.op === 13) {
      if (clipDepth > 0) { ctx.restore(); clipDepth--; }
    } else if (c.op === 1) {
      if (isDd) {
        const g = ctx.createLinearGradient(c.x, c.y, c.x, c.y + c.h);
        g.addColorStop(0, "rgba(33, 24, 18, 0.96)");
        g.addColorStop(1, "rgba(15, 11, 8, 0.98)");
        ctx.fillStyle = g;
        ctx.fillRect(c.x, c.y, c.w, c.h);
        ctx.fillStyle = "rgba(236, 197, 117, 0.16)";
        ctx.fillRect(c.x + 1, c.y + 1, Math.max(0, c.w - 2), 1);
        ctx.strokeStyle = "#634416";
        ctx.lineWidth = 1.25;
        ctx.strokeRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1);
        if (c.w > 28 && c.h > 28) {
          drawRivet(c.x + 4, c.y + 4);
          drawRivet(c.x + c.w - 6, c.y + 4);
          drawRivet(c.x + 4, c.y + c.h - 6);
          drawRivet(c.x + c.w - 6, c.y + c.h - 6);
        }
      } else if (cui && c.h > 4) cui.panel(ctx, c.x, c.y, c.w, c.h, { chamfer: 6, accentBorder: rgbaWord(c.accent) });
      else { ctx.fillStyle = rgbaWord(c.color); ctx.fillRect(c.x, c.y, c.w, c.h); ctx.strokeStyle = rgbaWord(c.accent); ctx.strokeRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1); }
    } else if (c.op === 2 || c.op === 10 || c.op === 15) {
      ctx.fillStyle = isDd && c.op === 2 ? "rgba(26, 19, 14, 0.9)" : rgbaWord(c.color);
      ctx.fillRect(c.x, c.y, c.w, c.h);
    } else if (c.op === 3) {
      ctx.strokeStyle = isDd ? "#b58638" : rgbaWord(c.color);
      ctx.lineWidth = c.val > 1.5 ? 2 : 1;
      ctx.strokeRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1);
    } else if (c.op === 4) {
      ctx.fillStyle = isDd ? "#120c08" : rgbaWord(c.color);
      ctx.fillRect(c.x, c.y, c.w, c.h);
      ctx.fillStyle = rgbaWord(c.accent);
      ctx.fillRect(c.x + 1, c.y + 1, Math.max(0, c.w * Math.max(0, Math.min(1, c.val)) - 2), c.h - 2);
      if (isDd) {
        ctx.strokeStyle = "#634416";
        ctx.lineWidth = 1;
        ctx.strokeRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1);
      }
    } else if (c.op === 5) {
      ctx.fillStyle = isDd ? "#634416" : rgbaWord(c.color);
      ctx.fillRect(c.x, c.y + 4, c.w, Math.max(2, c.h - 8));
    } else if (c.op === 6 || c.op === 7 || c.op === 14) {
      if (isDd) {
        const isPlay = c.auxA === 1 || c.auxA === 2;
        const isDanger = c.auxA === 9;
        const bg = ctx.createLinearGradient(c.x, c.y, c.x, c.y + c.h);
        if (isDanger) { bg.addColorStop(0, "#68181a"); bg.addColorStop(1, "#390a0c"); }
        else if (isPlay) { bg.addColorStop(0, "#24573b"); bg.addColorStop(1, "#122e1f"); }
        else { bg.addColorStop(0, "#35281f"); bg.addColorStop(1, "#1b140f"); }
        ctx.fillStyle = bg;
        ctx.fillRect(c.x, c.y, c.w, c.h);
        ctx.fillStyle = "rgba(248, 224, 168, 0.22)";
        ctx.fillRect(c.x + 1, c.y + 1, Math.max(0, c.w - 2), 1);
        ctx.fillStyle = "#080503";
        ctx.fillRect(c.x, c.y + c.h - 2, c.w, 2);
        ctx.strokeStyle = isDanger ? "#d13832" : isPlay ? "#55d48e" : (c.val > 0.5 ? "#ecc575" : "#8b662b");
        ctx.lineWidth = 1.15;
        ctx.strokeRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1);
        if (c.op === 14 && c.val > 0.5) {
          ctx.fillStyle = "#ecc575";
          ctx.fillRect(c.x + 1, c.y + c.h - 3, Math.max(0, c.w - 2), 2);
        }
      } else {
        ctx.fillStyle = rgbaWord(c.color); ctx.fillRect(c.x, c.y, c.w, c.h);
        ctx.strokeStyle = rgbaWord(c.accent); ctx.lineWidth = 1; ctx.strokeRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1);
        if (c.op === 14 && c.val > 0.5) { ctx.fillStyle = rgbaWord(c.accent); ctx.fillRect(c.x, c.y + c.h - 3, c.w, 3); }
      }
    } else if (c.op === 8) {
      const txt = labels[c.auxA] ?? "";
      if (txt) {
        if (isDd) {
          const isHeader = c.auxA === 14 || c.auxA === 15 || c.auxA === 16;
          ctx.font = isHeader ? `700 11px ${ddDisplay}` : `700 10.5px ${ddDisplay}`;
          ctx.fillStyle = isHeader ? "#ecc575" : "#f2e4c6";
          ctx.textBaseline = "middle";
          ctx.fillText(txt, c.x + (isHeader ? 10 : 7), c.y + c.h * 0.5 - (isHeader ? 0 : 0.5));
        } else {
          ctx.font = `600 12px ${FONT_DISPLAY}`;
          ctx.fillStyle = rgbaWord(c.color);
          ctx.textBaseline = "middle";
          ctx.fillText(txt, c.x + 6, c.y + c.h * 0.5);
        }
      }
    } else if (c.op === 11) {
      const ty = c.y + c.h * 0.5 - 3;
      ctx.fillStyle = isDd ? "#0e0a07" : rgbaWord(c.color); ctx.fillRect(c.x, ty, c.w, 6);
      const r = Math.max(0, Math.min(1, c.val));
      ctx.fillStyle = isDd ? "#b58638" : rgbaWord(c.accent); ctx.fillRect(c.x, ty, c.w * r, 6);
      ctx.fillStyle = isDd ? "#ecc575" : rgbaWord(c.accent);
      ctx.fillRect(c.x + c.w * r - 4, ty - 5, 8, 16);
      if (isDd) { ctx.strokeStyle = "#0a0705"; ctx.lineWidth = 1; ctx.strokeRect(c.x + c.w * r - 4, ty - 5, 8, 16); }
    } else if (c.op === 16) { // SplitHandle
      ctx.fillStyle = isDd ? "#120d09" : rgbaWord(c.color);
      ctx.fillRect(c.x, c.y, c.w, c.h);
      if (isDd) {
        ctx.fillStyle = "#634416";
        if (c.auxA === 0) ctx.fillRect(c.x + c.w * 0.5 - 0.5, c.y, 1, c.h);
        else ctx.fillRect(c.x, c.y + c.h * 0.5 - 0.5, c.w, 1);
        ctx.fillStyle = "#ecc575";
        if (c.auxA === 0) {
          ctx.fillRect(c.x + c.w * 0.5 - 1.5, c.y + c.h * 0.42, 3, c.h * 0.16);
        } else {
          ctx.fillRect(c.x + c.w * 0.42, c.y + c.h * 0.5 - 1.5, c.w * 0.16, 3);
        }
      } else {
        ctx.fillStyle = rgbaWord(c.accent);
        if (c.auxA === 0) ctx.fillRect(c.x + c.w * 0.5 - 1, c.y + c.h * 0.35, 2, c.h * 0.3);
        else ctx.fillRect(c.x + c.w * 0.35, c.y + c.h * 0.5 - 1, c.w * 0.3, 2);
      }
    } else if (c.op === 17) { // CheckboxBox
      ctx.fillStyle = isDd ? "#0d0906" : "#0d1311";
      ctx.fillRect(c.x, c.y, c.w, c.h);
      ctx.strokeStyle = isDd ? "#b58638" : rgbaWord(c.accent);
      ctx.lineWidth = 1.4;
      ctx.strokeRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1);
      if ((c.auxB & 1) !== 0) {
        ctx.fillStyle = isDd ? "#55d48e" : rgbaWord(c.color);
        ctx.fillRect(c.x + 3.5, c.y + 3.5, Math.max(2, c.w - 7), Math.max(2, c.h - 7));
      }
      const txt = labels[c.auxA] ?? "";
      if (txt) {
        ctx.font = isDd ? `600 13px ${ddBody}` : `600 12px ${FONT_SANS}`;
        ctx.fillStyle = isDd ? "#f2e4c6" : "#ebe6d6";
        ctx.textBaseline = "middle";
        ctx.fillText(txt, c.x + c.w + 8, c.y + c.h * 0.5);
      }
    } else if (c.op === 18) { // TreeRow
      const selected = (c.auxB & 1) !== 0;
      if (isDd) {
        ctx.fillStyle = selected ? "rgba(181, 134, 56, 0.2)" : "rgba(16, 12, 9, 0.45)";
        ctx.fillRect(c.x, c.y, c.w, c.h);
        if (selected) {
          ctx.fillStyle = "#ecc575";
          ctx.fillRect(c.x, c.y, 3, c.h);
          ctx.fillStyle = "rgba(236, 197, 117, 0.28)";
          ctx.fillRect(c.x, c.y + c.h - 1, c.w, 1);
        } else {
          ctx.fillStyle = "rgba(99, 68, 22, 0.24)";
          ctx.fillRect(c.x + 6, c.y + c.h - 1, Math.max(0, c.w - 12), 1);
        }
      } else {
        ctx.fillStyle = rgbaWord(c.color); ctx.fillRect(c.x, c.y, c.w, c.h);
        if (selected) { ctx.fillStyle = rgbaWord(c.accent); ctx.fillRect(c.x, c.y, 3, c.h); }
      }
      const ix = c.x + c.val + 8;
      if ((c.auxB & 2) !== 0) {
        ctx.fillStyle = isDd ? "#ecc575" : rgbaWord(c.accent);
        ctx.beginPath();
        if ((c.auxB & 4) !== 0) { ctx.moveTo(ix, c.y + c.h * 0.38); ctx.lineTo(ix + 8, c.y + c.h * 0.38); ctx.lineTo(ix + 4, c.y + c.h * 0.68); }
        else { ctx.moveTo(ix + 1, c.y + c.h * 0.3); ctx.lineTo(ix + 7, c.y + c.h * 0.5); ctx.lineTo(ix + 1, c.y + c.h * 0.7); }
        ctx.closePath(); ctx.fill();
      }
      const txt = labels[c.auxA] ?? "";
      if (txt) {
        ctx.font = isDd ? `${selected ? 700 : 500} 11.5px ${ddMono}` : `600 12px ${FONT_MONO}`;
        ctx.fillStyle = isDd ? (selected ? "#fff2cf" : "#d4c29e") : (selected ? "#f7f3e6" : "#b4beb1");
        ctx.textBaseline = "middle";
        ctx.fillText(txt, ix + 14, c.y + c.h * 0.5);
      }
    } else if (c.op === 19) { // DropdownBox
      ctx.fillStyle = isDd ? "#120c08" : rgbaWord(c.color);
      ctx.fillRect(c.x, c.y, c.w, c.h);
      ctx.strokeStyle = isDd ? "#b58638" : rgbaWord(c.accent);
      ctx.lineWidth = 1.2;
      ctx.strokeRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1);
      if (isDd) {
        ctx.fillStyle = rgbaWord(c.color);
        ctx.fillRect(c.x + 5, c.y + 5, 6, Math.max(4, c.h - 10));
      }
      const txt = labels[c.auxA] ?? "";
      if (txt) {
        ctx.font = isDd ? `600 11.5px ${ddMono}` : `600 12px ${FONT_MONO}`;
        ctx.fillStyle = isDd ? "#f2e4c6" : "#ebe6d6";
        ctx.textBaseline = "middle";
        ctx.fillText(txt, c.x + (isDd ? 16 : 8), c.y + c.h * 0.5);
      }
      ctx.fillStyle = isDd ? "#ecc575" : rgbaWord(c.accent);
      ctx.beginPath();
      ctx.moveTo(c.x + c.w - 15, c.y + c.h * 0.4);
      ctx.lineTo(c.x + c.w - 7, c.y + c.h * 0.4);
      ctx.lineTo(c.x + c.w - 11, c.y + c.h * 0.65);
      ctx.closePath();
      ctx.fill();
    } else if (c.op === 20) { // DragField
      ctx.fillStyle = isDd ? "#100b08" : rgbaWord(c.color);
      ctx.fillRect(c.x, c.y, c.w, c.h);
      ctx.strokeStyle = isDd ? "#634416" : rgbaWord(c.accent);
      ctx.lineWidth = 1.2;
      ctx.strokeRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1);
      ctx.fillStyle = isDd ? "#b58638" : rgbaWord(c.accent);
      ctx.fillRect(c.x, c.y + c.h - 2, c.w, 2);
      const lbl = labels[c.auxA] ?? "VAL";
      ctx.font = isDd ? `600 11px ${ddMono}` : `600 11.5px ${FONT_MONO}`;
      ctx.textBaseline = "middle";
      ctx.fillStyle = isDd ? "#d4c29e" : "#9aa898";
      ctx.fillText(lbl, c.x + 8, c.y + c.h * 0.5);
      ctx.textAlign = "right";
      ctx.fillStyle = isDd ? "#fff2cf" : "#f7f3e6";
      ctx.fillText(c.val.toFixed(2), c.x + c.w - 8, c.y + c.h * 0.5);
      ctx.textAlign = "left";
    }
  }
  while (clipDepth > 0) { ctx.restore(); clipDepth--; }
  ctx.restore();
}

