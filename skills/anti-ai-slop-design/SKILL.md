---
name: anti-ai-slop-design
description: "Eliminate generic AI-generated UI slop and enforce craft-grade visual hierarchy, typography, surface elevation, spacing math, motion physics, and pre-ship visual audits (distilled from Nutlope/hallmark, rwcod/anti-ai-slop-ui, wwewtech/anti-slop-design, Refero Design, and 21st.dev/Linear craft)."
---

# Anti-AI-Slop Design

Use this skill whenever designing, redesigning, auditing, or polishing web UIs, component libraries, dashboards, portals, or game HUDs.

Distilled from verified community standards:
- `Nutlope/hallmark` (tiered Floor/Reflex/Finish gates, structural variety, zero invented stats)
- `rwcod/anti-ai-slop-ui` (direction before components, AI Slop Score & Distinctiveness gate)
- `wwewtech/anti-slop-design` (1-to-3 hierarchy, 8-state controls, Emil Kowalski motion rules, nested radius math)
- `21st.dev` / Linear / Paperclip dark-mode craft (quiet elevation, specular hairlines, inverted neutral primary CTA)

## 1. The 12 AI-Slop Tells (Hard Rejects)

Never ship these unless the user explicitly asks for them:
1. **Box-in-box-in-box prison bars:** Wrapping every widget, metric, and icon inside its own bright thick bordered rectangle. Prefer elevation shifts and shared `1px` hairlines (`rgba(255,255,255,0.07)` in dark mode).
2. **Screaming tracked-out eyebrow pills:** Uppercase monospace labels (`OVERVIEW`, `SYSTEM ONLINE`, `ZERO DEPENDENCY`) parked above every heading. Drop them or let the heading speak directly.
3. **Badge / color vomit:** Scattering 4 competing neon/pastel outlined chips (`ONLINE`, `4 AP`, `WYŁOM`, `BIO × OGIEŃ`) across a single view. Restrict UI to **one neutral canvas + one surgical accent**; reserve semantic colors strictly for real changing state.
4. **Heavy indigo / purple AI blobs:** Blurred `#6366f1` / purple-pink radial corners or gradient headline text.
5. **Monospace / condensed ALL-CAPS everywhere:** Use a crisp neo-grotesk (`Inter`/`Geist`/system-ui) for headings, UI labels, and body copy; reserve monospace (`tabular-nums`) strictly for numeric metrics, IDs, code, and `<kbd>` chips.
6. **Raw emoji as UI icons:** Always use unified single-weight SVG strokes (`1.5–1.75px`, consistent cap/join).
7. **Decorative hazard stripes / chunky fake-retro rivets:** Tactile skeuomorphism must stay ultra-subtle or opt-in — never plaster loud diagonal stripes or thick green 16px frames around standard web layouts.
8. **Cookie-cutter symmetry:** Avoid `centered hero -> 2 CTAs -> 3 identical glowing cards`. Use asymmetric splits, ledger rows, bento spans, or real live interactive previews.
9. **Fabricated vanity metrics:** Zero fake `+99.9% Uptime` or `10x Faster`. Show real measured numbers or omit.
10. **Duplicated KPIs & card-level filter clutter:** One source of metric truth; place theme/filter controls once at the page/bar level.
11. **Missing interactive states:** Every button, input, tab, and slot needs default, hover, `:focus-visible`, `:active`, disabled, and selected/pressed states.
12. **Sluggish `ease-in` transitions:** Never use `400ms ease-in`. UI feels dead.

## 2. Quiet Precision Dark System (`21st.dev` / Linear Craft)

- **Canvas:** `#09090b` with a whisper-subtle top skylight (`radial-gradient(ellipse 65% 42% at 50% -10%, rgba(255,255,255,0.045), transparent)`).
- **Surface layers:** `#111113` (card/panel) → `#18181b` (elevated/hover/popover). Separate via tonal shift + `1px solid rgba(255,255,255,0.07)` hairline + delicate `inset 0 1px 0 rgba(255,255,255,0.06)` top specular edge.
- **Primary action:** High-contrast neutral invert (`#fafafa` bg, `#09090b` ink on dark; `#09090b` bg, `#fafafa` ink on light).
- **Single brand accent:** One purposeful chromatic hue (e.g., Vermilion `#e5484d` for `blood-engine`) used sparingly (`<= 10%` of viewport area).
- **Text contrast:** Primary `#f4f4f5`, secondary `#a1a1aa`, muted metadata `#71717a` (check `>= 4.5:1` on text).

## 3. Typography & Geometry Math

- **Max 2 families:** Neo-grotesk (`Inter`/`Geist`/system-ui) + Monospace (`JetBrains Mono`/ui-monospace).
- **Tracking table:**
  - Display / H1 (`32px+`): `-0.025em` to `-0.035em`, tight line-height `1.08`, weight `500–600`.
  - Section H2/H3 (`18–26px`): `-0.015em` to `-0.02em`, weight `500–600`.
  - Body (`14–16px`): `0em`, line-height `1.55`, max line width `62–72ch`.
  - Small / UI labels (`12–13px`): `+0.005em` to `+0.01em`.
  - Rare uppercase micro-caps: `+0.06em` to `+0.08em`.
- **Spacing grid:** Strict `4px` / `8px` cadence (`4, 8, 12, 16, 20, 24, 32, 48, 64`).
- **Nested radius math:** `R_inner = max(0, R_outer - padding)` (e.g., `12px` card with `6px` inset → `6px` inner button/media).

## 4. Motion Physics (Emil Kowalski Rules)

- Frequent actions (100+/day): `0ms` (instant).
- Standard micro-interactions (hover, toggle, tab, toast): `120ms – 170ms` using `cubic-bezier(0.23, 1, 0.32, 1)` (punchy `ease-out`).
- Tactile press: `:active:not(:disabled) { transform: scale(0.97); }`.
- Honor `@media (prefers-reduced-motion: no-preference)` for spatial movement and modal entry.

## 5. Pre-Emit 7-Axis Quality Gate (Target >= 4/5 Each)

Before finishing any UI build or redesign, visually inspect real screenshots at `1280×720` (and mobile if relevant) and score:
1. **Anti-Slop Purity** (zero eyebrows, zero badge vomit, zero thick box-in-box, zero purple blob)
2. **Hierarchy & 1-to-3 Rule** (1 dominant focal point, max 3 quiet secondary actions)
3. **Typography Discipline** (crisp grotesk + tabular mono, tight display tracking, <= 72ch)
4. **Spacing & Nested Radius Math** (4px/8px grid, breathing room, hairline dividers)
5. **Surface Craft** (subtle elevation steps, top specular edge, single accent restraint)
6. **Motion & 8-State Controls** (`<= 170ms` ease-out, `:active` scale, crisp `:focus-visible`)
7. **Accessibility & Integrity** (`>= 4.5:1` contrast, semantic HTML, native `<dialog>`, 0 console errors, 0 broken images)

If any axis scores `< 4/5`, fix the highest-impact flaws and re-screenshot before reporting done.
