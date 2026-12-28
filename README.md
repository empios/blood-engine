# blood-engine

Lekki, deterministyczny silnik gier 2D inspirowany **Godotem** (`SceneTree`, `Transform2D`, `AssetRegistry`, `InputMap`, `GameApp`, `RenderBackend`), napisany od zera w języku **[Blood](https://github.com/anomalyco/blood)** (`anomalyco/blood`) — z **dwoma** grami demonstracyjnymi działającymi na tym samym rdzeniu:

1. **SEKTOR ZERO: Arena (`games/sektor-hs/`, domyślna strona `web/index.html`)** — turowa karcianka **w stylu *Hearthstone*** (Dowódca vs Pacjent Zero, po 30 HP, rosnąca mana 1→10 kryształów, dwie linie po 5 stronników, **Prowokacja / Taunt**, **Szarża / Charge**, **Okrzyk bojowy**, **Agonia**, zmęczenie talii, celowane zaklęcia ze strzałką, Moc Bohatera i krokowe AI).
2. **SEKTOR ZERO: Kampania (`games/horror-cards/`, `web/classic.html`)** — survival-horrorowy roguelite deckbuilder (4 bossów, HP / Odporność na wirusa / Zapałki-Ammo, infekcje wrzucane do talii).

> **Blood to NIE jest język webowy.** To kompilowany język systemowy (LLVM) z własnym stosem natywnym (`pkg/ui`, `pkg/gpu`, `pkg/shader`, `pkg/audio`). Freestanding WebAssembly to tu jeden z backendów pod wygodny podgląd w przeglądarce — zobacz [`docs/godot-architecture.md`](docs/godot-architecture.md).

> **Uwaga (pre-alpha):** Toolchain **Blood `0.0.26 (#9278c48e, store vintage #33f2e756)`** jest w fazie **pre-alpha** (brak gwarancji wstecznej kompatybilności przed `1.0`). Projekt nie używa `std.crypto`, `pkg/tls` ani nieaudytowanych zależności.

## Liczby na szybko

| Metryka | Wartość |
|---|---|
| Kompilator Blood | `blood 0.0.26 (#9278c48e, store vintage #33f2e756)` |
| Importy hosta WASM | **0** (`IMPORTS: []`) w obu grach |
| `sektor_hs.wasm` (Arena / Hearthstone) | **51 801 B (50.6 KiB raw)** / **19 571 B (19.1 KiB gzip)** |
| `blood_engine.wasm` (Kampania / Deckbuilder) | **46 303 B (45.2 KiB raw)** / **18 009 B (17.6 KiB gzip)** |
| Malowane assety WebP (styl *Hearthstone*) | **13 ilustracji (`488.3 KiB` łącznie)** |
| Testy Blood (`blood test`) | **32/32** (`engine` + `horror_cards` + `sektor_hs` + `std.Tape` + `pkg/verify`) |
| Lint (`blood lint`) | **0 findings** |
| Smoke test WASM (Node.js) | `smoke.mjs`: **12 meczów (799 kroków)** · `smoke-hs.mjs`: **10 meczów (685 kroków)** |

## Struktura

```text
blood-engine/
  workspace.blood          # przypięty toolchain: "0.0.26", 3 pakiety
  engine/                  # pure, deterministyczny rdzeń 2D w stylu Godota (caps: [])
    src/scene.blood        # płaski SceneTree, Transform2D, Node2D/Sprite2D/Camera2D
    src/assets.blood       # AssetRegistry (Texture/Audio/Scene/Shader/Font)
    src/input.blood        # InputMap z akcjami i detekcją zbocza
    src/backend.blood      # GameApp<Action> + RenderBackend (.Headless)
    src/rng.blood          # SplitMix64, Fisher-Yates, RngSource, FNV-1a Hasher
    src/clock.blood        # fixed-timestep Accumulator (60 Hz)
    src/handles.blood      # generational handles (SlotPool)
    src/events.blood       # AudioEvent, FxEvent, DrawCmd, @derive(Copy, std.SoA) Particle
    src/fx.blood           # drgania, światło, mgła, cząsteczki SoA (bez NaN/Inf)
    src/snapshot.blood     # płaski bufor u32 pod pamięć liniową WASM
  games/sektor-hs/         # Gra 1: Arena 1v1 w stylu Hearthstone (caps: [])
  games/horror-cards/      # Gra 2: Kampania roguelite deckbuilder (caps: [])
  web/                     # backend przeglądarkowy (zero bundlerów, zero node_modules)
    index.html, hs.js      # SEKTOR ZERO: Arena (Hearthstone)
    classic.html, main.js  # SEKTOR ZERO: Kampania (deckbuilder)
    audio.js, style.css    # proceduralny Web Audio (biohazard) + wspólne style
    assets/                # 13 grafik WebP w stylu Hearthstone + manifest.json
    smoke.mjs, smoke-hs.mjs
  scripts/build-wasm*.sh   # build obu celów freestanding WASM + pomiar raw/gzip
  docs/
    godot-architecture.md  # Blood (natywny vs WASM) i mapowanie na koncepty Godota
    blood-notes.md         # szczere notatki z pracy z Blood 0.0.26
  .github/workflows/ci.yml # CI: check, lint, test, oba buildy .wasm i smoke testy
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
node web/smoke.mjs
node web/smoke-hs.mjs
python3 -m http.server 8787 --directory web
# otwórz http://localhost:8787 (Arena) lub http://localhost:8787/classic.html (Kampania)
```

## Licencja

[MIT](LICENSE)
