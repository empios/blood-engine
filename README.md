# blood-engine

Lekki, deterministyczny silnik gier 2D napisany od zera w języku **[Blood](https://github.com/anomalyco/blood)** (`anomalyco/blood`) wraz z pierwszą grą demonstracyjną — survival-horrorową turową karcianką o apokalipsie zombie i wirusach **„SEKTOR ZERO”** — kompilowany do samodzielnego (freestanding) WebAssembly bez zależności hosta.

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

Projekt rozdziela generyczny silnik od gry, tak aby kolejne gry (np. arcade lub roguelike) mogły wykorzystywać ten sam rdzeń `engine/` — pełna zmiana oprawy gry z okultyzmu na apokalipsę zombie / biohazard nie wymagała ani jednej zmiany w `engine/`:

```text
blood-engine/
  workspace.blood          # przypięty toolchain: "0.0.26"
  engine/                  # pure, deterministyczny rdzeń 2D (caps: [])
    src/rng.blood          # SplitMix64, Fisher-Yates, granica efektu RngSource, FNV-1a Hasher
    src/clock.blood        # fixed-timestep Accumulator (60 Hz), FrameClock
    src/handles.blood      # data-oriented generational handles (SlotPool)
    src/events.blood       # AudioEvent, FxEvent, DrawCmd, @derive(Copy, std.SoA) Particle, EventSink
    src/fx.blood           # animacje niezależne od tur (drgania, światło/stroboskop, mgła, cząsteczki SoA)
    src/snapshot.blood     # kompaktowy bufor u32 pod pamięć liniową WASM (zero alokacji per klatka)
    src/engine_tests.blood # testy jednostkowe silnika
  games/horror-cards/      # „SEKTOR ZERO” — survival-horrorowa karcianka zombie/wirus (caps: [])
    src/types.blood        # refinement types (where), GameState, Phase, Action
    src/cards.blood        # 13 kart (broń, pancerz, leki, ryzykowne zastrzyki, infekcje/mutacje)
    src/enemies.blood      # 4 obiekty: Zainfekowany Sanitariusz, Nosiciel Zarodników, Rzeźnik z Izolatki, Pacjent Zero
    src/rules.blood        # deterministyczne przejścia step(), tasowanie, reshuffle, checksum FNV-1a
    src/phase_model.blood  # abstrakcyjna maszyna faz dla pkg/verify
    src/render.blood       # mostek FxState + płaski snapshot pod Canvas 2D
    src/wasm_api.blood     # eksporty @export oparte o uchwyt std.hot (bez std.Unsafe)
    src/game_tests.blood   # testy jednostkowe mechanik, statusów, infekcji i odrzuceń
    src/prop_tests.blood   # testy własnościowe std.Tape + verify.property (shrinking)
    src/verify_tests.blood # dowody pkg/verify (model checking + bramka mutacyjna verify.breaks)
  web/                     # ultralekki host Canvas 2D + Web Audio (zero bundlerów, zero node_modules)
    index.html, style.css, main.js, audio.js, smoke.mjs
  scripts/build-wasm.sh    # build freestanding WASM + pomiar raw/gzip -> web/build-info.json
  docs/blood-notes.md      # szczere notatki z pracy z Blood 0.0.26
  .github/workflows/ci.yml # CI: check, lint, test, build .wasm, Node smoke test
```

## Gra demonstracyjna: **SEKTOR ZERO**

- **4 sektory (spotkania):** *Zainfekowany Sanitariusz* (`OBJ-017`) → *Nosiciel Zarodników* (`OBJ-042`) → *Rzeźnik z Izolatki* (`OBJ-089`) → *Pacjent Zero* (`KOMORA-00`).
- **Zasoby:** **HP** (maks. 40), **Odporność** przed wirusem (maks. 30 — spadek do 0 kończy się mutacją i zgonem; `<= 8` włącza alarmową czerwoną poświatę, szybsze migotanie świetlówki i bicie serca) oraz **Akcje / Ammo** (łuski strzelby na turę).
- **13 kart:** *Nóż Taktyczny*, *Płyta Balistyczna*, *Koktajl Mołotowa*, *Maczeta*, *Bandaż i Adrenalina*, *Brudna Strzykawka*, *Strzelba Kal. 12*, *Surowica Antywirusowa*, *Barykada z Drutu*, *Granat Błyskowy*, *Teczka CDC* oraz 2 infekcje wrzucane do talii (*Wirus: Gorączka*, *Mutacja: Nekroza*).
- **Statusy:** *Osłona*, *Krwawienie*, *Strach*, *Skupienie*.
- **Sterowanie:** kliknięcie kart lub klawisze `1`–`7`, `E`/`Spacja` (koniec tury), `R` (reset), `M` (audio), przycisk **Replay** (deterministyczne odtworzenie nagrania z kamery `CAM-04`).
- **Zero zewnętrznych assetów:** proceduralny bunkier kwarantanny, śluza, migająca świetlówka, czerwony stroboskop biohazard, taśma ostrzegawcza, zarodniki, krew na betonie, portrety zombie/mutantów i syntezator Web Audio (strzały, koktajl Mołotowa, kliknięcia Geigera, syrena śluzy, bicie serca, linia płaska EKG).

## Wymagania i szybki start

```sh
sudo apt-get update && sudo apt-get install -y clang lld
curl -fsSL https://blood-lang.org/install.sh | sh -s -- --version 0.0.26
export PATH="$HOME/.blood/bin:$PATH"
blood --version

blood pkg fetch
blood check
blood lint
blood test --show-output
blood test --seeds 24
./scripts/build-wasm.sh
node web/smoke.mjs
python3 -m http.server 8787 --directory web
```

## Notatki z Blood `0.0.26`

Zobacz [`docs/blood-notes.md`](docs/blood-notes.md).

## Licencja

[MIT](LICENSE)
