# blood-engine

Lekki, deterministyczny silnik gier 2D inspirowany **Godotem** (`SceneTree`, `Transform2D`, `AssetRegistry`, `InputMap`, `GameApp`, `RenderBackend`), napisany od zera w języku **[Blood](https://github.com/anomalyco/blood)** (`anomalyco/blood`) — z **trzema** grami demonstracyjnymi działającymi na tym samym rdzeniu:

1. **PROTOKÓŁ KWARANTANNY — Stół Dowodzenia BSL-4 (`games/sektor-hs/`, domyślna strona `web/index.html`)** — autorska taktyczna karcianka survival-horror (stała siatka `2×5` kolumn bez zsuwania po śmierci, lokalne ognioodporne **Bariery**, asymetryczny **Pacjent Zero** z jawnymi intencjami i kolejką mutacji, **Zasilanie `4 AP` + rezerwa `0–2` + czerwone LED `Overdrive`**, **Hałas `0–10` → Wyłom**, chemia kolumny **`Bio × Ogień`** z reakcją łańcuchową zapłonu aerozolu, wyciszanie **Odwetu** Maczetą, kolizje **Odrzutu** Strzelbą, `SKANER / LOG` oraz podgląd obrażeń liczony w Blood).
2. **BUNKIER 2D — Sector Runner (`games/sector-runner/`, `web/runner.html`)** — gra akcji **real-time 60 Hz** top-down survival horror udowadniająca wielogatunkowość `blood-engine`: **`procgen.blood`** (proceduralne pokoje + 2-polowe korytarze L z gwarantowaną łącznością BFS), **`anim.blood`** (`SpriteAtlas` + `AnimPlayer`), **`TileMap2D`** (kolizja ślizgowa `move_and_slide`, BFS pathfinding mutantów), **`lighting.blood`** (25-promieniowy raycastowany stożek cieni latarki), **`ColliderPool`** (raycast strzałów), **`spatial.blood`** (audio stereo 2D + separacja roju), **`save.blood`** (`[F5]/[F9]` binarny checkpoint FNV-1a z odbudową mapy po seedzie), **`Camera2D`**, **`TweenPool`**, `Particle.SoA` i **`ReplayTape`**.
3. **SEKTOR ZERO: Kampania (`games/horror-cards/`, `web/classic.html`)** — survival-horrorowy roguelite deckbuilder (4 bossów, HP / Odporność na wirusa / Zapałki-Ammo, infekcje wrzucane do talii).

> **Dedykowana biblioteka UI (`BloodUI`):** **`web/ui-kit.html`** prezentuje dwuwarstwowy system UI silnika: czysty pakiet Blood `ui/` (`engine_ui`, `caps: []` — kotwice, `hbox`/`vbox`/`grid`, hit-testing, fokus i bufor `BUI1`) oraz `web/ui/` (`blood-ui.css` + `blood-ui.js`: 8 proceduralnych tekstur WebP 9-slice, 4 motywy, 20 ikon SVG/Canvas, natywny `<dialog>`, minimapa). Wspólny portal **`web/hub.html`** zbiera bibliotekę i wszystkie 3 dema.

> **Blood to NIE jest język webowy.** To kompilowany język systemowy (LLVM) z własnym stosem natywnym (`pkg/ui`, `pkg/gpu`, `pkg/shader`, `pkg/audio`). Freestanding WebAssembly to tu jeden z backendów pod wygodny podgląd w przeglądarce — zobacz [`docs/godot-architecture.md`](docs/godot-architecture.md).

> **Uwaga (pre-alpha):** Toolchain **Blood `0.0.26 (#9278c48e, store vintage #33f2e756)`** jest w fazie **pre-alpha** (brak gwarancji wstecznej kompatybilności przed `1.0`). Projekt nie używa `std.crypto`, `pkg/tls` ani nieaudytowanych zależności.

## Liczby na szybko

| Metryka | Wartość |
|---|---|
| Kompilator Blood | `blood 0.0.26 (#9278c48e, store vintage #33f2e756)` |
| Importy hosta WASM | **0** (`IMPORTS: []`) w wszystkich 3 grach |
| `sektor_hs.wasm` (BSL-4 `ABI v2 "BSL4"`) | **69 886 B (68.2 KiB raw)** / **25 979 B (25.4 KiB gzip)** |
| `sector_runner.wasm` (Bunkier 2D `RUN4` ABI v3) | **69 433 B (67.8 KiB raw)** / **27 806 B (27.2 KiB gzip)** |
| `blood_engine.wasm` (Kampania / Deckbuilder) | **46 386 B (45.3 KiB raw)** / **18 042 B (17.6 KiB gzip)** |
| Assety WebP (gry + UI) | **13 ilustracji (`488.3 KiB`)** + **8 tekstur UI 9-slice (`43.7 KiB`)** |
| Testy Blood (`blood test`) | **56/56** (`engine` + `engine_ui` + 3 gry + `std.Tape` + `pkg/verify`) |
| Lint (`blood lint`) | **0 findings** |
| Smoke testy WASM (Node.js) | `smoke.mjs`: **12 meczów (799 kr.)** · `smoke-hs.mjs`: **12 meczów (1 255 kr.)** · `smoke-runner.mjs`: **RUN4 ABI v3 + multi-seed + `AnimPlayer` + 25-ray cienie + `ReplayTape` + cross-seed `F5`/`F9`** |

## Struktura

```text
blood-engine/
  workspace.blood          # przypięty toolchain: "0.0.26", 5 pakietów
  engine/                  # pure, deterministyczny rdzeń 2D w stylu Godota (caps: [], 19 modułów)
    src/scene.blood        # SceneTree (z-sort, rotacja, reparent, subtree despawn) + Camera2D
    src/physics.blood      # Rect2, Circle, slab raycast_rect, ColliderPool (layer/mask)
    src/procgen.blood      # proceduralny generator bunkra (BFS-connected, pętle, rebuild_wall_colliders)
    src/anim.blood         # SpriteAtlas, AnimClip, deterministyczny AnimPlayer
    src/lighting.blood     # 2D raycastowany stożek widoczności / cienie latarki
    src/spatial.blood      # audio stereo 2D (gain/pan) + separacja roju
    src/save.blood         # binarny SaveBuf ("BSAV") z weryfikacją FNV-1a
    src/tween.blood        # TweenPool (6 krzywych easing bez libm, delay, Repeat/PingPong)
    src/tilemap.blood      # TileMap2D (move_and_slide, Bresenham LOS, BFS pathfinding)
    src/replay.blood       # generyczny ReplayTape (FNV-1a digest)
    src/assets.blood       # AssetRegistry (Texture/Audio/Scene/Shader/Font)
    src/input.blood        # InputMap z akcjami BSL-4 ([H]/[O]/[Q], COL_0..4) i detekcją zbocza
    src/backend.blood      # GameApp<Action> + RenderBackend (.Headless)
    src/rng.blood          # SplitMix64, Fisher-Yates, RngSource, FNV-1a Hasher
    src/clock.blood        # fixed-timestep Accumulator (60 Hz)
    src/handles.blood      # generational handles (SlotPool)
    src/events.blood       # AudioEvent, FxEvent, DrawCmd, @derive(Copy, std.SoA) Particle
    src/fx.blood           # drgania, światło, mgła, konfigurowalny emiter iskier, cząsteczki SoA
    src/snapshot.blood     # płaski bufor u32 pod pamięć liniową WASM
    src/engine_prop_tests.blood # testy std.Tape samego silnika
  ui/                      # dedykowana pure biblioteka UI (engine_ui, caps: [], 3 moduły)
    src/theme.blood        # 4 diegetyczne motywy (Bsl4Bunker, ClinicalAmber, ArchiveSepia, BiohazardCrt)
    src/layout.blood       # AnchorPreset, hbox/vbox/grid, split_*, clamp_rect_inside
    src/widgets.blood      # płaski UiTree, hit_test, fokus, UiDrawCmd, enkoder BUI1
    src/ui_tests.blood     # testy jednostkowe i focus/click-release
    src/ui_prop_tests.blood# testy std.Tape (brak nakładania się, bounds containment, finite)
  games/sektor-hs/         # Gra 1: Protokół Kwarantanny BSL-4 (2×5 kolumn, ABI v2 "BSL4")
  games/sector-runner/     # Gra 2: Bunkier 2D real-time top-down (RUN4 ABI v3 + BloodCanvasUI + minimapa)
  games/horror-cards/      # Gra 3: Kampania roguelite deckbuilder
  web/                     # backend przeglądarkowy (zero bundlerów, zero node_modules)
    ui/blood-ui.css        # @layer design system, 4 motywy, gęstości, 9-slice, <dialog>
    ui/blood-ui.js         # BloodCanvasUI, drawNineSlice, 20 BloodIcons, dialog & toast bus
    ui-kit.html            # interaktywna galeria biblioteki BloodUI i assetów
    hub.html               # portal biblioteki UI i wszystkich 3 dem
    index.html, bsl4.css, hs.js      # Stół Dowodzenia BSL-4
    runner.html, runner.js           # Bunkier 2D (proceduralny top-down arcade + BloodCanvasUI)
    classic.html, main.js, style.css # Kampania (deckbuilder)
    audio.js                         # proceduralny Web Audio (biohazard + StereoPannerNode)
    assets/                          # 13 grafik WebP + manifest.json
    assets/ui/                       # 8 proceduralnych tekstur WebP 9-slice + manifest.json
    smoke.mjs, smoke-hs.mjs, smoke-runner.mjs
  skills/game-ui-designer/ # skill do projektowania diegetycznego UI dla blood-engine
  scripts/generate-ui-assets.py # generator tekstur 9-slice WebP (Pillow)
  scripts/build-wasm*.sh   # build 3 celów freestanding WASM + pomiar raw/gzip
  docs/
    godot-architecture.md  # Blood (natywny vs WASM) i mapowanie na koncepty Godota
    blood-notes.md         # szczere notatki z pracy z Blood 0.0.26
  .github/workflows/ci.yml # CI: check, lint, test, 3 buildy .wasm i 3 smoke testy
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
node web/smoke.mjs
node web/smoke-hs.mjs
node web/smoke-runner.mjs
python3 -m http.server 8787 --directory web
# otwórz http://localhost:8787 (BSL-4), /runner.html (Bunkier 2D) lub /classic.html (Kampania)
```

## Licencja

[MIT](LICENSE)
