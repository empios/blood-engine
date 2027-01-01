<p align="center"><img src="web/mark.svg" width="70" alt=""></p>
<h1 align="center">Vampire Blood Engine</h1>
<p align="center">Silnik 2D i 3D z wizualnym edytorem scen w przeglądarce.</p>

<p align="center">
  <a href="https://github.com/empios/vampire-blood-engine/actions/workflows/ci.yml"><img alt="CI main" height="34" src="web/badges/ci.svg"><img alt="main workflow status" height="28" src="https://img.shields.io/github/actions/workflow/status/empios/vampire-blood-engine/ci.yml?branch=main&amp;style=flat-square&amp;label=&amp;color=541c29"></a>
  <a href="docs/engine-progress.md"><img alt="Pre-alpha" src="web/badges/stage.svg"></a>
  <a href="docs/plan.md"><img alt="v0.20 dev" src="web/badges/roadmap.svg"></a>
  <a href="workspace.blood"><img alt="Blood 0.0.26" src="web/badges/toolchain.svg"></a>
  <a href="LICENSE"><img alt="MIT" src="web/badges/license.svg"></a>
</p>

<p align="center"><a href="https://empios.github.io/vampire-blood-engine/">Strona projektu</a> &nbsp; · &nbsp; <a href="https://empios.github.io/vampire-blood-engine/studio.html?lang=pl">Otwórz Studio</a> &nbsp; · &nbsp; <a href="https://empios.github.io/vampire-blood-engine/lab3d.html?renderer=webgl2">Lab 3D</a> &nbsp; · &nbsp; <a href="README.md">English</a></p>

[![Vampire Engine Studio](web/studio-preview.png)](https://empios.github.io/vampire-blood-engine/studio.html?lang=pl)

## Pierwsza scena

[Otwórz Studio](https://empios.github.io/vampire-blood-engine/studio.html?lang=pl) na komputerze. Dodaj sześcian, przeciągnij wartość **Pozycja X** i cofnij zmianę. Naciśnij **Start**, a po kilku sekundach **Stop**. Edytor porówna sumę kontrolną sceny z wartością sprzed symulacji. **Zapisz** pobiera plik BSCN, który możesz otworzyć ponownie.

| Narzędzie | Co możesz sprawdzić |
|---|---|
| [Studio](web/studio.js) | Hierarchia, inspektor, historia poleceń, symulacja 60 Hz i powrót do edycji |
| [Lab 3D](web/lab3d.js) | Rzeźbienie w wokselach i porównanie Canvas z eksperymentalnym WebGL2 |
| [Edytor poziomów](web/editor.js) | Zapisz mapę BLVL, następnie wczytaj ją w Lab 3D i obejrzyj wygenerowaną geometrię |
| [Rdzeń Blood](engine/src) | Stały krok, generator z ziarnem, ECS, fizyka 2D i zapytania przestrzenne 3D |

Studio ma osobny interfejs narzędziowy. Skórki Blood UI służą grom. [Plan](docs/plan.md) obejmuje indeksowane siatki z UV, import GLB i eksport projektów.

## Szybki start

Na Linuksie przygotuj Git, curl, Clang 16+, LLD z wasm-ld, Node.js 22+ i Python 3. Poniższe polecenia instalują przypiętą wersję Blood i budują dwa moduły WASM.

```sh
git clone https://github.com/empios/vampire-blood-engine.git
cd vampire-blood-engine
curl -fsSL https://blood-lang.org/install.sh | sh -s -- --version 0.0.26
export PATH="$HOME/.blood/bin:$PATH"
blood pkg fetch
./scripts/build-wasm-editor.sh
./scripts/build-wasm-3d.sh
python3 -m http.server 8787 --bind 127.0.0.1 --directory web
```

Otwórz [Engine Studio](http://127.0.0.1:8787/studio.html?lang=pl) lub porównaj [Lab 3D na Canvas](http://127.0.0.1:8787/lab3d.html) z [Lab 3D na WebGL2](http://127.0.0.1:8787/lab3d.html?renderer=webgl2).

## Testy regresji

W katalogu głównym projektu uruchom poniższe polecenia. Istniejące demonstracje sprawdzają zgodność po zmianach.

```sh
set -e
blood check
blood lint
blood test --show-output
blood test --seeds 24
for script in scripts/build-wasm*.sh; do "$script"; done
for test in web/smoke*.mjs; do node "$test"; done
```

Do testów pikseli i odzyskiwania kontekstu przygotuj Chromium i Playwright dla Pythona. Uruchom `python3 scripts/test-gpu.py`. Opcja `--bench` włącza pomiary.

[Mapa pakietów](docs/packages.md) · [Formaty](docs/abi-spec.md) · [Pomiary](docs/performance-baseline.md) · [Dziennik](docs/engine-progress.md) · [Roadmapa](docs/roadmap.md) · [Zasady współpracy](AGENTS.md)
