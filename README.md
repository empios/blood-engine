# blood-engine

Lekki, deterministyczny silnik gier 2D napisany od zera w języku **[Blood](https://github.com/anomalyco/blood)** (`anomalyco/blood`) wraz z pierwszą grą demonstracyjną — okultystyczną turową karcianką horrorową **„Płomień i Cień”** — kompilowany do samodzielnego (freestanding) WebAssembly bez zależności hosta.

> **Uwaga (pre-alpha):** Ten projekt powstał na wersji **Blood `0.0.26 (#9278c48e, store vintage #33f2e756)`**, która jest w fazie **pre-alpha** (brak gwarancji wstecznej kompatybilności przed `1.0`). Projekt nie używa `std.crypto`, `pkg/tls` ani żadnych nieaudytowanych zależności.

## Liczby na szybko

| Metryka | Wartość |
|---|---|
| Kompilator Blood | `blood 0.0.26 (#9278c48e, store vintage #33f2e756)` |
| Target WASM | `wasm32-unknown-unknown --emit cdylib --opt z` |
| Importy hosta WASM | **0** (`IMPORTS: []`) |
| Rozmiar `.wasm` (raw) | **46 303 B (45.22 KiB)** |
| Rozmiar `.wasm` (`gzip -9`) | **18 009 B (17.59 KiB)** |
| Testy Blood (`blood test`) | **22/22** (jednostkowe + `std.Tape` + `verify.property` + `pkg/verify`) |
| Lint (`blood lint`) | **0 findings** |
| Smoke test WASM (Node.js) | **12 partii + pełne replaye (799 kroków), 0 trapów** |

## Architektura

Projekt rozdziela generyczny silnik od gry, tak aby kolejne gry (np. arcade lub roguelike) mogły wykorzystywać ten sam rdzeń `engine/`:

```text
blood-engine/
  workspace.blood          # przypięty toolchain: "0.0.26"
  engine/                  # pure, deterministyczny rdzeń 2D (caps: [])
    src/rng.blood          # SplitMix64, Fisher-Yates, granica efektu RngSource, FNV-1a Hasher
    src/clock.blood        # fixed-timestep Accumulator (60 Hz), FrameClock
    src/handles.blood      # data-oriented generational handles (SlotPool)
    src/events.blood       # AudioEvent, FxEvent, DrawCmd, @derive(Copy, std.SoA) Particle, EventSink
    src/fx.blood           # animacje niezależne od tur (drgania, świeca, mgła, cząsteczki SoA, bez NaN/Inf)
    src/snapshot.blood     # kompaktowy bufor u32 pod pamięć liniową WASM (zero alokacji per klatka)
    src/engine_tests.blood # testy jednostkowe silnika
  games/horror-cards/      # „Płomień i Cień” — turowa karcianka horrorowa (caps: [])
    src/types.blood        # refinement types (where), GameState, Phase, Action
    src/cards.blood        # 13 kart (atak, osłona, odnowa, rytuały za Sanity, kontrola, klątwy)
    src/enemies.blood      # 4 byty: Latarnik, Cień z Lustra, Dzwonnik, Szept ze Studni
    src/rules.blood        # deterministyczne przejścia step(), tasowanie, reshuffle, checksum FNV-1a
    src/phase_model.blood  # abstrakcyjna maszyna faz dla pkg/verify
    src/render.blood       # mostek FxState + płaski snapshot pod Canvas 2D
    src/wasm_api.blood     # eksporty @export oparte o uchwyt std.hot (bez std.Unsafe)
    src/game_tests.blood   # testy jednostkowe mechanik, statusów, klątw i odrzuceń
    src/prop_tests.blood   # testy własnościowe std.Tape + verify.property (shrinking)
    src/verify_tests.blood # dowody pkg/verify (model checking + bramka mutacyjna verify.breaks)
  web/                     # ultralekki host Canvas 2D + Web Audio (zero bundlerów, zero node_modules)
    index.html, style.css, main.js, audio.js, smoke.mjs
  scripts/build-wasm.sh    # build freestanding WASM + pomiar raw/gzip -> web/build-info.json
  docs/blood-notes.md      # szczere notatki z pracy z Blood 0.0.26
  .github/workflows/ci.yml # CI: check, lint, test, build .wasm, Node smoke test
```

## Gra demonstracyjna: **Płomień i Cień**

- **4 spotkania:** *Latarnik* → *Cień z Lustra* → *Dzwonnik* → *Szept ze Studni*.
- **Zasoby:** **HP** (maks. 40), **Poczytalność / Sanity** (maks. 30 — spadek do 0 kończy grę; `<= 8` uruchamia bicie serca i agresywniejsze migotanie świecy) oraz **Zapałki** (energia na turę).
- **13 kart:** *Zardzewiały Sztylet*, *Woskowa Tarcza*, *Płomień Zapałki*, *Szept Ostrza*, *Spokojny Oddech*, *Rytuał Krwi*, *Oko Otchłani*, *Srebrny Kielich*, *Lustrzana Pieczęć*, *Dzwon Ciszy*, *Stara Księga* oraz 2 klątwy wrzucane przez wrogów (*Klątwa: Zgaszony Knot*, *Klątwa: Szept*).
- **Statusy:** *Osłona*, *Krwawienie*, *Strach*, *Oświecenie*.
- **Sterowanie:** kliknięcie kart lub klawisze `1`–`7`, `E`/`Spacja` (koniec tury), `R` (nowa gra), `M` (dźwięk), przycisk **Replay** (odtwarza rozgrywkę deterministycznie krok po kroku).
- **Zero zewnętrznych assetów:** proceduralny stół, świeca, portrety wrogów, rysunki kart i syntezator Web Audio (szelest, zapałka, uderzenie, bicie serca, mroczny dzwon).

## Wymagania i szybki start

1. Zainstaluj oficjalny toolchain `anomalyco/blood` (przypięta wersja `0.0.26`) oraz `clang` i `lld` (`wasm-ld`):

```sh
sudo apt-get update && sudo apt-get install -y clang lld
curl -fsSL https://blood-lang.org/install.sh | sh -s -- --version 0.0.26
export PATH="$HOME/.blood/bin:$PATH"
blood --version
```

2. Pobierz zablokowaną zależność testową (`verify`), sprawdź, przetestuj i zbuduj `.wasm`:

```sh
blood pkg fetch
blood check
blood lint
blood test --show-output
blood test --seeds 24
./scripts/build-wasm.sh
node web/smoke.mjs
```

3. Uruchom demo lokalnie (np. przez wbudowany serwer Pythona):

```sh
python3 -m http.server 8787 --directory web
# otwórz http://localhost:8787
```

## Notatki z Blood `0.0.26`

Zobacz [`docs/blood-notes.md`](docs/blood-notes.md) — pełna lista rzeczy, które zadziałały świetnie (`blood check`, `std.SoA`, `std.Tape`, `pkg/verify`, rozmiar `.wasm`) oraz napotkanych ograniczeń i obejść.

## Licencja

[MIT](LICENSE)
