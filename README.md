# blood-engine

Lekki, deterministyczny silnik gier 2D/3D inspirowany **Godotem** z **własnym UI (`engine_ui → BUI1`)** i **zintegrowanym edytorem (`games/engine-editor/`, `web/studio.html`)**, napisany od zera w czystym języku **[Blood](https://github.com/anomalyco/blood)** (`anomalyco/blood`) — **6 celów freestanding WASM** + natywny host **`pkg/ui`**:

1. **ENGINE STUDIO (`games/engine-editor/`, `web/studio.html`)** — zintegrowany edytor silnika w stylu Godota renderowany w 100% przez własny **`engine_ui` (`BUI1` `1..20`) + `M3D1` + `Fog3D`**: 3 przeciągane `SplitPane`, `SceneTree` (`TreeView`), `Inspector` (`DragNumber`, `Checkbox`, `Dropdown`), viewport 3D z orbitem i ray-pickingiem, **`PLAY / PAUSE / STEP / STOP`** z bitowym przywracaniem sceny (`1:1 CRC`), stos **`Undo/Redo`** i zapis/odczyt **`.bscn` v1** (`FNV-1a`).
2. **PHYSICS LAB (`games/physics-lab/`, `web/physics.html`)** — platformówka i piaskownica fizyki **60 Hz** (`PhysicsWorld2D`, zachłanne łączenie ścian **129 → 43**, `PlatformerFeel`, pociski `sweep_rect_rect`, `ParticleSystem2D`, `CameraRig`, menu `BUI1` z suwakiem audio).
3. **BUNKIER 2D — Sector Runner (`games/sector-runner/`, `web/runner.html`)** — top-down survival horror **60 Hz** (`procgen`, `FlowField`, `StateMachine` zombie, `TimerPool`, `TriggerPool`, 25-ray latarka, `AnimPlayer`, audio stereo, zapis `[F5]/[F9]` i `ReplayTape`).
4. **PROTOKÓŁ KWARANTANNY — Stół Dowodzenia BSL-4 (`games/sektor-hs/`, `web/index.html`)** — taktyczna karcianka survival-horror (`2×5` kolumn, `4 AP`, Overdrive, Hałas `0–10`, chemia `Bio × Ogień`, podgląd obrażeń w Blood).
5. **SEKTOR ZERO: Kampania (`games/horror-cards/`, `web/classic.html`)** — survival-horrorowy roguelite deckbuilder zmigrowany do **`BloodUI v3.0`**.
6. **LAB 3D (`games/lab-3d/`, `web/lab3d.html`)** — proceduralny pipeline 3D (`M3D1` + `Fog3D` + `physics3d` ray-picking): **Teren FBM**, **Woksele CSG** (live klik = krater, Shift+klik = blok), **Ekstruzja 2D→3D**, **Prymitywy**, **Ruiny + Flora**, mostek **`BLVL → 3D`** i eksport **`.obj`**.

> **Dedykowana biblioteka UI (`BloodUI v3.0`):** **`web/ui-kit.html`** prezentuje dwuwarstwowy system UI silnika: czysty pakiet Blood `ui/` (`engine_ui`, `caps: []`, 7 modułów, `BUI1` `1..20`) oraz `web/ui/` (`blood-ui.css` + `blood-ui.js`: `renderBuiStream`, 8 tekstur WebP 9-slice, 4 motywy WCAG AA, 20 ikon SVG/Canvas). Ta sama warstwa `BUI1` działa też natywnie przez adapter `BUI1 → pkg/ui` w [`games/native-host/`](games/native-host/src/bui_adapter.blood).

> **Blood to NIE jest język webowy.** To kompilowany język systemowy (LLVM) z własnym stosem natywnym (`pkg/ui`, `pkg/gpu`, `pkg/shader`, `pkg/audio`). Zobacz [`docs/godot-architecture.md`](docs/godot-architecture.md) i [`docs/native-host.md`](docs/native-host.md).

> **Uwaga (pre-alpha):** Toolchain **Blood `0.0.26 (#9278c48e, store vintage #33f2e756)`** jest w fazie **pre-alpha**. Projekt nie używa `std.crypto`, `pkg/tls` ani nieaudytowanych zależności.

## Galeria (zrzuty ekranu `1280×800`)

### Engine Studio — zintegrowany edytor na własnym `engine_ui` (`web/studio.html`)
![blood-engine Studio BUI1 + M3D1 + BSCN](docs/screenshots/engine-studio.png)

### Portal `blood-engine` (`web/hub.html`)
![Portal blood-engine](docs/screenshots/hub.png)

### Lab 3D — proceduralna generacja 3D w czystym Blood (`web/lab3d.html`, `M3D1`)
| Live CSG krater + `Fog3D` + celownik raycast (`[2]`) | `[5] Ruiny + Flora` + mostek `BLVL → 3D` |
|---|---|
| ![Lab 3D Woksele CSG i Raycast](docs/screenshots/lab-3d-voxel-csg.png) | ![Lab 3D Ruiny i Flora](docs/screenshots/lab-3d-ruins.png) |

### Edytor poziomów `"BLVL"` v1 (`web/editor.html`)
![Edytor poziomów BLVL v1](docs/screenshots/level-editor.png)

### Physics Lab — platformówka i fizyka 2D (`web/physics.html`)
![Physics Lab gameplay](docs/screenshots/physics-lab.png)

| Menu Pauzy (`engine_ui.menu → BUI1`) | Menu Ustawień Audio z interaktywnym `Slider` (`BUI1`) |
|---|---|
| ![Physics Lab menu pauzy BUI1](docs/screenshots/physics-lab-menu.png) | ![Physics Lab ustawienia audio BUI1](docs/screenshots/physics-lab-settings.png) |

### Bunkier 2D — Sector Runner (`web/runner.html`)
![Bunkier 2D gameplay](docs/screenshots/bunkier-2d.png)

### Protokół Kwarantanny BSL-4 (`web/index.html`)
![Protokół Kwarantanny BSL-4](docs/screenshots/bsl4-cards.png)

### Sektor Zero: Kampania (`web/classic.html`) & BloodUI v3.0 Kit (`web/ui-kit.html`)
| Sektor Zero: Kampania | BloodUI v3.0 Engine HUD |
|---|---|
| ![Sektor Zero Kampania](docs/screenshots/sektor-zero-classic.png) | ![BloodUI v3.0 Kit](docs/screenshots/bloodui-kit.png) |

## Liczby na szybko

| Metryka | Wartość |
|---|---|
| Kompilator Blood | `blood 0.0.26 (#9278c48e, store vintage #33f2e756)` |
| Moduły rdzenia (`caps: []`, zero `libm`) | **45 engine · 7 UI** (52 moduły: 2D + 3D + UI Kernel 2.0 + Studio) |
| Importy hosta WASM | **0** (`IMPORTS: []`) we wszystkich 6 celach |
| `engine_editor.wasm` (Studio: `BUI1` `1..20` + `M3D1` + `BSCN`) | **75 451 B (73.7 KiB raw)** / **29 475 B (28.8 KiB gzip)** |
| `lab3d.wasm` (`M3D1` + `Fog3D` + live CSG + Raycast + `BLVL → 3D`) | **60 045 B (58.6 KiB raw)** / **25 447 B (24.9 KiB gzip)** |
| `physics_lab.wasm` (`PHY1` ABI v1 + `BUI1` Slider) | **76 155 B (74.4 KiB raw)** / **29 703 B (29.0 KiB gzip)** |
| `sector_runner.wasm` (`RUN4` ABI v3) | **80 458 B (78.6 KiB raw)** / **31 904 B (31.2 KiB gzip)** |
| `sektor_hs.wasm` (`BSL4` ABI v2) | **69 886 B (68.2 KiB raw)** / **25 979 B (25.4 KiB gzip)** |
| `blood_engine.wasm` (Kampania / Deckbuilder) | **46 386 B (45.3 KiB raw)** / **18 042 B (17.6 KiB gzip)** |
| Łączny rozmiar 6 celów WASM | **408 381 B (398.8 KiB raw)** / **160 550 B (156.8 KiB gzip)** |
| Natywny host (`games/native-host/`, `BUI1 → pkg/ui`) | **1017K** stripped ELF x86-64 (`libc.so.6` w trybie headless) |
| Testy Blood (`blood test`) | **132/132** (`engine` + `engine_ui` + 6 celów + `native_host` + `std.Tape` + `pkg/verify`) |
| Lint (`blood lint`) | **0 findings** (zero błędów, ostrzeżeń i porad `advice`) |
| Smoke testy WASM / JS (Node.js) | `smoke.mjs` · `smoke-hs.mjs` · `smoke-runner.mjs` · `smoke-physics.mjs` · `smoke-3d.mjs` · `smoke-editor.mjs` · `editor.js` |

## Struktura

```text
blood-engine/
  workspace.blood          # przypięty toolchain: "0.0.26", 9 pakietów
  engine/                  # pure, deterministyczny rdzeń 2D/3D w stylu Godota (caps: [], 45 modułów)
    src/commands.blood     # UndoStack (Command Pattern, max_depth, ucinanie ogona redo)
    src/scene_fmt.blood    # binarny format scen "BSCN" v1 (SceneNodeRec, LE bytes, FNV-1a)
    src/scene.blood        # SceneTree (z-sort, rotacja, reparent, subtree despawn) + Camera2D
    src/camera_rig.blood   # CameraRig (deadzone, lookahead, trauma^2, hitstop) + ParallaxLayer
    src/physics.blood      # Rect2, Circle, slab raycast_rect, ColliderPool (layer/mask)
    src/collision.blood    # MTV Contact (AABB/Circle/Circle-Rect), sweep_rect_rect, SpatialHash2D O(n)
    src/rigidbody.blood    # PhysicsWorld2D (Static/Dynamic/Kinematic, impulsy, tarcie, on_ground, raycast)
    src/joints.blood       # DistanceJoint, SpringJoint, OneWayPlatform, MovingPlatform
    src/world_bake.blood   # zachłanny baker TileMap2D -> PhysicsWorld2D + PlatformerFeel (coyote/double)
    src/tilemap.blood      # TileMap2D (move_and_slide, Bresenham LOS, BFS pathfinding)
    src/path.blood         # FlowField (Dijkstra min-heap, hazard_cost, zakaz corner-clip)
    src/astar.blood        # ważony point-to-point A* (min-heap, hazard avoidance)
    src/steering.blood     # seek, flee, arrive, pursuit, evade, wander, cohesion, alignment
    src/triggers.blood     # TriggerPool (Area2D na masce u64, Entered/Exited)
    src/fsm.blood          # StateMachine (tabela przejść, blokady min_time)
    src/timer.blood        # TimerPool (OneShot/Repeating, pause/resume/reset, bez dryfu)
    src/ecs.blood          # EntityPool + generyczny SparseSet<T> (swap_remove, tag masks)
    src/mixer.blood        # 5-bus AudioMixer (mute, ducking, cooldown, limit polifonii)
    src/inventory.blood    # stackowalny Inventory (atomic remove) + LootTable
    src/dialogue.blood     # graf dialogowy DialogueRunner (64 flagi fabularne u64)
    src/particles.blood    # ParticleSystem2D (@derive(Copy, std.SoA), RGBA lerp, 6 presetów)
    src/procgen.blood      # proceduralny generator bunkra (BFS-connected, pętle, rebuild_wall_colliders)
    src/anim.blood         # SpriteAtlas, AnimClip, deterministyczny AnimPlayer
    src/lighting.blood     # 2D raycastowany stożek widoczności / cienie latarki
    src/spatial.blood      # audio stereo 2D (gain/pan) + separacja roju
    src/save.blood         # binarny SaveBuf ("BSAV") z weryfikacją FNV-1a
    src/level_fmt.blood    # binarny format poziomów "BLVL" v1 (TileMap2D + LevelObject + FNV-1a)
    src/i18n.blood         # indeksowana tabela lokalizacji PL/EN (LocaleTable + tr_index)
    src/debug.blood        # ProfilerRing (min/avg/max/p95, budget_overruns, piki telemetrii)
    src/math3d.blood       # Vec3, Vec4, Mat4 (perspective/look_at/orbit_eye), Aabb3, Camera3D
    src/mesh3d.blood       # płaski Mesh3D (flat/smooth normals, bounds, walidacja, FNV-1a)
    src/procgen3d.blood    # FBM terrain, VoxelGrid3D (CSG fill/carve), sosny/łuki/ruiny, ekstruzja 2D->3D
    src/physics3d.blood    # Sphere3D, Ray3D, slab ray_aabb3, ray_sphere, Möller-Trumbore ray_tri, Collider3DPool
    src/render3d.blood     # software 3D pipeline (back-face cull, Lambert, Shell sort, M3D1 ABI v1)
    src/tween.blood        # TweenPool (6 krzywych easing bez libm, delay, Repeat/PingPong)
    src/replay.blood       # generyczny ReplayTape (FNV-1a digest)
    src/assets.blood       # AssetRegistry (Texture/Audio/Scene/Shader/Font)
    src/input.blood        # InputMap z akcjami i detekcją zbocza
    src/backend.blood      # GameApp<Action> + RenderBackend (.Headless)
    src/rng.blood          # SplitMix64, Fisher-Yates, RngSource, FNV-1a Hasher
    src/clock.blood        # fixed-timestep Accumulator (60 Hz)
    src/handles.blood      # generational handles (SlotPool)
    src/events.blood       # AudioEvent, FxEvent, DrawCmd, @derive(Copy, std.SoA) Particle
    src/fx.blood           # drgania, światło, mgła, trygonometria fast_sin/fast_cos
    src/snapshot.blood     # płaski bufor u32 pod pamięć liniową WASM
    src/engine_tests.blood & engine_prop_tests.blood # testy jednostkowe i std.Tape
  ui/                      # dedykowana pure biblioteka UI (engine_ui, caps: [], 7 modułów)
    src/theme.blood        # 4 diegetyczne motywy (Bsl4, Amber, Signal, Paper) + kontrast WCAG AA
    src/layout.blood       # AnchorPreset, hbox/vbox/grid, split_*, clamp_rect_inside
    src/widgets.blood      # płaski UiTree, interaktywny Slider, hit_test, fokus, BUI1 (1..20)
    src/menu.blood         # deklaratywny MenuBuilder, 5 presetów menu, SliderRow / ValueChanged
    src/controls.blood     # ScrollList (PushClip/PopClip), TabBar, place_tooltip, UTF-8 TextInput
    src/font.blood         # metryki UTF-8 i glify bitmapowe 5x7 bez DOM / libm
    src/editor.blood       # kontrolki edytorowe: SplitPane, Checkbox, TreeView, Dropdown, DragNumber
    src/ui_tests.blood & ui_prop_tests.blood # AA, focus/click-release, UTF-8, clip balance i std.Tape
  games/engine-editor/     # Engine Studio: pełny edytor na własnym engine_ui (BUI1 1..20) + M3D1 + BSCN
  games/lab-3d/            # Demo 3D: Teren FBM, Woksele CSG, Ekstruzja, Prymitywy, Ruiny + Flora, BLVL→3D
  games/native-host/       # Natywny host desktop/headless: M3D1 + adapter BUI1 -> pkg/ui (View.tris)
  games/physics-lab/       # Gra 1: Platformówka / piaskownica fizyki 2D + menu BUI1 z suwakiem audio
  games/sector-runner/     # Gra 2: Bunkier 2D real-time top-down (FlowField + FSM + F5/F9)
  games/sektor-hs/         # Gra 3: Protokół Kwarantanny BSL-4 (2×5 kolumn)
  games/horror-cards/      # Gra 4: Kampania roguelite deckbuilder
  web/                     # backend przeglądarkowy (zero bundlerów, zero node_modules)
    ui/                    # blood-ui.css, blood-ui.js (renderBuiStream 1..20, 9-slice, ikony), fonts.css
    hub.html, studio.html, studio.js, lab3d.html, lab3d.js, editor.html, editor.js, ui-kit.html, physics.html, runner.html, index.html, classic.html
    smoke.mjs, smoke-hs.mjs, smoke-runner.mjs, smoke-physics.mjs, smoke-3d.mjs, smoke-editor.mjs
  scripts/build-wasm*.sh   # build 6 celów freestanding WASM + pomiar raw/gzip
  docs/
    screenshots/           # zrzuty ekranu 1280×800 Studio, Lab 3D, Ruin, CSG, edytora BLVL i UI Kit
    abi-spec.md            # pełna specyfikacja binarnych ABI (PHY1, RUN4, BSL4, BUI1, BLVL, M3D1, BSCN, BLOD)
    native-host.md         # budowanie i uruchamianie natywnego hosta pkg/ui
    roadmap.md             # roadmapa pre-1.0 (v0.11–v0.19)
    godot-architecture.md  # Blood (natywny vs WASM) i mapowanie na koncepty Godota
    blood-notes.md         # szczere notatki z pracy z Blood 0.0.26
  .github/workflows/ci.yml # CI: check, lint, test, 6× .wasm, 6× smoke, native_host ELF + GitHub Pages deploy
```

## Szybki start

```sh
sudo apt-get update && sudo apt-get install -y clang lld
curl -fsSL https://blood-lang.org/install.sh | sh -s -- --version 0.0.26
export PATH="$HOME/.blood/bin:$PATH"

blood pkg fetch
blood check
blood lint
blood test --show-output
./scripts/build-wasm.sh
./scripts/build-wasm-hs.sh
./scripts/build-wasm-runner.sh
./scripts/build-wasm-physics.sh
./scripts/build-wasm-3d.sh
./scripts/build-wasm-editor.sh
node web/smoke.mjs
node web/smoke-hs.mjs
node web/smoke-runner.mjs
node web/smoke-physics.mjs
node web/smoke-3d.mjs
node web/smoke-editor.mjs
blood build native_host.main --opt 2 -o games/native-host/native_host
python3 -m http.server 8787 --directory web
# otwórz http://localhost:8787/studio.html (lub /hub.html, /lab3d.html, /editor.html, /physics.html, /runner.html, /index.html, /classic.html, /ui-kit.html)
```

## Licencja

[MIT](LICENSE)
