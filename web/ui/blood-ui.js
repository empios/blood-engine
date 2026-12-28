// BloodUI v1.0 — Dedicated zero-dependency Canvas 2D + DOM game UI library for blood-engine.
// Matches pure Blood `engine_ui` (ui/src/*.blood) themes, 9-slice geometry, and BUI1 draw lists.

export const BUI_MAGIC = 0x42554931; // "BUI1"

export const BUI_THEMES = {
  bsl4: {
    name: "BSL-4 Bunker",
    bgVoid: "#060807",
    bgPanel: "#131916",
    bgElevated: "#1c2420",
    edge: "#344038",
    brass: "#b89e64",
    text: "#ddd9cc",
    muted: "#98a193",
    accent: "#5ec29f",
    ap: "#c9d955",
    warn: "#d99c26",
    danger: "#d13e34",
    bio: "#8cb336",
  },
  amber: {
    name: "Clinical Amber",
    bgVoid: "#0b0805",
    bgPanel: "#1b150e",
    bgElevated: "#281f14",
    edge: "#5c4830",
    brass: "#d4a652",
    text: "#f2e2bf",
    muted: "#ba9f72",
    accent: "#e8a838",
    ap: "#f2cf5b",
    warn: "#f08f35",
    danger: "#d94a38",
    bio: "#8eb84a",
  },
  sepia: {
    name: "Archive Sepia",
    bgVoid: "#0f0b08",
    bgPanel: "#221a14",
    bgElevated: "#2f241c",
    edge: "#66503a",
    brass: "#c9a25e",
    text: "#ede2cc",
    muted: "#b09e82",
    accent: "#c9a25e",
    ap: "#e2be6c",
    warn: "#d9822b",
    danger: "#b0322e",
    bio: "#82a34b",
  },
  crt: {
    name: "Biohazard CRT",
    bgVoid: "#030905",
    bgPanel: "#0b1810",
    bgElevated: "#122519",
    edge: "#2a6140",
    brass: "#8bc27a",
    text: "#cef5d8",
    muted: "#72ab84",
    accent: "#5ce08a",
    ap: "#d7e84f",
    warn: "#d9c641",
    danger: "#e05044",
    bio: "#9ff038",
  },
};

export const FONT_MONO = '"IBM Plex Mono", "JetBrains Mono", ui-monospace, monospace';
export const FONT_DISP = '"Barlow Condensed", "Chakra Petch", "Bahnschrift", system-ui, sans-serif';

// 20 crisp tactical vector icons (normalized 0..24 viewBox) for SVG & Canvas 2D.
const ICON_PATHS = {
  hp: '<path d="M12 20s-7-4.4-7-9.6A4 4 0 0 1 12 7.8a4 4 0 0 1 7 2.6C19 15.6 12 20 12 20Z"/>',
  shield: '<path d="M12 3 5 6v5.5C5 16 8 19.6 12 21c4-1.4 7-5 7-9.5V6l-7-3Z"/>',
  ammo: '<path d="M8 10V6l1.5-3 1.5 3v4v10H8V10Zm5 0V6l1.5-3 1.5 3v4v10h-3V10Z"/>',
  power: '<path d="M13 2 5 13h6l-1 9 9-12h-6l0-8Z"/>',
  noise: '<path d="M5 10h3l4-4v12l-4-4H5v-4Zm10.5-1.5a4.5 4.5 0 0 1 0 7m2.8-9.5a8.5 8.5 0 0 1 0 12"/>',
  bio: '<circle cx="12" cy="12" r="2.2"/><path d="M12 3a4.5 4.5 0 0 0-3.2 7.7M20 16.5a4.5 4.5 0 0 0-6.5-4.1M4 16.5a4.5 4.5 0 0 1 6.5-4.1"/>',
  fire: '<path d="M12 3c2 3.2 5 5.6 5 10a5 5 0 1 1-10 0c0-2.6 1.5-4.4 2.5-5.7.2 1.8 1.2 2.4 1.2 2.4S10.2 6.2 12 3Z"/>',
  skull: '<path d="M12 3a7 7 0 0 0-7 7c0 2.5 1.3 4.6 3.2 5.8V19h7.6v-3.2C17.7 14.6 19 12.5 19 10a7 7 0 0 0-7-7Z"/><circle cx="9.3" cy="10.5" r="1.3"/><circle cx="14.7" cy="10.5" r="1.3"/>',
  key: '<circle cx="8" cy="12" r="4"/><path d="M12 12h9m-3 0v3m-3-3v2"/>',
  medkit: '<rect x="3" y="6" width="18" height="14" rx="1"/><path d="M9 6V4h6v2M12 9v8M8 13h8"/>',
  eye: '<path d="M2.5 12S6.5 6 12 6s9.5 6 9.5 6-4 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.6"/>',
  save: '<path d="M5 4h11l3 3v13H5V4Zm3 0v5h7V4M8 20v-6h8v6"/>',
  load: '<path d="M4 7h6l2 2h8v10H4V7Zm8 4v5m0-5-2.5 2.5M12 11l2.5 2.5"/>',
  audio: '<path d="M4 9h4l4-4v14l-4-4H4V9Zm11 0a4 4 0 0 1 0 6"/>',
  mute: '<path d="M4 9h4l4-4v14l-4-4H4V9Zm11 1 5 4m0-4-5 4"/>',
  replay: '<path d="M6 7H3v4m0-4 3.5-2A8 8 0 1 1 4 13"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z"/>',
  target: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/>',
  lock: '<rect x="5" y="10" width="14" height="10" rx="1"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  unlock: '<rect x="5" y="10" width="14" height="10" rx="1"/><path d="M8 10V7a4 4 0 0 1 7.6-1.6"/>',
};

export const ICON_NAMES = Object.keys(ICON_PATHS);

export function iconSvg(name, size = 18, stroke = "currentColor") {
  const body = ICON_PATHS[name] || ICON_PATHS.target;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="1.9" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true">${body}</svg>`;
}

export function drawIcon(ctx, name, cx, cy, size = 16, color = "#ddd9cc") {
  const s = size / 24;
  ctx.save();
  ctx.translate(cx - size * 0.5, cy - size * 0.5);
  ctx.scale(s, s);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.2;
  ctx.lineCap = "square";
  ctx.lineJoin = "miter";
  ctx.beginPath();
  switch (name) {
    case "hp":
      ctx.moveTo(12, 20);
      ctx.bezierCurveTo(5, 15.5, 4, 10, 7.5, 7.5);
      ctx.bezierCurveTo(9.5, 6.2, 11.2, 7.2, 12, 8.6);
      ctx.bezierCurveTo(12.8, 7.2, 14.5, 6.2, 16.5, 7.5);
      ctx.bezierCurveTo(20, 10, 19, 15.5, 12, 20);
      ctx.stroke();
      break;
    case "ammo":
      ctx.fillRect(6.5, 6, 4.2, 14);
      ctx.fillRect(13.3, 6, 4.2, 14);
      ctx.fillRect(7.6, 3, 2, 3);
      ctx.fillRect(14.4, 3, 2, 3);
      break;
    case "shield":
      ctx.moveTo(12, 3);
      ctx.lineTo(5, 6);
      ctx.lineTo(5, 12);
      ctx.lineTo(12, 21);
      ctx.lineTo(19, 12);
      ctx.lineTo(19, 6);
      ctx.closePath();
      ctx.stroke();
      break;
    case "power":
      ctx.moveTo(13, 2);
      ctx.lineTo(5, 13);
      ctx.lineTo(11, 13);
      ctx.lineTo(10, 22);
      ctx.lineTo(19, 10);
      ctx.lineTo(13, 10);
      ctx.closePath();
      ctx.fill();
      break;
    case "bio":
      ctx.arc(12, 12, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(12, 7, 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(8, 15, 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(16, 15, 4, 0, Math.PI * 2);
      ctx.stroke();
      break;
    default:
      ctx.arc(12, 12, 7, 0, Math.PI * 2);
      ctx.moveTo(12, 2);
      ctx.lineTo(12, 6);
      ctx.moveTo(12, 18);
      ctx.lineTo(12, 22);
      ctx.moveTo(2, 12);
      ctx.lineTo(6, 12);
      ctx.moveTo(18, 12);
      ctx.lineTo(22, 12);
      ctx.stroke();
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
            img.onload = () => {
              out.images[key] = img;
              resolve();
            };
            img.onerror = () => resolve();
            const rel = info.file.replace(/^\.\/assets\/ui\//, "");
            img.src = `${basePath}/${rel}`;
          })
      )
    );
  } catch {
    // Graceful vector fallback when assets are unavailable.
  }
  return out;
}

/** Exact 9-slice renderer preserving corner rivets and bevels at any rectangle size. */
export function drawNineSlice(ctx, img, x, y, w, h, slicePx = 34, dstSlicePx = 18) {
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

  // Corners
  ctx.drawImage(img, 0, 0, sx, sy, x, y, dx, dy);
  ctx.drawImage(img, sw - sx, 0, sx, sy, x + w - dx, y, dx, dy);
  ctx.drawImage(img, 0, sh - sy, sx, sy, x, y + h - dy, dx, dy);
  ctx.drawImage(img, sw - sx, sh - sy, sx, sy, x + w - dx, y + h - dy, dx, dy);
  // Edges
  if (dmw > 0) {
    ctx.drawImage(img, sx, 0, smw, sy, x + dx, y, dmw, dy);
    ctx.drawImage(img, sx, sh - sy, smw, sy, x + dx, y + h - dy, dmw, dy);
  }
  if (dmh > 0) {
    ctx.drawImage(img, 0, sy, sx, smh, x, y + dy, dx, dmh);
    ctx.drawImage(img, sw - sx, sy, sx, smh, x + w - dx, y + dy, dx, dmh);
  }
  // Center
  if (dmw > 0 && dmh > 0) {
    ctx.drawImage(img, sx, sy, smw, smh, x + dx, y + dy, dmw, dmh);
  }
  return true;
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

  panel(ctx, x, y, w, h, { dstSlice = 16, accentBorder = null } = {}) {
    const img = this.assets?.images?.panelFrame;
    if (!drawNineSlice(ctx, img, x, y, w, h, 34, dstSlice)) {
      ctx.fillStyle = this.theme.bgPanel;
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = accentBorder || this.theme.edge;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, w, h);
    } else if (accentBorder) {
      ctx.save();
      ctx.strokeStyle = accentBorder;
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.45;
      ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);
      ctx.restore();
    }
  }

  bar(ctx, x, y, w, h, ratio, color, { label = "", valueText = "", segments = 10, icon = null } = {}) {
    const r = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
    const headOffset = label || icon ? 15 : 0;
    if (icon) drawIcon(ctx, icon, x + 7, y + 6, 12, color);
    if (label) {
      ctx.font = `700 11px ${FONT_MONO}`;
      ctx.textAlign = "left";
      ctx.fillStyle = this.theme.muted;
      ctx.fillText(label, x + (icon ? 18 : 0), y + 10);
    }
    if (valueText) {
      ctx.font = `700 11px ${FONT_MONO}`;
      ctx.textAlign = "right";
      ctx.fillStyle = color;
      ctx.fillText(valueText, x + w, y + 10);
    }
    const by = y + headOffset;
    const bh = Math.max(8, h - headOffset);
    ctx.fillStyle = this.theme.bgVoid;
    ctx.fillRect(x, by, w, bh);
    const fillW = Math.round(w * r);
    if (fillW > 0) {
      ctx.fillStyle = color;
      ctx.fillRect(x + 1, by + 1, Math.max(0, fillW - 2), bh - 2);
      ctx.fillStyle = "rgba(255,255,255,0.16)";
      ctx.fillRect(x + 1, by + 1, Math.max(0, fillW - 2), Math.max(2, Math.floor((bh - 2) * 0.35)));
    }
    if (segments > 1) {
      ctx.fillStyle = this.theme.bgVoid;
      for (let i = 1; i < segments; i++) {
        ctx.fillRect(x + Math.round((w * i) / segments) - 1, by, 2, bh);
      }
    }
    ctx.strokeStyle = this.theme.edge;
    ctx.lineWidth = 1;
    ctx.strokeRect(x, by, w, bh);
  }

  ledStrip(ctx, x, y, w, h, lit, total, color) {
    const gap = 3;
    const pw = Math.max(4, (w - gap * (total - 1)) / Math.max(1, total));
    for (let i = 0; i < total; i++) {
      const px = x + i * (pw + gap);
      ctx.fillStyle = i < lit ? color : this.theme.bgVoid;
      ctx.fillRect(px, y, pw, h);
      ctx.strokeStyle = i < lit ? this.theme.text : this.theme.edge;
      ctx.lineWidth = 1;
      ctx.strokeRect(px, y, pw, h);
    }
  }

  slot(ctx, x, y, size, icon, qty = null, hotkey = null, active = false) {
    const img = this.assets?.images?.slotBezel;
    if (!drawNineSlice(ctx, img, x, y, size, size, 22, 10)) {
      ctx.fillStyle = this.theme.bgVoid;
      ctx.fillRect(x, y, size, size);
      ctx.strokeStyle = active ? this.theme.accent : this.theme.edge;
      ctx.strokeRect(x, y, size, size);
    }
    if (active) {
      ctx.strokeStyle = this.theme.accent;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 2, y + 2, size - 4, size - 4);
    }
    if (icon) drawIcon(ctx, icon, x + size * 0.5, y + size * 0.5, Math.round(size * 0.44), active ? this.theme.ap : this.theme.text);
    if (hotkey) {
      ctx.font = `700 10px ${FONT_MONO}`;
      ctx.textAlign = "left";
      ctx.fillStyle = this.theme.muted;
      ctx.fillText(hotkey, x + 5, y + 12);
    }
    if (qty !== null) {
      ctx.font = `700 11px ${FONT_MONO}`;
      ctx.textAlign = "right";
      ctx.fillStyle = this.theme.ap;
      ctx.fillText(String(qty), x + size - 5, y + size - 5);
    }
  }

  badge(ctx, x, y, text, color) {
    ctx.font = `700 10px ${FONT_MONO}`;
    const tw = ctx.measureText(text).width;
    const bw = tw + 14;
    ctx.fillStyle = this.theme.bgVoid;
    ctx.fillRect(x, y, bw, 20);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, bw, 20);
    ctx.textAlign = "left";
    ctx.fillStyle = color;
    ctx.fillText(text, x + 7, y + 13.5);
  }

  minimap(ctx, x, y, w, h, tiles, mapW, mapH, px, py, exitX, exitY, exitOpen) {
    this.panel(ctx, x, y, w, h, { dstSlice: 10 });
    const pad = 10;
    const cw = (w - pad * 2) / mapW;
    const ch = (h - pad * 2) / mapH;
    for (let ty = 0; ty < mapH; ty++) {
      for (let tx = 0; tx < mapW; tx++) {
        const raw = tiles[ty * mapW + tx] || 0;
        const tid = raw & 0xf;
        if (tid === 1) continue;
        ctx.fillStyle = tid === 2 ? this.theme.bio : tid === 3 ? (exitOpen ? this.theme.accent : this.theme.danger) : "#2a352f";
        ctx.fillRect(x + pad + tx * cw, y + pad + ty * ch, Math.ceil(cw), Math.ceil(ch));
      }
    }
    ctx.fillStyle = exitOpen ? this.theme.accent : this.theme.warn;
    ctx.fillRect(x + pad + exitX * cw - 1, y + pad + exitY * ch - 1, Math.max(4, cw + 2), Math.max(4, ch + 2));
    ctx.fillStyle = this.theme.ap;
    ctx.beginPath();
    ctx.arc(x + pad + px * cw, y + pad + py * ch, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function createDialogController(dialogEl) {
  if (!dialogEl) return { open: () => {}, close: () => {} };
  // Light-dismiss progressive fallback for browsers without <dialog closedby>.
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
    push(message, { tone = "accent", durationMs = 2600, icon = "eye" } = {}) {
      if (!containerEl) return;
      const colVar = tone === "danger" ? "var(--bui-danger-hi)" : tone === "warn" ? "var(--bui-warn)" : tone === "bio" ? "var(--bui-bio)" : "var(--bui-accent)";
      const el = document.createElement("div");
      el.className = "bui-toast";
      el.id = `bui-toast-${++seq}`;
      el.style.setProperty("--toast-color", colVar);
      el.setAttribute("role", "status");
      el.innerHTML = `${iconSvg(icon, 16, colVar)}<span></span>`;
      el.querySelector("span").textContent = message;
      containerEl.appendChild(el);
      window.setTimeout(() => el.remove(), durationMs);
    },
  };
}
