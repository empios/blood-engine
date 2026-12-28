# blood-engine

Lekki, deterministyczny silnik gier 2D inspirowany **Godotem** (`SceneTree`, `Transform2D`, `AssetRegistry`, `InputMap`, `GameApp`, `RenderBackend`), napisany od zera w języku **[Blood](https://github.com/anomalyco/blood)** (`anomalyco/blood`).

> **Blood to NIE jest język webowy.** To kompilowany język systemowy (LLVM) z własnym stosem natywnym (`pkg/ui`, `pkg/gpu`, `pkg/shader`, `pkg/audio`). Przeglądarkowe demo (**SEKTOR ZERO** — karcianka survival-horror w klimacie zombie/wirusów i stylu *Hearthstone*) kompiluje ten sam rdzeń do freestanding WebAssembly jako jeden z backendów. Zobacz [`docs/godot-architecture.md`](docs/godot-architecture.md).

> **Uwaga (pre-alpha):** Toolchain **Blood `0.0.26 (#9278c48e, store vintage #33f2e756)`** jest w fazie **pre-alpha** (brak gwarancji wstecznej kompatybilności przed `1.0`). Projekt nie używa `std.crypto`, `pkg/tls` ani nieaudytowanych zależności.

## Liczby na szybko

| Metryka | Wartość |
|---|---|
| Kompilator Blood | `blood 0.0.26 (#9278c48e, store vintage #33f2e756)` |
| Target WASM | `wasm32-unknown-unknown --emit cdylib --opt z` |
| Importy hosta WASM | **0** (`IMPORTS: []`) |
| Rozmiar `.wasm` (raw / `gzip -9`) | **46 303 B (45.2 KiB)** / **18 009 B (17.6 KiB)** |
| Malowane assety (WebP) | **13 grafik w stylu Hearthstone (`488.3 KiB` łącznie)** |
| Testy Blood (`blood test`) | **26/26** (silnik + gra + `std.Tape` + `verify.property` + `pkg/verify`) |
| Lint (`blood lint`) | **0 findings** |
| Smoke test WASM (Node.js) | **12 partii + pełne replaye (799 kroków), 0 trapów** |

## Architektura

```text
blood-engine/
  workspace.blood          # przypięty toolchain: "0.0.26"
  engine/                  # pure, deterministyczny rdzeń 2D w stylu Godota (caps: [])
    src/scene.blood        # płaski SceneTree, Transform2D, Node2D/Sprite2D/Camera2D, DrawCmd
    src/assets.blood       # platform-agnostic AssetRegistry (Texture/Audio/Scene/Shader/Font)
    src/input.blood        # InputMap z nazwanymi akcjami i pressed/just_pressed
    src/backend.blood      # trait GameApp<Action> + granica efektu RenderBackend (.Headless)
    src/rng.blood          # SplitMix64, Fisher-Yates, RngSource, hasher FNV-1a
    src/clock.blood        # fixed-timestep Accumulator (60 Hz), FrameClock
    src/handles.blood      # generational handles (SlotPool)
    src/events.blood       # AudioEvent, FxEvent, DrawCmd, @derive(Copy, std.SoA) Particle
    src/fx.blood           # animacje niezależne od tur (światło, stroboskop, mgła, cząsteczki SoA)
    src/snapshot.blood     # kompaktowy bufor u32 pod pamięć liniową WASM
    src/engine_tests.blood # testy jednostkowe wszystkich modułów silnika
  games/horror-cards/      # „SEKTOR ZERO” — survival-horrorowa karcianka zombie/wirus (caps: [])
    src/types.blood        # refinement types (where), GameState, Phase, Action
    src/cards.blood        # 13 kart (broń, pancerz, leki, ryzykowne zastrzyki, infekcje)
    src/enemies.blood      # 4 obiekty: Sanitariusz, Nosiciel Zarodników, Rzeźnik, Pacjent Zero
    src/rules.blood        # deterministyczne reguły step(), tasowanie, reshuffle, checksum FNV-1a
    src/phase_model.blood  # abstrakcyjna maszyna faz dla pkg/verify
    src/render.blood       # mostek FxState + płaski snapshot pod host
    src/wasm_api.blood     # eksporty @export oparte o std.hot (bez std.Unsafe)
    src/game_tests.blood   # testy jednostkowe mechanik, statusów, infekcji i odrzuceń
    src/prop_tests.blood   # testy własnościowe std.Tape + verify.property
    src/verify_tests.blood # dowody pkg/verify + bramka mutacyjna verify.breaks
  web/                     # backend przeglądarkowy Canvas 2D + Web Audio (zero bundlerów, zero node_modules)
    assets/                # 13 malowanych grafik WebP + manifest.json (plansza, 4 bossów, 8 kart)
    index.html, style.css, main.js, audio.js, smoke.mjs
  docs/
    godot-architecture.md  # wyjaśnienie Blood (natywny vs WASM) i mapowanie na koncepty Godota
    blood-notes.md         # szczere notatki z pracy z Blood 0.0.26
  scripts/build-wasm.sh    # build freestanding WASM + pomiar raw/gzip
  .github/workflows/ci.yml # CI: check, lint, test, build .wasm, Node smoke test
```

## Malowane assety (`web/assets/`)

Wygenerowane przy użyciu modelu obrazowego (Nano Banana) w spójnym, malarskim stylu *Hearthstone* i zoptymalizowane do WebP (`488.3 KiB` łącznie):
- **Plansza:** `bg_bunker.webp` (`1280×720`)
- **4 bossów (`512×512`):** `enemy_medic`, `enemy_spore`, `enemy_butcher`, `enemy_patient_zero`
- **8 kart (`384×384`):** `card_knife`, `card_kevlar`, `card_molotov`, `card_machete`, `card_medkit`, `card_dirty_syringe`, `card_shotgun`, `card_serum` *(wszystkie 7 unikalnych kart talii startowej + 2 ikoniczne nagrody; pozostałe 5 kart nagród/infekcji używa stylizowanych ramek fallback z automatycznym ładowaniem plików `.webp` po ich dodaniu — generowanie pozostałych 5 grafik zatrzymał chwilowy limit kwoty generatora obrazów)*.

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
node web/smoke.mjs
python3 -m http.server 8787 --directory web
```

## Licencja

[MIT](LICENSE)
