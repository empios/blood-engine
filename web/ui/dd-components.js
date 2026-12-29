// Darkest Dungeon x Hearthstone sculptural UI primitives (zero Lucide clones, zero SaaS boxes).
// Provides solid woodcut heraldic SVG glyphs, 3D tilt+flip card physics (adapted from 21st.dev
// tilt-card / flip-card patterns), interactive torchlight room dimming, and a bespoke Canvas 2D
// combat HUD tray renderer.

export const DD_GLYPHS = {
  hp: '<path d="M12 2.2c.6 2.8 4.9 6.6 6.2 10.1a6.4 6.4 0 1 1-12.4 0C7.1 8.8 11.4 5 12 2.2Zm-1.2 11.4a1.6 1.6 0 0 0-1.9 1.6c0 1.4 1 2.7 2.5 2.9-.8-.8-1.2-2.2-.6-4.5Z"/>',
  shield: '<path d="M12 1.8 3.2 5v6.4c0 5.1 3.7 9 8.8 10.8 5.1-1.8 8.8-5.7 8.8-10.8V5L12 1.8Zm0 3.3 5.5 2v4.1c0 3.2-2.2 6-5.5 7.4V5.1Z"/>',
  ammo: '<path d="M5.5 19.5h4.2V9.8L8.4 4.2 7.6 3.5l-.8.7-1.3 5.6v9.7Zm8.8 0h4.2V9.8l-1.3-5.6-.8-.7-.8.7-1.3 5.6v9.7ZM5 20.5h5.2v1.8H5v-1.8Zm8.8 0H19v1.8h-5.2v-1.8Z"/>',
  power: '<path d="M14.2 1.5 4.2 13.2h5.9l-2 9.3L19.8 10h-6l.4-8.5Z"/>',
  noise: '<path d="M4 9.5H2v5h2l4.8 4V5.5L4 9.5Zm7.8-4.2-1.4 1.4 4.6 5.3-4.6 5.3 1.4 1.4 6-6.7-6-6.7Zm4.2-2.1-1.3 1.3 5.1 7.5-5.1 7.5 1.3 1.3L22.5 12 16 3.2Z"/>',
  bio: '<path d="M12 9.6a2.4 2.4 0 1 1 0 4.8 2.4 2.4 0 0 1 0-4.8Zm0-7.4c2.8 0 5.1 2.1 5.4 4.8l-2.3.4a3.1 3.1 0 0 0-6.2 0l-2.3-.4c.3-2.7 2.6-4.8 5.4-4.8ZM4.4 19.8c-1.4-2.4-.7-5.5 1.5-7l1.5 1.8a3.1 3.1 0 0 0 3.1 5.3l-.8 2.2c-2.5.4-4.1-.3-5.3-2.3Zm15.2 0c-1.2 2-2.8 2.7-5.3 2.3l-.8-2.2a3.1 3.1 0 0 0 3.1-5.3l1.5-1.8c2.2 1.5 2.9 4.6 1.5 7Z"/>',
  fire: '<path d="M12.6 1.8c.5 3.6-2 5.4-2 8.2 0 1 .6 1.8 1.4 2.1 1-2.5 3.3-3.7 3.7-6.4 2.8 2.7 4.3 5.8 4.3 8.8 0 4.3-3.5 7.7-8 7.7s-8-3.3-8-7.4c0-3.3 2.1-6.5 4.5-8.5-.1 1.7.4 3.1 1.2 3.8-.5-3.2.8-6.4 2.9-8.3ZM12 19.4a3.1 3.1 0 0 0 3.1-3.1c0-1.6-1-2.6-2.1-3.8-.5 1.6-1.8 2.1-2.6 1.4-.9 1-1.5 1.9-1.5 2.9A3 3 0 0 0 12 19.4Z"/>',
  skull: '<path d="M12 2.2C6.8 2.2 3.5 5.9 3.5 10.6c0 2.7 1.2 4.8 3 6.2V21h2.4v-2.4h1.7V21h2.8v-2.4h1.7V21h2.4v-4.2c1.8-1.4 3-3.5 3-6.2 0-4.7-3.3-8.4-8.5-8.4ZM8.6 13.6 6.2 11l3-1.4 1.2 2.6-1.8 1.4Zm6.8 0-1.8-1.4 1.2-2.6 3 1.4-2.4 2.6ZM12 16.5l-1.5-1.6L12 13.3l1.5 1.6L12 16.5Z"/>',
  key: '<path d="M7.6 10.2a5.2 5.2 0 1 0 0 10.4 5.2 5.2 0 0 0 4.8-3.2L15 15l1.4 1.4 2-2-1.4-1.4 1.8-1.8 2.1 2.1 1.7-1.7-3.8-3.8-7.4 7.4a5.2 5.2 0 0 0-3.8-5Zm0 3a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4Z"/>',
  medkit: '<path d="M8.5 3.5h7l1 3.5h4.2L22 19.8l-1.4 1.4H3.4L2 19.8 3.3 7h4.2l1-3.5ZM10 5.5 9.6 7h4.8L14 5.5h-4ZM10.4 9.5v3H7.5v3.2h2.9v3h3.2v-3h2.9v-3.2h-2.9v-3h-3.2Z"/>',
  eye: '<path d="M12 5.2C6.4 5.2 2.3 9 1 12c1.3 3 5.4 6.8 11 6.8s9.7-3.8 11-6.8c-1.3-3-5.4-6.8-11-6.8Zm0 10.8a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm0-6.8c-.9 0-1.3 1.4-1.3 2.8s.4 2.8 1.3 2.8 1.3-1.4 1.3-2.8-.4-2.8-1.3-2.8Z"/>',
  save: '<path d="M5.5 2.5h13l1.5 2v14.8l-1.5 2.2h-13L4 19.3V4.5l1.5-2Zm2.3 4.2v1.8h8.4V6.7H7.8Zm0 3.8v1.8h8.4v-1.8H7.8Zm4.2 3.3a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z"/>',
  load: '<path d="M12 2.5 5.8 9.2h4v6.3h4.4V9.2h4L12 2.5ZM3 15.8v5.7h18v-5.7h-3v2.9H6v-2.9H3Z"/>',
  audio: '<path d="M12 2.5c-3.6 0-6.2 2.7-6.2 6.8v4.9L3.5 17v1.8h17V17l-2.3-2.8V9.3c0-4.1-2.6-6.8-6.2-6.8Zm0 19.7a2.6 2.6 0 0 0 2.5-2.1h-5a2.6 2.6 0 0 0 2.5 2.1Z"/>',
  mute: '<path d="M12 2.5a6 6 0 0 0-3.4 1l10.2 10.2V9.3c0-4.1-2.6-6.8-6.8-6.8ZM3.3 4.4 2 5.7 5.8 9.5v4.7L3.5 17v1.8h12.2l3.8 3.8 1.3-1.3L3.3 4.4ZM12 22.2a2.6 2.6 0 0 0 2.5-2.1h-5a2.6 2.6 0 0 0 2.5 2.1Z"/>',
  replay: '<path d="M12 2.5a9.4 9.4 0 0 0-7.2 3.4L2.5 3.6v6.8h6.8L6.8 7.9a6.6 6.6 0 1 1-1.3 5.5l-2.9.6A9.5 9.5 0 1 0 12 2.5Z"/>',
  compass: '<path d="M12 1.2 14.8 9.2 22.8 12l-8 2.8L12 22.8l-2.8-8-8-2.8 8-2.8L12 1.2Zm0 7.6a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4Z"/>',
  target: '<path d="M11 1.5v3.2A7.3 7.3 0 0 0 4.7 11H1.5v2h3.2A7.3 7.3 0 0 0 11 19.3v3.2h2v-3.2A7.3 7.3 0 0 0 19.3 13h3.2v-2h-3.2A7.3 7.3 0 0 0 13 4.7V1.5h-2ZM12 8.2 15.8 12 12 15.8 8.2 12 12 8.2Z"/>',
  lock: '<path d="M12 2.2A5.3 5.3 0 0 0 6.7 7.5V10H4.2L3 11.2v9.5L4.2 22h15.6l1.2-1.3v-9.5L19.8 10h-2.5V7.5A5.3 5.3 0 0 0 12 2.2Zm0 2.6a2.7 2.7 0 0 1 2.7 2.7V10H9.3V7.5A2.7 2.7 0 0 1 12 4.8Zm0 8.5a2 2 0 0 1 1 3.7v2.4h-2V17a2 2 0 0 1 1-3.7Z"/>',
  unlock: '<path d="M12 2.2a5.3 5.3 0 0 0-5.1 3.9l2.6.7A2.7 2.7 0 0 1 14.7 7.5V10H4.2L3 11.2v9.5L4.2 22h15.6l1.2-1.3v-9.5L19.8 10h-2.5V7.5A5.3 5.3 0 0 0 12 2.2Zm0 11.1a2 2 0 0 1 1 3.7v2.4h-2V17a2 2 0 0 1 1-3.7Z"/>',
};

export const DD_GLYPH_NAMES = Object.keys(DD_GLYPHS);

export function ddGlyphSvg(name, size = 20, cls = "") {
  const path = DD_GLYPHS[name] || DD_GLYPHS.compass;
  const cAttr = cls ? ` class="${cls}"` : "";
  return `<svg${cAttr} xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${path}</svg>`;
}

/** Draw the exact same solid woodcut silhouette inside Canvas 2D via Path2D. */
export function drawDdGlyphCanvas(ctx, name, cx, cy, size = 22, color = "#e2b866") {
  const svgStr = DD_GLYPHS[name] || DD_GLYPHS.compass;
  const m = svgStr.match(/d="([^"]+)"/);
  if (!m) return;
  ctx.save();
  ctx.translate(cx - size * 0.5, cy - size * 0.5);
  const s = size / 24;
  ctx.scale(s, s);
  ctx.fillStyle = color;
  ctx.fill(new Path2D(m[1]), "evenodd");
  ctx.restore();
}

/** Interactive 21st.dev-inspired 3D pointer tilt + candlelit sheen + click-to-flip cards. */
export function mountTiltFlipCards(root = document) {
  const cards = root.querySelectorAll("[data-tcg-card]");
  cards.forEach((card) => {
    const canFlip = card.hasAttribute("data-flip");
    let rx = 0, ry = 0, raf = 0;

    const apply = () => {
      raf = 0;
      card.style.setProperty("--dd-rx", `${rx.toFixed(2)}deg`);
      card.style.setProperty("--dd-ry", `${ry.toFixed(2)}deg`);
    };

    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      ry = (px - 0.5) * 14;
      rx = (0.5 - py) * 11;
      card.style.setProperty("--dd-mx", `${(px * 100).toFixed(1)}%`);
      card.style.setProperty("--dd-my", `${(py * 100).toFixed(1)}%`);
      card.style.setProperty("--dd-sheen", "1");
      if (!raf) raf = requestAnimationFrame(apply);
    });

    card.addEventListener("pointerleave", () => {
      rx = 0;
      ry = 0;
      card.style.setProperty("--dd-sheen", "0");
      if (!raf) raf = requestAnimationFrame(apply);
    });

    if (canFlip) {
      const toggleFlip = (e) => {
        if (e.target.closest("a, button")) return;
        const flipped = card.getAttribute("data-flipped") === "true";
        card.setAttribute("data-flipped", String(!flipped));
        card.setAttribute("aria-pressed", String(!flipped));
      };
      card.addEventListener("click", toggleFlip);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          if (e.target.closest("a, button")) return;
          e.preventDefault();
          toggleFlip(e);
        }
      });
    }
  });
}

/** Interactive Darkest Dungeon torch altar: actually dims/warms the entire room! */
export function mountTorchAltar(inputEl, valueEl, stateLabelEl) {
  if (!inputEl) return () => {};
  const applyTorch = (val) => {
    const v = Math.max(0, Math.min(100, Number(val)));
    document.documentElement.style.setProperty("--dd-torch", (0.28 + (v / 100) * 0.72).toFixed(3));
    document.documentElement.style.setProperty("--dd-torch-warm", (v / 100).toFixed(3));
    if (valueEl) valueEl.textContent = `${v} / 100`;
    if (stateLabelEl) {
      stateLabelEl.textContent = v >= 76 ? "JASNY PŁOMIEŃ" : v >= 51 ? "PÓŁMROK" : v >= 26 ? "ZGAŚNIĘCIE" : "CAŁKOWITA CIEMNOŚĆ";
    }
  };
  inputEl.addEventListener("input", () => applyTorch(inputEl.value));
  applyTorch(inputEl.value);
  return applyTorch;
}

/** Brand-new Canvas 2D Darkest Dungeon x Hearthstone Combat Tray HUD renderer. */
export function createDdHudRenderer(canvas, getState, portraitImg = null) {
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;
  const hitRegions = [];

  const embers = Array.from({ length: 24 }, (_, i) => ({
    x: ((i * 89) % 100) / 100,
    y: ((i * 53) % 100) / 100,
    r: 1 + (i % 3) * 0.7,
    v: 0.000018 + (i % 5) * 0.000006,
  }));

  function chamferPoly(x, y, w, h, c) {
    ctx.beginPath();
    ctx.moveTo(x + c, y);
    ctx.lineTo(x + w - c, y);
    ctx.lineTo(x + w, y + c);
    ctx.lineTo(x + w, y + h - c);
    ctx.lineTo(x + w - c, y + h);
    ctx.lineTo(x + c, y + h);
    ctx.lineTo(x, y + h - c);
    ctx.lineTo(x, y + c);
    ctx.closePath();
  }

  function drawRivet(x, y) {
    const rg = ctx.createRadialGradient(x - 1, y - 1, 0.5, x, y, 4);
    rg.addColorStop(0, "#f2d282");
    rg.addColorStop(0.55, "#8f6522");
    rg.addColorStop(1, "#180f07");
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(x, y, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawIronCrown(cx, cy, r, stressRatio) {
    ctx.save();
    ctx.translate(cx, cy);
    const rays = 7;
    const hot = stressRatio >= 0.7;
    for (let i = 0; i < rays; i++) {
      const ang = -Math.PI + (i / (rays - 1)) * Math.PI;
      const inner = r * 0.45;
      const outer = r * (i % 2 === 0 ? 1.15 : 0.85) + (hot ? Math.sin(performance.now() * 0.01 + i) * 3 : 0);
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang - 0.14) * inner, Math.sin(ang - 0.14) * inner);
      ctx.lineTo(Math.cos(ang) * outer, Math.sin(ang) * outer);
      ctx.lineTo(Math.cos(ang + 0.14) * inner, Math.sin(ang + 0.14) * inner);
      ctx.closePath();
      ctx.fillStyle = hot ? "#e84a3e" : stressRatio > 0.35 ? "#d99f3f" : "#6f6356";
      ctx.fill();
      ctx.strokeStyle = "#0e0806";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.46, Math.PI, 0, false);
    ctx.lineTo(-r * 0.46, 0);
    ctx.closePath();
    ctx.fillStyle = "#221a15";
    ctx.fill();
    ctx.strokeStyle = hot ? "#f2a080" : "#b58638";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  function render(t) {
    hitRegions.length = 0;
    const st = getState();
    const torchFrac = (st.torch ?? 80) / 100;
    const hpRatio = Math.max(0, Math.min(1, st.hp / 100));
    const ghostRatio = Math.max(hpRatio, Math.min(1, (st.ghostHp ?? st.hp) / 100));
    const stress = st.stress ?? 4;

    // 1. Candlelit slate/walnut dungeon battle-mat background
    ctx.fillStyle = "#100b08";
    ctx.fillRect(0, 0, W, H);
    const lantern = ctx.createRadialGradient(W * 0.5, -20, 20, W * 0.5, H * 0.5, W * 0.58);
    lantern.addColorStop(0, `rgba(226, 152, 54, ${(0.1 + 0.24 * torchFrac).toFixed(3)})`);
    lantern.addColorStop(0.55, `rgba(48, 28, 16, ${(0.22 + 0.2 * torchFrac).toFixed(3)})`);
    lantern.addColorStop(1, "rgba(6, 4, 3, 0.96)");
    ctx.fillStyle = lantern;
    ctx.fillRect(0, 0, W, H);

    // Subtle wood plank seams
    ctx.strokeStyle = "rgba(0, 0, 0, 0.42)";
    ctx.lineWidth = 2;
    for (let py = 54; py < H; py += 66) {
      ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(W, py); ctx.stroke();
    }

    // Floating forge embers
    for (const em of embers) {
      const ex = ((em.x + Math.sin(t * 0.0005 + em.y * 12) * 0.02 + 1) % 1) * W;
      const ey = ((em.y - t * em.v) % 1 + 1) % 1 * H;
      ctx.fillStyle = `rgba(246, 178, 72, ${(0.18 + 0.45 * torchFrac).toFixed(2)})`;
      ctx.beginPath(); ctx.arc(ex, ey, em.r, 0, Math.PI * 2); ctx.fill();
    }

    // Outer heavy iron & brass battle tray
    chamferPoly(14, 18, W - 28, H - 36, 12);
    const trayBg = ctx.createLinearGradient(0, 18, 0, H - 18);
    trayBg.addColorStop(0, "#241c16");
    trayBg.addColorStop(0.5, "#17110d");
    trayBg.addColorStop(1, "#0d0907");
    ctx.fillStyle = trayBg;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#8a6226";
    ctx.stroke();
    chamferPoly(18, 22, W - 36, H - 44, 9);
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(242, 206, 126, 0.25)";
    ctx.stroke();
    drawRivet(28, 32); drawRivet(W - 28, 32); drawRivet(28, H - 32); drawRivet(W - 28, H - 32);

    // 2. Left Section: Gothic Portrait Well + Iron Crown + Blood HP + Stress Diamonds
    const px = 38, py = 46, pw = 128, ph = 148;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(px, py + ph);
    ctx.lineTo(px, py + 34);
    ctx.quadraticCurveTo(px, py, px + pw * 0.5, py - 6);
    ctx.quadraticCurveTo(px + pw, py, px + pw, py + 34);
    ctx.lineTo(px + pw, py + ph);
    ctx.closePath();
    ctx.fillStyle = "#0a0705";
    ctx.fill();
    ctx.save();
    ctx.clip();
    if (portraitImg && portraitImg.complete && portraitImg.naturalWidth > 0) {
      // Crop hero silhouette from hub_runner.webp centered-left
      const iw = portraitImg.naturalWidth, ih = portraitImg.naturalHeight;
      ctx.drawImage(portraitImg, iw * 0.14, ih * 0.08, iw * 0.42, ih * 0.85, px, py - 6, pw, ph + 10);
      const pv = ctx.createRadialGradient(px + pw * 0.5, py + ph * 0.4, 16, px + pw * 0.5, py + ph * 0.5, pw * 0.8);
      pv.addColorStop(0, "rgba(0,0,0,0)");
      pv.addColorStop(1, "rgba(8,5,3,0.72)");
      ctx.fillStyle = pv;
      ctx.fillRect(px, py - 6, pw, ph + 10);
    }
    ctx.restore();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = st.hp <= 25 ? "#c9302c" : "#b58638";
    ctx.stroke();
    ctx.restore();

    // Iron Crown crest perched above portrait arch
    drawIronCrown(px + pw * 0.5, py + 4, 24, stress / 10);

    // Nameplate under portrait
    ctx.fillStyle = "#c9a86b";
    ctx.fillRect(px - 4, py + ph - 12, pw + 8, 24);
    ctx.strokeStyle = "#26180c";
    ctx.lineWidth = 2;
    ctx.strokeRect(px - 4, py + ph - 12, pw + 8, 24);
    ctx.font = '900 13px "Cinzel", Georgia, serif';
    ctx.textAlign = "center";
    ctx.fillStyle = "#1b1108";
    ctx.fillText("RIG-04", px + pw * 0.5, py + ph + 4.5);

    // 3. Vitality Bar (Blood-filled recessed trough + ghost damage + Death's Door skull)
    const mx = 194, my = 56, mw = 358;
    ctx.font = '800 13px "Cinzel", Georgia, serif';
    ctx.textAlign = "left";
    ctx.fillStyle = st.hp <= 25 ? "#f06e64" : "#f2e4c6";
    ctx.fillText(st.hp <= 25 ? "BRAMA ŚMIERCI" : "WITALNOŚĆ", mx, my);
    ctx.font = '700 13px "Kode Mono", monospace';
    ctx.textAlign = "right";
    ctx.fillStyle = "#e8c47a";
    ctx.fillText(`${Math.round(st.hp)} / 100`, mx + mw, my);

    // Bar trough
    const by = my + 10, bh = 22;
    ctx.fillStyle = "#080504";
    ctx.fillRect(mx, by, mw, bh);
    // Ghost damage trail
    ctx.fillStyle = "rgba(232, 168, 72, 0.45)";
    ctx.fillRect(mx + 2, by + 2, (mw - 4) * ghostRatio, bh - 4);
    // Glossy blood fill
    const hpg = ctx.createLinearGradient(0, by, 0, by + bh);
    hpg.addColorStop(0, st.hp <= 25 ? "#f0564a" : "#c7312e");
    hpg.addColorStop(0.55, "#8f191b");
    hpg.addColorStop(1, "#450809");
    ctx.fillStyle = hpg;
    ctx.fillRect(mx + 2, by + 2, (mw - 4) * hpRatio, bh - 4);
    // Iron notch dividers across the blood bar
    ctx.strokeStyle = "rgba(10, 6, 4, 0.72)";
    ctx.lineWidth = 2;
    for (let i = 1; i < 10; i++) {
      const ix = mx + (mw / 10) * i;
      ctx.beginPath(); ctx.moveTo(ix, by); ctx.lineTo(ix, by + bh); ctx.stroke();
    }
    ctx.strokeStyle = "#8f6522";
    ctx.lineWidth = 2;
    ctx.strokeRect(mx, by, mw, bh);

    // 10 Darkest Dungeon Stress Diamond Pips
    const sy = by + 40;
    ctx.font = '800 12px "Cinzel", Georgia, serif';
    ctx.textAlign = "left";
    ctx.fillStyle = "#cbb894";
    ctx.fillText("STRES", mx, sy + 10);
    for (let i = 0; i < 10; i++) {
      const dx = mx + 72 + i * 28;
      const dy = sy + 6;
      const lit = i < stress;
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = lit ? (stress >= 8 ? "#f26152" : "#f5e8c8") : "#1a1410";
      ctx.strokeStyle = lit ? "#b58638" : "#4d3e30";
      ctx.lineWidth = 1.6;
      ctx.fillRect(-6, -6, 12, 12);
      ctx.strokeRect(-6, -6, 12, 12);
      ctx.restore();
    }

    // 4. Center-Bottom: 4 Carved Ability Plaques (Woodcut Silhouettes)
    const skills = [
      { key: "1", icon: "ammo", label: "STRZAŁ" },
      { key: "2", icon: "fire", label: "ZAPŁON" },
      { key: "3", icon: "medkit", label: "SZTYF" },
      { key: "4", icon: "shield", label: "GARDA" },
    ];
    skills.forEach((sk, idx) => {
      const sx = mx + idx * 72;
      const sTop = 132;
      const ss = 60;
      const active = st.activeSkill === idx;
      ctx.fillStyle = active ? "#462019" : "#18120e";
      ctx.fillRect(sx, sTop, ss, ss);
      ctx.lineWidth = active ? 3 : 2;
      ctx.strokeStyle = active ? "#f0ca72" : "#6c4e20";
      ctx.strokeRect(sx, sTop, ss, ss);
      drawDdGlyphCanvas(ctx, sk.icon, sx + ss * 0.5, sTop + ss * 0.44, 24, active ? "#fff1cf" : "#c8ab77");
      ctx.font = '700 12px "Kode Mono", monospace';
      ctx.textAlign = "left";
      ctx.fillStyle = active ? "#ffe39a" : "#9c8767";
      ctx.fillText(sk.key, sx + 5, sTop + 14);
      hitRegions.push({ x: sx, y: sTop, w: ss, h: ss, action: "skill", index: idx });
    });

    // Brass Hearthstone AP Crystal Tray (right beside skills)
    const apX = mx + 306, apY = 132;
    ctx.font = '800 12px "Cinzel", Georgia, serif';
    ctx.textAlign = "left";
    ctx.fillStyle = "#e2b866";
    ctx.fillText(`AP ${st.ap} / 4`, apX, apY + 11);
    for (let i = 0; i < 4; i++) {
      const cx = apX + 12 + (i % 2) * 26;
      const cy = apY + 32 + Math.floor(i / 2) * 22;
      const filled = i < st.ap;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.beginPath();
      ctx.moveTo(0, -9); ctx.lineTo(8, 0); ctx.lineTo(0, 9); ctx.lineTo(-8, 0);
      ctx.closePath();
      ctx.fillStyle = filled ? "#cf322d" : "#1c1612";
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = filled ? "#f4d284" : "#5a4630";
      ctx.stroke();
      ctx.restore();
    }

    // 5. Right Column: Dungeon Room Corridor Map + Hearthstone Wax-Seal End-Turn Orb
    const mapX = 602, mapY = 50, mapW = 248, mapH = 148;
    chamferPoly(mapX, mapY, mapW, mapH, 6);
    ctx.fillStyle = "#0b0806";
    ctx.fill();
    ctx.strokeStyle = "#6e4e20";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = '800 12px "Cinzel", Georgia, serif';
    ctx.textAlign = "left";
    ctx.fillStyle = "#cbb894";
    ctx.fillText("MAPA KORYTARZA", mapX + 14, mapY + 22);

    // 5 Darkest Dungeon connected rooms
    const rooms = [
      { rx: 32, ry: 78, kind: "done" },
      { rx: 84, ry: 78, kind: "here" },
      { rx: 136, ry: 78, kind: "fight" },
      { rx: 188, ry: 54, kind: "loot" },
      { rx: 188, ry: 106, kind: "boss" },
    ];
    ctx.strokeStyle = "#5c4324";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(mapX + 32, mapY + 78);
    ctx.lineTo(mapX + 136, mapY + 78);
    ctx.lineTo(mapX + 188, mapY + 54);
    ctx.moveTo(mapX + 136, mapY + 78);
    ctx.lineTo(mapX + 188, mapY + 106);
    ctx.stroke();
    rooms.forEach((rm) => {
      const rx = mapX + rm.rx, ry = mapY + rm.ry;
      ctx.fillStyle = rm.kind === "here" ? "#e2b866" : rm.kind === "boss" ? "#a62425" : rm.kind === "loot" ? "#287c4e" : "#2b2119";
      ctx.fillRect(rx - 10, ry - 10, 20, 20);
      ctx.strokeStyle = rm.kind === "here" ? "#fff3d0" : "#8c6628";
      ctx.lineWidth = 2;
      ctx.strokeRect(rx - 10, ry - 10, 20, 20);
      if (rm.kind === "boss") drawDdGlyphCanvas(ctx, "skull", rx, ry, 13, "#f7e2c4");
      if (rm.kind === "loot") drawDdGlyphCanvas(ctx, "key", rx, ry, 13, "#f7e2c4");
    });

    // Bottom hallway hint
    ctx.font = '600 12px "Kode Mono", monospace';
    ctx.fillStyle = "#aa9672";
    ctx.fillText(`POCHODNIA ${st.torch}%  TURA ${st.turn}`, mapX + 14, mapY + mapH - 12);

    // Hearthstone signature End-Turn wax seal orb
    const orbX = 958, orbY = 124, orbR = 60;
    ctx.save();
    ctx.beginPath(); ctx.arc(orbX, orbY, orbR + 10, 0, Math.PI * 2);
    ctx.fillStyle = "#1c1510"; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = "#9c722c"; ctx.stroke();

    const og = ctx.createRadialGradient(orbX - 16, orbY - 18, 6, orbX, orbY, orbR);
    og.addColorStop(0, "#e35447");
    og.addColorStop(0.55, "#9c1c1e");
    og.addColorStop(1, "#450809");
    ctx.beginPath(); ctx.arc(orbX, orbY, orbR - 2, 0, Math.PI * 2);
    ctx.fillStyle = og; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = "#f0cc7a"; ctx.stroke();

    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.arc(orbX, orbY, orbR - 12, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255, 232, 186, 0.45)";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = '900 14px "Cinzel", Georgia, serif';
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff1d0";
    ctx.fillText("KONIEC", orbX, orbY - 2);
    ctx.fillText("TURY", orbX, orbY + 16);
    ctx.restore();
    hitRegions.push({ x: orbX - orbR, y: orbY - orbR, w: orbR * 2, h: orbR * 2, action: "endTurn" });
  }

  function hitTest(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    const x = ((clientX - r.left) / r.width) * W;
    const y = ((clientY - r.top) / r.height) * H;
    return hitRegions.find((h) => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) || null;
  }

  return { render, hitTest };
}
