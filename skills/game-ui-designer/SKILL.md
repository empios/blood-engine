---
name: game-ui-designer
description: "Design and build AAA-grade, diegetic, zero-cliche game UI libraries, HUDs, card dossier layouts, 9-slice assets, and pure engine layout modules for blood-engine (inspired by Dead Space, Darkest Dungeon, Inscryption, Into the Breach, Alien Isolation, and Signalis)."
---

# Game UI Designer (`blood-engine`)

Use this skill whenever designing, auditing, or building game UI systems, HUDs, menus, card layouts, asset packs, or reusable UI libraries inside `blood-engine`.

## 1. Anti-Cliché Design Doctrine

Before writing CSS, Canvas drawing code, or generating assets, reject generic tropes:
- **No genre clones:** Do not copy Hearthstone (oval portraits, blue mana crystals, glossy fantasy gold trims) into horror, sci-fi, or tactical games.
- **No purple-on-dark SaaS dashboards:** Avoid neon violet accents, rainbow glowing borders, gradient headline text, pulsing biscuit pills, or over-nested rounded boxes.
- **Diegetic first:** Every resource bar, slot, or warning should feel like hardware or paperwork inside the world (e.g., riveted gunmetal power cells, segmented biohazard strips, stamped specimen dossiers, sonar/minimap glass).
- **Zero overlapping text:** Design explicit bounding rects at `1280×720` with safe outer margins (`>= 16px`), reserved widths for dynamic numbers (`tabular-nums`), and clear min-gaps (`>= 8px`) between adjacent widgets.

## 2. Cohesive Visual Direction & 3-Tier Tokens

Define **three tiers** of CSS/Blood tokens (`tokens` → `semantic` → `component`) supporting switchable themes without duplicating layout rules:
1. **Tier 1 (Material Palette):** void obsidian, dark olive gunmetal, brushed steel edges, oxidized brass/amber, bone parchment text, muted sage labels, signal crimson, serum teal, bio-chartreuse.
2. **Tier 2 (Semantic Roles):** `--ui-bg-void`, `--ui-bg-panel`, `--ui-bg-elevated`, `--ui-border-edge`, `--ui-border-accent`, `--ui-text-primary`, `--ui-text-muted`, `--ui-accent-primary`, `--ui-accent-danger`, `--ui-accent-warn`, `--ui-accent-ok`.
3. **Tier 3 (Component Tokens):** `--btn-bg`, `--btn-border`, `--bar-track`, `--slot-bg`, `--panel-frame-slice`, `--density-pad`, `--density-gap`.

Built-in themes:
- `bsl4` — dark olive laboratory steel, serum teal, sodium amber, bio-green.
- `amber` — clinical tungsten CRT monitor, warm amber phosphor, charcoal enamel.
- `sepia` — occult archival parchment-on-soot, oxidized brass, dried blood wax.
- `crt` — weathered phosphor green terminal, deep pine glass, hazard yellow.

## 3. Asset Generation Pipeline (9-Slice & Material Textures)

When creating visual UI assets with `generate_image`:
- **Never bake text or numbers into UI frames or buttons.** Keep interiors calm and dark so live typography achieves `>= 4.5:1` contrast.
- **Match one material grammar per kit:** brushed anodized dark olive-steel, subtle micro-scratches, matte grain, chamfered 45° corners, tiny muted brass rivets, zero neon glow.
- **Generate modular reusable pieces:**
  - `ui_panel_frame` (`1:1`) — symmetrical 9-slice bulkhead frame for `border-image` & Canvas `drawNineSlice`.
  - `ui_surface_steel` (`1:1`) — seamless dark matte texture for panels and drawers.
  - `ui_button_plate` (`16:9`) — horizontal chamfered tactical plate for buttons.
  - `ui_card_dossier` (`3:4`) — riveted specimen/card frame with recessed upper art well and lower dark text bay.
  - `ui_slot_bezel` (`1:1`) — recessed square instrument/inventory bay.
  - `ui_crest_*` (`1:1`) — iconic minimalist emblem medallion (no text).
- Convert to lean **WebP** (`PIL.Image.save(..., "WEBP", quality=82–88)`), record dimensions & 9-slice inset px in `manifest.json`, and pair raster surfaces with crisp resolution-independent **SVG / Canvas vector icons** (`BloodIcons`).

## 4. Dual-Layer Engine Architecture (`blood-engine`)

Keep UI reusable across **WASM Canvas**, **DOM**, and future **native GPU / TUI** backends:
1. **Pure Blood library (`ui/`, package `engine_ui`, `caps: []`):**
   - `theme.blood`: packed color tokens & spacing presets.
   - `layout.blood`: `Rect`, `Margins`, `AnchorPreset`, `resolve_anchor`, `hbox_layout`, `vbox_layout`, `grid_layout`, `split_*`, `clamp_rect_inside`.
   - `widgets.blood`: flat handle-indexed `UiTree` (panels, labels, buttons, segmented bars, LED strips, slots, badges, toasts, modals, minimaps), `hit_test`, click-release activation, keyboard focus cycling, and flat `UiDrawCmd` encoder (`SnapshotBuf`).
   - Verified with unit tests + `std.Tape` property tests: **pairwise zero sibling overlap**, **containment within bounds**, **finite coordinates**, **disabled widgets never fire**.
2. **Thin Web Renderer (`web/ui/`):**
   - `blood-ui.css`: `@layer reset, tokens, themes, surfaces, components, overlays, utilities;` (no global `*` reset, `:not(:disabled)`, logical properties where appropriate, `tabular-nums`, native `<dialog>` with `overscroll-behavior: contain`, `prefers-reduced-motion: no-preference`, no flashes `> 3 Hz`).
   - `blood-ui.js`: `loadUiAssets()`, `drawNineSlice()`, `BloodCanvasUI`, `BloodIcons`, `createDialogController()` (with light-dismiss `closedby` progressive fallback), `createToastBus()`.
   - Never apply `clip-path` directly to focusable controls without preserving an unclipped focus ring (`outline` on wrapper or pseudo-element).

## 5. Interactive Showcase & Visual QA Checklist

Every UI library update must include:
1. Live interactive showcase (`web/ui-kit.html`) exercising all themes, densities, textures, icons, buttons, bars, LEDs, slots, cards, toasts, native `<dialog>`, and a live Canvas 2D `BloodCanvasUI` panel.
2. `blood check`, `blood lint` (`0 findings`), and `blood test` (all unit + `std.Tape` suites green).
3. Headless browser verification at `1280×720`:
   - `0` console errors and `0` broken images/SVGs.
   - Switch at least 2 themes and densities, trigger a toast & modal `<dialog>`, verify focus ring & `Esc` dismiss.
   - Inspect final screenshots directly via `view_file` for overlap, contrast, texture fidelity, and visual rhythm.
