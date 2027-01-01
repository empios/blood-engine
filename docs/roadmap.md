# Roadmapa `vampire-blood-engine` przed `1.0`

Ten dokument uczciwie oddziela to, co **już działa w czystym Blood (`caps: []`)**, od brakujących elementów wymaganych przed uznaniem silnika za gotowy do `1.0`.

## Gotowe (`v0.1` – `v0.16`)
- **Rdzeń (`engine/`, 43 moduły):** 2D (`SceneTree`, `CameraRig`, `physics`, `collision`, `rigidbody` + `raycast`, `joints`, `world_bake`, `tilemap`, `path`, `astar`, `steering`, `procgen`, `triggers`, `fsm`, `timer`, `particles`, `events`, `anim`, `tween`, `lighting`, `spatial`, `save`, `level_fmt`, `replay`, `ecs`, `mixer`, `inventory`, `dialogue`, `i18n`, `debug`, `assets`, `input`, `backend`, `clock`, `handles`, `fx`, `rng`, `snapshot`) + **3D (`math3d`, `mesh3d`, `procgen3d`, `physics3d`, `render3d` `"M3D1"`)**.
- **UI (`ui/`, 5 modułów):** `theme` (4 motywy WCAG AA), `layout` (kotwice, `hbox`/`vbox`/`grid`), `widgets` (`UiTree`, interaktywny **`Slider`**, enkoder `BUI1` op kody `1..15`), `menu` (`MenuBuilder`, 5 presetów, `ValueChanged`, routing klawiatury/myszy), `controls` (`ScrollList` z `PushClip`/`PopClip`, `TabBar`, `Tooltip` z unikaniem krawędzi, UTF-8 `TextInput`).
- **5 celów WASM + edytor + natywny host:** `lab-3d` (`M3D1` + CSG + Ruiny/Flora + live `BLVL → 3D` + eksport `.obj`), `physics-lab` (`BUI1` audio slider), `sector-runner`, `sektor-hs`, `horror-cards`, `web/editor.html` (`"BLVL"` v1 + kod Blood) oraz **`games/native-host/`** (`pkg/ui` + `pkg/ui/app`, 1002K stripped ELF).

## Historia kamieni milowych
### `v0.11` — Zaawansowana fizyka i nawigacja AI *(zrobione)*
- [x] **Point-to-point A*** (`engine/src/astar.blood`) z wagami terenu (dla pojedynczych bossów i patroli NPC).
- [x] **Steering / Boids** (`engine/src/steering.blood`: `seek`, `flee`, `arrive`, `wander`, `pursuit`, `evade`, `cohesion`, `alignment`).
- [x] **Rozszerzenia fizyki:** platformy jednokierunkowe (*one-way*), platformy ruchome z przenoszeniem prędkości, `raycast` bezpośrednio po `PhysicsWorld2D` oraz wiązania `DistanceJoint` / `SpringJoint`.

### `v0.12` — Kompletna biblioteka widgetów `engine_ui` *(zrobione)*
- [x] Interaktywny **`Slider`** (drag + klawisze lewo/prawo pod głośność w `USTAWIENIA // AUDIO` w `physics-lab`).
- [x] **`ScrollList`** z przycinaniem viewportu (`PushClip`/`PopClip`) i przewijaniem kółkiem.
- [x] **`Tabs`** (`TabBar`) i **`Tooltip`** z automatycznym unikaniem krawędzi ekranu.
- [x] **`TextInput`** (bufor UTF-8 z walidacją punktów kodowych i operacjami kursora/backspace/delete).

### `v0.13` — Narzędzia, serializacja poziomów i lokalizacja *(zrobione)*
- [x] **Format poziomów `"BLVL"`** (`engine/src/level_fmt.blood`) — binarny zapis/odczyt map `TileMap2D` i obiektów (`LevelObject`) z weryfikacją FNV-1a.
- [x] **Przeglądarkowy edytor poziomów** (`web/editor.html` + `web/editor.js`) eksportujący/importujący `.blvl` oraz generujący kod Blood z podglądem *greedy bake*.
- [x] **Lokalizacja `i18n`** (`engine/src/i18n.blood`) — indeksowane tabele tekstów (PL/EN) z fallbackiem EN i `tr_index` zero-alloc.
- [x] **Telemetry / Profiler** (`engine/src/debug.blood`) — `ProfilerRing` czasów klatki (`min`/`avg`/`max`/`p95`, `budget_overruns`) i szczytowych liczników encji/par kolizji/cząsteczek.

### `v0.14` — Rdzeń 3D i proceduralna generacja geometrii *(zrobione)*
- [x] **`math3d` + `mesh3d`** — `Vec3`, `Mat4` (`perspective`, `look_at`, `orbit_eye`), `Aabb3`, `Camera3D`, `Mesh3D` (`ArrayMesh`/`SurfaceTool`, walidacja, FNV-1a).
- [x] **`procgen3d`** — szum FBM, teren heightmap, `VoxelGrid3D` z *hidden-face culling*, ekstruzja `TileMap2D` → 3D oraz `Box`/`Cylinder`/`UV-Sphere`/`Torus`.
- [x] **`render3d` (`"M3D1"`) + `games/lab-3d/` + `web/lab3d.html`** — back-face culling, cieniowanie Lamberta, Shell sort *painter's*, podgląd 4 trybów WASM i eksport Wavefront `.obj`.

### `v0.15` — Rozszerzenie 3D i mostek `BLVL → 3D` *(zrobione)*
- [x] **`physics3d`** (`engine/src/physics3d.blood`) — kolizje sfera/AABB, `ray_aabb3` (slab), `ray_sphere`, `ray_tri` (Möller–Trumbore), `raycast_mesh`, `Collider3DPool` (maski `layer`/`mask`).
- [x] **Wokselowe CSG i flora/ruiny** (`engine/src/procgen3d.blood`) — `fill_box`, `carve_box`, `carve_sphere` (widoczny krater w bastionie w `MODE_VOXEL`), `build_cone`, `build_pine_tree`, `build_archway`, `build_ruins_scene`.
- [x] **Mostek `BLVL → 3D`** (`MODE_RUINS = 4`, `MODE_BLVL = 5`, eksport `l3d_load_blvl`, przycisk `Importuj .blvl` i test krzyżowy FNV-1a JS → WASM w `web/smoke-3d.mjs`).

### `v0.16` — Natywny host, specyfikacja ABI i GitHub Pages *(zrobione)*
- [x] **Natywny host (`games/native-host/`)** oparty o oficjalny stos Blood (`pkg/ui` + `pkg/ui/app`): konwertuje `M3D1` `ProjTri` do `ui.engine.TriInst` / `View.tris` (`1004K` stripped ELF, `libc.so.6` w trybie headless — zobacz [`docs/native-host.md`](native-host.md)).
- [x] **Publikacja dema na GitHub Pages** bezpośrednio z CI (`.github/workflows/ci.yml`, job `deploy-pages` po pushu na `main`).
- [x] **Specyfikacja ABI** ([`docs/abi-spec.md`](abi-spec.md)) dla wszystkich 6 formatów (`PHY1`, `RUN4`, `BSL4`, `BUI1`, `BLVL`, `M3D1`) oraz legacy `BLOD`.

### `v0.17` — Interaktywne 3D: Fog3D, ray-picking i live CSG *(zrobione)*
- [x] **`screen_to_ray` + orientacja normalnych `ray_tri`** w [`engine/src/physics3d.blood`](../engine/src/physics3d.blood) (zero `libm`).
- [x] **Mgła odległościowa `Fog3D`** (`default_fog`, `blend_fog`, `project_mesh_fog`) w [`engine/src/render3d.blood`](../engine/src/render3d.blood) z przełącznikiem `Mgła [F]`.
- [x] **Żywy `VoxelGrid3D` i rzeźbienie CSG w czasie rzeczywistym** (`l3d_raycast`, `l3d_hit_ptr`, `l3d_sculpt_at`, `l3d_set_fog`): celownik raycast HUD, klik = krater sferyczny, Shift+klik = postawienie bursztynowego bloku (testowane w `blood test`, `smoke-3d.mjs`, `native_host` i przeglądarce).

### `v0.18` — Własny UI Kernel 2.0 i mostek `BUI1 → pkg/ui` *(zrobione)*
- [x] **Metryki i glify bitmapowe bez DOM** ([`ui/src/font.blood`](../ui/src/font.blood)): `measure_text_px` (UTF-8 aware), `measure_line_height`, `glyph_row` (5×7), `emit_glyph_rects`.
- [x] **Kontrolki edytorowe `engine_ui`** ([`ui/src/editor.blood`](../ui/src/editor.blood)): `SplitPane` (`16`), `Checkbox` (`17`), `TreeView` + `TreeFold` (`18`, zbalansowane `PushClip`/`PopClip`), `Dropdown` (`19`), `DragNumber` (`20`).
- [x] **Jedna warstwa UI na WASM i Desktop:** `decodeBuiSnapshot` + `renderBuiStream` (`1..20`) w [`web/ui/blood-ui.js`](../web/ui/blood-ui.js) oraz natywny adapter [`games/native-host/src/bui_adapter.blood`](../games/native-host/src/bui_adapter.blood) (`BUI1 → pkg/ui` `View.tris`, `1017K` stripped ELF).

### `v0.19` — Zintegrowany Edytor Silnika (`games/engine-editor/`, `web/studio.html`) *(zrobione)*
- [x] **`UndoStack`** ([`engine/src/commands.blood`](../engine/src/commands.blood)) — deterministyczny stos komend `Undo/Redo` z ucinaniem ogona redo i testami `std.Tape`.
- [x] **Format scen `"BSCN"` v1** ([`engine/src/scene_fmt.blood`](../engine/src/scene_fmt.blood)) — przenośny zapis grafu sceny (`SceneNodeRec`, LE bajty, FNV-1a, odrzuca uszkodzone bity).
- [x] **Pełny edytor na własnym `engine_ui` (`BUI1` `1..20`) + `M3D1`:** 3 przeciągane `SplitPane`, `TreeView`, `Inspector` (`DragNumber`, `Checkbox`, `Dropdown`), viewport 3D z orbitem/ray-pickiem, **`PLAY/PAUSE/STEP/STOP`** z bitowym przywracaniem sceny (1:1 CRC) oraz eksport/import `.bscn` (`75 451 B / 29 475 B gz`).

## Przed 1.0

[Kolejność prac i kryteria odbioru](plan.md) obejmują wcześniejsze wdrożenie części Studio i CLI. Numery poniżej opisują pełny zakres wersji.

Kolejne etapy wymagają testów jednostkowych, integracyjnych, buildów, smoke, weryfikacji runtime i aktualizacji [dziennika](engine-progress.md). Pomiary muszą wskazywać urządzenie i scenę.

- [ ] v0.20 WebGL2 i fallback, geometria, tekstury, batching, zasoby, testy utraty kontekstu i porównania na GPU.
- [ ] v0.21 Rozszerzenie AssetRegistry, zależności, importery z próbkami, cache, paczki i Asset Browser.
- [ ] v0.22 Światła, cienie, PBR, postprocessing, profile jakości i inspektor materiałów.
- [ ] v0.23 PhysicsWorld2D i Physics3D, CCD, constraints, deterministyczne zdarzenia i testy stosów.
- [ ] v0.24 Sceny i prefaby, transformacje, migracje BSCN v1 i UndoStack.
- [ ] v0.25 AnimPlayer, timeline, blend, szkielety, glTF i edytor.
- [ ] v0.26 AudioMixer, routing, przestrzeń, streaming, DSP i inspektor.
- [ ] v0.27 Emitery 2D/3D, pule, seed, limity i podgląd.
- [ ] v0.28 Studio 2.0 na engine_ui, projekty, dokowanie, gizma i odzyskiwanie.
- [ ] v0.29 ProfilerRing, ślady klatki, eksport, ReplayTape i lokalizacja rozbieżności.
- [ ] v0.30 Adaptery systemowe i potwierdzone buildy macOS arm64, Linux, Windows.
- [ ] v0.31 Statyczne rozszerzenia, zgodność manifestów i przykład.
- [ ] v0.32 CLI, szablon, profile i eksport katalogu dystrybucyjnego.
- [ ] v0.33 Stabilizacja ABI i optymalizacja z pomiarami przed i po.
- [ ] v1.0 RC Odtwarzalność, regresje, licencje, dokumentacja, migracje i znane ograniczenia. Publikacja i tag wymagają decyzji właściciela.
