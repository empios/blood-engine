// Procedural 2.5D tactical bunker renderer for Bunkier 2D (zero external image deps).
// Synthesizes weathered steel deck plates, grates, extruded bulkhead walls,
// animated bio-vats, heavy airlock blast doors, top-down operative/infected sprites,
// contact shadows, and atmospheric lighting.

function hash2(x, y, salt = 0) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(salt, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function addGrain(ctx, w, h, alpha = 0.08, seed = 1) {
  for (let i = 0; i < Math.floor(w * h * 0.14); i++) {
    const rx = Math.floor(hash2(i, seed, 11) * w);
    const ry = Math.floor(hash2(i, seed, 17) * h);
    const bright = hash2(i, seed, 23) > 0.5;
    ctx.fillStyle = bright ? `rgba(220,232,218,${alpha * 0.55})` : `rgba(0,0,0,${alpha})`;
    ctx.fillRect(rx, ry, 1, 1);
  }
}

export function createBunkerAtlas(tileSize = 64) {
  const S = Math.max(48, Math.round(tileSize));

  // 4 weathered floor variants
  const floors = [];
  for (let v = 0; v < 4; v++) {
    const c = makeCanvas(S, S);
    const g = c.getContext("2d");

    // Base cold gunmetal-olive slab
    g.fillStyle = v === 2 ? "#181d1a" : "#1a211e";
    g.fillRect(0, 0, S, S);

    // Subtle diagonal directional wear
    const grad = g.createLinearGradient(0, 0, S, S);
    grad.addColorStop(0, "rgba(255,255,255,0.035)");
    grad.addColorStop(1, "rgba(0,0,0,0.14)");
    g.fillStyle = grad;
    g.fillRect(0, 0, S, S);

    if (v === 1) {
      // Industrial slotted metal floor grate over dark shaft
      g.fillStyle = "#0e1311";
      g.fillRect(5, 5, S - 10, S - 10);
      g.fillStyle = "#222b27";
      for (let sy = 8; sy < S - 8; sy += 6) {
        g.fillRect(6, sy, S - 12, 3);
        g.fillStyle = "rgba(255,255,255,0.06)";
        g.fillRect(6, sy, S - 12, 1);
        g.fillStyle = "#222b27";
      }
      g.strokeStyle = "#2b3530";
      g.lineWidth = 1.5;
      g.strokeRect(5, 5, S - 10, S - 10);
    } else if (v === 2) {
      // Cracked concrete deck with slight oil/moisture stain
      const og = g.createRadialGradient(S * 0.6, S * 0.45, 2, S * 0.6, S * 0.45, S * 0.42);
      og.addColorStop(0, "rgba(5,8,6,0.42)");
      og.addColorStop(1, "rgba(5,8,6,0)");
      g.fillStyle = og;
      g.fillRect(0, 0, S, S);
      g.strokeStyle = "rgba(6,9,7,0.55)";
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(S * 0.18, S * 0.25);
      g.lineTo(S * 0.42, S * 0.48);
      g.lineTo(S * 0.52, S * 0.62);
      g.lineTo(S * 0.72, S * 0.7);
      g.stroke();
    } else if (v === 3) {
      // Deck plate with faded amber service stripe
      g.fillStyle = "rgba(217,156,38,0.16)";
      g.fillRect(0, S - 9, S, 4);
      g.fillStyle = "rgba(18,22,20,0.45)";
      for (let x = 0; x < S; x += 12) {
        g.beginPath();
        g.moveTo(x, S - 9);
        g.lineTo(x + 6, S - 9);
        g.lineTo(x + 2, S - 5);
        g.lineTo(x - 4, S - 5);
        g.closePath();
        g.fill();
      }
    }

    // Panel seam bevel + corner bolts
    g.strokeStyle = "rgba(0,0,0,0.45)";
    g.lineWidth = 1;
    g.strokeRect(0.5, 0.5, S - 1, S - 1);
    g.strokeStyle = "rgba(210,224,212,0.05)";
    g.beginPath();
    g.moveTo(1.5, S - 1.5);
    g.lineTo(1.5, 1.5);
    g.lineTo(S - 1.5, 1.5);
    g.stroke();

    // Subtle 4 corner rivets
    g.fillStyle = "#0e1311";
    for (const [rx, ry] of [[5, 5], [S - 6, 5], [5, S - 6], [S - 6, S - 6]]) {
      g.fillRect(rx, ry, 2, 2);
      g.fillStyle = "rgba(210,224,212,0.12)";
      g.fillRect(rx, ry, 1, 1);
      g.fillStyle = "#0e1311";
    }
    addGrain(g, S, S, 0.1, v + 3);
    floors.push(c);
  }

  // Wall roof slab (3 subtle variants: plain armored, vent hatch, pipe seam)
  const wallRoofs = [];
  for (let v = 0; v < 3; v++) {
    const c = makeCanvas(S, S);
    const g = c.getContext("2d");
    g.fillStyle = "#2b332e";
    g.fillRect(0, 0, S, S);
    // Beveled armored top plate
    g.fillStyle = "#343d37";
    g.fillRect(3, 3, S - 6, S - 6);
    g.strokeStyle = "rgba(220,232,218,0.1)";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(3.5, S - 3.5);
    g.lineTo(3.5, 3.5);
    g.lineTo(S - 3.5, 3.5);
    g.stroke();
    g.strokeStyle = "rgba(0,0,0,0.5)";
    g.strokeRect(0.5, 0.5, S - 1, S - 1);

    if (v === 1) {
      // Recessed vent louver
      g.fillStyle = "#181e1b";
      g.fillRect(S * 0.2, S * 0.22, S * 0.6, S * 0.44);
      g.fillStyle = "#2a332e";
      for (let sy = S * 0.26; sy < S * 0.62; sy += 5) {
        g.fillRect(S * 0.24, sy, S * 0.52, 2);
      }
    } else if (v === 2) {
      // Conduit pipe across bunker roof
      g.fillStyle = "#1f2622";
      g.fillRect(0, S * 0.36, S, 8);
      g.fillStyle = "rgba(210,224,212,0.12)";
      g.fillRect(0, S * 0.37, S, 2);
      g.fillStyle = "#4d4534";
      g.fillRect(S * 0.25, S * 0.34, 5, 12);
      g.fillRect(S * 0.72, S * 0.34, 5, 12);
    }

    // Top rivets
    g.fillStyle = "#1b211e";
    for (const [rx, ry] of [[6, 6], [S - 8, 6], [6, S - 8], [S - 8, S - 8]]) {
      g.fillRect(rx, ry, 2.5, 2.5);
    }
    addGrain(g, S, S, 0.12, 40 + v);
    wallRoofs.push(c);
  }

  // Exposed South wall front face (gives crisp 2.5D vertical depth!)
  const wallFace = makeCanvas(S, Math.round(S * 0.34));
  {
    const g = wallFace.getContext("2d");
    const fh = wallFace.height;
    const fg = g.createLinearGradient(0, 0, 0, fh);
    fg.addColorStop(0, "#1c231f");
    fg.addColorStop(0.5, "#151a17");
    fg.addColorStop(1, "#0d110f");
    g.fillStyle = fg;
    g.fillRect(0, 0, S, fh);
    // Vertical steel reinforcement ribs
    g.fillStyle = "rgba(210,224,212,0.08)";
    g.fillRect(0, 0, S, 1);
    for (let x = 8; x < S; x += 16) {
      g.fillStyle = "rgba(0,0,0,0.45)";
      g.fillRect(x, 2, 2, fh - 4);
      g.fillStyle = "rgba(210,224,212,0.06)";
      g.fillRect(x + 2, 2, 1, fh - 4);
    }
    // Baseboard trim line
    g.fillStyle = "#0a0e0c";
    g.fillRect(0, fh - 3, S, 3);
    addGrain(g, S, fh, 0.14, 99);
  }

  // Exposed caution-striped wall front variant
  const wallFaceHazard = makeCanvas(S, wallFace.height);
  {
    const g = wallFaceHazard.getContext("2d");
    const fh = wallFaceHazard.height;
    g.drawImage(wallFace, 0, 0);
    g.save();
    g.beginPath();
    g.rect(0, fh - 7, S, 4);
    g.clip();
    g.fillStyle = "rgba(217,156,38,0.52)";
    g.fillRect(0, fh - 7, S, 4);
    g.fillStyle = "#111613";
    for (let x = -8; x < S + 8; x += 10) {
      g.beginPath();
      g.moveTo(x, fh - 7);
      g.lineTo(x + 5, fh - 7);
      g.lineTo(x + 2, fh - 3);
      g.lineTo(x - 3, fh - 3);
      g.closePath();
      g.fill();
    }
    g.restore();
  }

  return { size: S, floors, wallRoofs, wallFace, wallFaceHazard };
}

export function drawBunkerWorld(ctx, s, atlas, timeMs, decals) {
  const ts = s.tileSize;
  const fh = Math.round(ts * 0.34);

  // Pass 1: Floors, bio-vats, airlocks, decals
  for (let y = 0; y < s.mapH; y++) {
    for (let x = 0; x < s.mapW; x++) {
      const raw = s.tiles[y * s.mapW + x];
      const tid = raw & 0xf;
      const wx = x * ts;
      const wy = y * ts;
      if (tid === 1) continue;

      const fv = ((x * 73 ^ y * 131) >>> 0) % 10;
      const fIdx = fv === 0 ? 1 : fv === 1 ? 2 : fv === 2 ? 3 : 0;
      ctx.drawImage(atlas.floors[fIdx], wx, wy, ts, ts);

      if (tid === 2) {
        // Recessed glowing biohazard vat with animated bubbles
        ctx.fillStyle = "#0a120a";
        ctx.fillRect(wx + 3, wy + 3, ts - 6, ts - 6);
        const pulse = 0.72 + Math.sin(timeMs * 0.004 + x * 1.7 + y * 2.3) * 0.14;
        const vg = ctx.createRadialGradient(wx + ts * 0.5, wy + ts * 0.5, 4, wx + ts * 0.5, wy + ts * 0.5, ts * 0.52);
        vg.addColorStop(0, `rgba(148, 214, 58, ${pulse * 0.85})`);
        vg.addColorStop(0.65, `rgba(76, 128, 28, ${pulse * 0.72})`);
        vg.addColorStop(1, "rgba(22, 42, 12, 0.92)");
        ctx.fillStyle = vg;
        ctx.fillRect(wx + 6, wy + 6, ts - 12, ts - 12);
        // Animated acid bubbles
        for (let bi = 0; bi < 3; bi++) {
          const bp = ((timeMs * 0.0008 + bi * 0.37 + hash2(x, y, bi)) % 1);
          const br = 1.5 + Math.sin(bp * Math.PI) * 3.5;
          const bx = wx + 12 + hash2(x, y, bi + 7) * (ts - 24);
          const by = wy + 12 + hash2(x, y, bi + 13) * (ts - 24);
          ctx.strokeStyle = `rgba(218, 255, 130, ${0.55 * Math.sin(bp * Math.PI)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(bx, by, br, 0, Math.PI * 2);
          ctx.stroke();
        }
        // Chipped metal lip border
        ctx.strokeStyle = "rgba(182, 224, 92, 0.45)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(wx + 5.5, wy + 5.5, ts - 11, ts - 11);
      } else if (tid === 3) {
        // Heavy bulkhead airlock blast door
        const open = s.exitOpen;
        const glow = 0.5 + 0.5 * Math.sin(timeMs * 0.005);
        ctx.fillStyle = "#0e1513";
        ctx.fillRect(wx, wy, ts, ts);
        if (open) {
          // Retracted double doors revealing illuminated escape corridor
          const eg = ctx.createRadialGradient(wx + ts * 0.5, wy + ts * 0.5, 4, wx + ts * 0.5, wy + ts * 0.5, ts * 0.72);
          eg.addColorStop(0, `rgba(79, 212, 162, ${0.42 + glow * 0.22})`);
          eg.addColorStop(1, "rgba(12, 26, 22, 0.95)");
          ctx.fillStyle = eg;
          ctx.fillRect(wx + 2, wy + 2, ts - 4, ts - 4);
          // Floor grate steps
          ctx.strokeStyle = "rgba(154, 244, 208, 0.35)";
          ctx.lineWidth = 1.5;
          for (let sOff = 12; sOff < ts - 10; sOff += 10) {
            ctx.beginPath();
            ctx.moveTo(wx + 8, wy + sOff);
            ctx.lineTo(wx + ts - 8, wy + sOff);
            ctx.stroke();
          }
          // Retracted side door slabs
          ctx.fillStyle = "#2b3833";
          ctx.fillRect(wx, wy + 2, 7, ts - 4);
          ctx.fillRect(wx + ts - 7, wy + 2, 7, ts - 4);
        } else {
          // Sealed heavy armored blast door with hydraulic seam
          ctx.fillStyle = "#2f2222";
          ctx.fillRect(wx + 2, wy + 2, ts - 4, ts - 4);
          ctx.fillStyle = "#3f2c2b";
          ctx.fillRect(wx + 4, wy + 6, ts * 0.5 - 5, ts - 12);
          ctx.fillRect(wx + ts * 0.5 + 1, wy + 6, ts * 0.5 - 5, ts - 12);
          ctx.fillStyle = "#161111";
          ctx.fillRect(wx + ts * 0.5 - 1, wy + 2, 2, ts - 4);
          // Caution chevron bars top/bottom
          ctx.fillStyle = "rgba(217, 156, 38, 0.65)";
          ctx.fillRect(wx + 2, wy + 2, ts - 4, 4);
          ctx.fillRect(wx + 2, wy + ts - 6, ts - 4, 4);
        }
        // Status beacon light
        ctx.fillStyle = open ? "#6cf2be" : `rgba(255, 91, 74, ${0.55 + glow * 0.45})`;
        ctx.fillRect(wx + ts * 0.5 - 6, wy + ts * 0.5 - 3, 12, 6);
        ctx.font = `700 8.5px "Kode Mono", monospace`;
        ctx.textAlign = "center";
        ctx.fillStyle = open ? "#d8fff0" : "#ffd6d0";
        ctx.fillText(open ? "EXIT" : "LOCK", wx + ts * 0.5, wy + ts - 9);
      }

      // Subtle contact shadow if north neighbor is a wall!
      if (y > 0 && (s.tiles[(y - 1) * s.mapW + x] & 0xf) === 1) {
        const ao = ctx.createLinearGradient(0, wy, 0, wy + 16);
        ao.addColorStop(0, "rgba(0,0,0,0.58)");
        ao.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = ao;
        ctx.fillRect(wx, wy, ts, 16);
      }
      // Subtle contact shadow if west neighbor is a wall
      if (x > 0 && (s.tiles[y * s.mapW + x - 1] & 0xf) === 1) {
        const ao = ctx.createLinearGradient(wx, 0, wx + 10, 0);
        ao.addColorStop(0, "rgba(0,0,0,0.34)");
        ao.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = ao;
        ctx.fillRect(wx, wy, 10, ts);
      }
    }
  }

  // Persistent blood/ichor decals on floor
  for (const d of decals) {
    ctx.save();
    ctx.globalAlpha = d.alpha;
    ctx.fillStyle = d.col;
    ctx.beginPath();
    ctx.ellipse(d.x, d.y, d.rx, d.ry, d.rot, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Pass 2: Raised 2.5D Bulkhead Walls
  for (let y = 0; y < s.mapH; y++) {
    for (let x = 0; x < s.mapW; x++) {
      const raw = s.tiles[y * s.mapW + x];
      if ((raw & 0xf) !== 1) continue;
      const wx = x * ts;
      const wy = y * ts;
      const southOpen = y + 1 < s.mapH && (s.tiles[(y + 1) * s.mapW + x] & 0xf) !== 1;
      const wh = ((x * 29 + y * 53) >>> 0) % 9;
      const rIdx = wh === 0 ? 1 : wh === 1 ? 2 : 0;
      if (southOpen) {
        ctx.drawImage(atlas.wallRoofs[rIdx], wx, wy, ts, ts - fh);
        const face = ((x + y) & 3) === 0 ? atlas.wallFaceHazard : atlas.wallFace;
        ctx.drawImage(face, wx, wy + ts - fh, ts, fh);
      } else {
        ctx.drawImage(atlas.wallRoofs[rIdx], wx, wy, ts, ts);
      }
    }
  }

  // Pass 3: Soft LOS fog shroud (preserves moody silhouettes of explored walls!)
  for (let y = 0; y < s.mapH; y++) {
    for (let x = 0; x < s.mapW; x++) {
      const raw = s.tiles[y * s.mapW + x];
      const vis = (raw & 16) !== 0;
      if (!vis) {
        const tid = raw & 0xf;
        ctx.fillStyle = tid === 1 ? "rgba(4, 7, 6, 0.56)" : "rgba(4, 7, 6, 0.80)";
        ctx.fillRect(x * ts, y * ts, ts, ts);
      }
    }
  }
}

export function drawPickupSprite(ctx, pk, timeMs) {
  ctx.save();
  ctx.translate(pk.x, pk.y);
  const bob = Math.sin(timeMs * 0.004 + pk.x * 0.05) * 1.8;
  ctx.scale(pk.scale, pk.scale);

  // Soft floor light pool
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
  if (pk.kind === 0) {
    glow.addColorStop(0, "rgba(94, 212, 168, 0.42)");
    glow.addColorStop(1, "rgba(94, 212, 168, 0)");
  } else {
    glow.addColorStop(0, "rgba(235, 224, 200, 0.25)");
    glow.addColorStop(1, "rgba(235, 224, 200, 0)");
  }
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(0, bob);
  // Contact shadow
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath();
  ctx.ellipse(0, 10 - bob * 0.5, 10, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (pk.kind === 0) {
    // Octagonal Bio-Core Containment Cell with spinning energy ring
    ctx.fillStyle = "#182420";
    ctx.strokeStyle = "#8cebc8";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + timeMs * 0.0012;
      const r = 11.5;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#5eeab5";
    ctx.beginPath();
    ctx.arc(0, 0, 5.5 + Math.sin(timeMs * 0.008) * 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e8fff6";
    ctx.beginPath();
    ctx.arc(-1.5, -1.5, 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Rounded field surgical medkit case
    ctx.fillStyle = "#e5e0d2";
    ctx.strokeStyle = "#2b302c";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-10, -7.5, 20, 15, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#505852";
    ctx.fillRect(-4, -10.5, 8, 3);
    ctx.fillStyle = "#b8292f";
    ctx.fillRect(-2, -4.5, 4, 9);
    ctx.fillRect(-4.5, -2, 9, 4);
  }
  ctx.restore();
}

export function drawZombieSprite(ctx, z, timeMs, idx) {
  const ai = z.aiState || 0;
  const shamble = Math.sin(timeMs * (ai === 1 ? 0.011 : 0.008) + idx * 1.9);
  const scale = z.kind === 2 ? 1.28 : z.kind === 1 ? 1.0 : 0.96;
  const flash = z.hitFlash > 0;
  const stunned = ai === 3;
  const attacking = ai === 2;
  const dir = z.angle ?? shamble * 0.2;
  const jitterX = stunned ? Math.sin(timeMs * 0.06 + idx) * 1.8 : 0;

  ctx.save();
  ctx.translate(z.x + jitterX, z.y);

  // FSM telegraph rings: ATTACK windup (amber/crimson) & STUN stagger (cyan/white)
  if (attacking) {
    const pulse = 0.5 + 0.5 * Math.sin(timeMs * 0.025);
    ctx.strokeStyle = `rgba(255, 92, 72, ${0.55 + pulse * 0.4})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, (17 + pulse * 6) * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 92, 72, 0.14)";
    ctx.beginPath();
    ctx.arc(0, 0, (17 + pulse * 6) * scale, 0, Math.PI * 2);
    ctx.fill();
  } else if (stunned) {
    ctx.strokeStyle = "rgba(148, 224, 240, 0.85)";
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, 17 * scale, timeMs * 0.01, timeMs * 0.01 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Contact drop shadow
  ctx.fillStyle = "rgba(0,0,0,0.52)";
  ctx.beginPath();
  ctx.ellipse(0, 6, 13 * scale, 9 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(dir);
  ctx.scale(scale, scale);

  const skin = flash ? "#fff5ee" : z.kind === 2 ? "#7a2c26" : z.kind === 1 ? "#8b7830" : "#567042";
  const accent = flash ? "#ffffff" : z.kind === 2 ? "#e25849" : z.kind === 1 ? "#f2cc4b" : "#9be053";
  const reach = shamble * 3.2;

  // Outstretched grasping zombie arms
  ctx.fillStyle = skin;
  ctx.strokeStyle = "#0a0e0c";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(2, -12, 13 + reach, 5, 2.5);
  ctx.roundRect(2, 7, 13 - reach, 5, 2.5);
  ctx.fill();
  ctx.stroke();

  // Hunched organic torso/shoulders
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.ellipse(-2, 0, 10, 12.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glowing bio-pustules / bone plates on back
  if (!flash) {
    ctx.fillStyle = accent;
    if (z.kind === 2) {
      // Heavy brute shoulder bone plates
      ctx.fillStyle = "#c9bfa8";
      ctx.fillRect(-6, -10, 5, 4);
      ctx.fillRect(-6, 6, 5, 4);
    } else if (z.kind === 1) {
      // Pulsing spore sacs
      ctx.beginPath();
      ctx.arc(-5, -5, 3 + Math.abs(shamble), 0, Math.PI * 2);
      ctx.arc(-4, 5, 2.6 + Math.abs(shamble) * 0.8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(-4, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Head + piercing glowing eyes
  ctx.fillStyle = flash ? "#ffffff" : z.kind === 2 ? "#5e211d" : "#405232";
  ctx.beginPath();
  ctx.arc(4, 0, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = z.kind === 2 ? "#ff6854" : "#e8ff64";
  ctx.fillRect(7, -3.2, 2.4, 2);
  ctx.fillRect(7, 1.2, 2.4, 2);

  ctx.restore();

  // Sleek wounded health bar (only when damaged)
  if (z.hp < z.maxHp) {
    const bw = 28 * scale;
    const bx = z.x - bw * 0.5;
    const by = z.y - 18 * scale - 4;
    ctx.fillStyle = "rgba(8,12,10,0.85)";
    ctx.fillRect(bx - 1, by - 1, bw + 2, 5);
    ctx.fillStyle = "#e04c42";
    ctx.fillRect(bx, by, Math.max(2, Math.round(bw * (z.hp / z.maxHp))), 3);
  }
}

export function drawOperativeSprite(ctx, s, timeMs) {
  const clip = s.animClip || 0;
  const frm = s.animFrame || 0;
  const breathe = clip === 0 ? 1 + Math.sin(timeMs * 0.004) * 0.025 : 1.0;
  const stride = clip === 1 ? ((frm & 1) === 0 ? -4.5 : 4.5) : 0;
  const bob = clip === 1 ? ((frm & 1) === 0 ? -1.2 : 1.2) : 0;
  const recoil = clip === 2 ? (frm === 6 ? -5.0 : -2.2) : 0;
  const hurt = clip === 3;
  const hpR = s.hp / 100;
  const spineCol = hpR <= 0.3 ? "#ff5b4a" : hpR <= 0.6 ? "#e2a03f" : "#4bc48a";

  ctx.save();
  ctx.translate(s.px, s.py);

  // Subtle tactical laser sight extending forward from barrel
  if (s.phase === 1 && s.reload <= 0) {
    ctx.save();
    ctx.rotate(s.aimRad);
    const lg = ctx.createLinearGradient(22, 4, 210, 4);
    lg.addColorStop(0, "rgba(255, 88, 72, 0.42)");
    lg.addColorStop(1, "rgba(255, 88, 72, 0)");
    ctx.strokeStyle = lg;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(22, 4);
    ctx.lineTo(210, 4);
    ctx.stroke();
    ctx.restore();
  }

  // Contact drop shadow
  ctx.fillStyle = "rgba(0,0,0,0.52)";
  ctx.beginPath();
  ctx.ellipse(0, 6, 14, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(s.aimRad);

  // Animated boots
  ctx.fillStyle = "#101614";
  ctx.beginPath();
  ctx.roundRect(-8 + stride, -12, 9, 5, 2);
  ctx.roundRect(-8 - stride, 7, 9, 5, 2);
  ctx.fill();

  ctx.scale(breathe, breathe);
  ctx.translate(0, bob);

  // Armored backpack + Dead Space style diegetic spine HP strip!
  ctx.fillStyle = "#1b2421";
  ctx.strokeStyle = "#0b0f0d";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(-14, -7, 8, 14, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#0c110f";
  ctx.fillRect(-12, -5, 3, 10);
  ctx.fillStyle = spineCol;
  const ledH = Math.max(2, Math.round(10 * hpR));
  ctx.fillRect(-12, 5 - ledH, 3, ledH);

  // Shoulders & tactical chest rig
  ctx.fillStyle = hurt ? "#632824" : "#2f3d3a";
  ctx.strokeStyle = hurt ? "#ff6854" : "#0b0f0d";
  ctx.lineWidth = hurt ? 2 : 1.3;
  ctx.beginPath();
  ctx.roundRect(-8, -12.5, 16, 25, 6);
  ctx.fill();
  ctx.stroke();
  // Shoulder pad highlights
  ctx.fillStyle = hurt ? "#8c3732" : "#445753";
  ctx.beginPath();
  ctx.roundRect(-6, -12, 11, 5, 2);
  ctx.roundRect(-6, 7, 11, 5, 2);
  ctx.fill();

  // Tactical rifle/shotgun held forward
  ctx.fillStyle = "#222926";
  ctx.fillRect(6 + recoil, 2, 20, 4.5);
  ctx.fillStyle = "#a8b2a8";
  ctx.fillRect(10 + recoil, 2.5, 14, 1.5);
  // Hand gripping barrel
  ctx.fillStyle = "#3a4945";
  ctx.fillRect(7 + recoil, 1, 6, 6);

  // Helmet + glowing curved visor
  ctx.fillStyle = hurt ? "#7a302c" : "#3a4d49";
  ctx.strokeStyle = "#0a0e0c";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, 8.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Visor glass
  ctx.fillStyle = "#e2b24b";
  ctx.beginPath();
  ctx.arc(2.5, 0, 5.2, -0.85, 0.85);
  ctx.lineTo(1.5, 0);
  ctx.closePath();
  ctx.fill();
  // Headlamp lens dot
  ctx.fillStyle = "#fff7cf";
  ctx.fillRect(6.5, -1.5, 2.5, 3);

  // Layered muzzle flash star + light wash on SHOOT frame
  if (clip === 2 && frm === 6) {
    const mg = ctx.createRadialGradient(28 + recoil, 4, 2, 28 + recoil, 4, 34);
    mg.addColorStop(0, "rgba(255, 248, 196, 0.95)");
    mg.addColorStop(0.35, "rgba(255, 168, 64, 0.6)");
    mg.addColorStop(1, "rgba(255, 110, 40, 0)");
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(28 + recoil, 4, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fffbe0";
    ctx.beginPath();
    ctx.moveTo(25 + recoil, 4);
    ctx.lineTo(42 + recoil, -4);
    ctx.lineTo(36 + recoil, 4);
    ctx.lineTo(42 + recoil, 12);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();

  // Crisp segmented reload ring synced to AnimPlayer RELOAD clip
  if (clip === 4 || s.reload > 0) {
    const pct = Math.max(0.04, Math.min(1, 1 - s.reload / 1.0));
    ctx.strokeStyle = "rgba(8,12,10,0.7)";
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(s.px, s.py, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "#e2a03f";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(s.px, s.py, 24, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * pct);
    ctx.stroke();
  }
}

export function drawWorldAtmosphere(ctx, W, H, timeMs) {
  // Subtle drifting airborne quarantine dust/spores
  ctx.save();
  ctx.fillStyle = "#b8d69a";
  for (let i = 0; i < 24; i++) {
    const px = ((hash2(i, 1, 7) + timeMs * 0.000012 * (1 + (i % 3))) % 1) * W;
    const py = ((hash2(i, 2, 13) + Math.sin(timeMs * 0.0005 + i) * 0.04 + 1) % 1) * H;
    const sz = i % 5 === 0 ? 2 : 1.3;
    ctx.globalAlpha = 0.08 + (i % 3) * 0.05;
    ctx.fillRect(px, py, sz, sz);
  }
  ctx.restore();

  // Deep atmospheric camera vignette (leaves HUD razor crisp on top!)
  const vg = ctx.createRadialGradient(W * 0.5, H * 0.5, H * 0.36, W * 0.5, H * 0.5, W * 0.72);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(2, 5, 4, 0.58)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
}
