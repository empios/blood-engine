<p align="center"><img src="docs/vampire.svg" width="100%" alt="Vampire Blood Engine"></p>

<h3 align="center">Edytuj scenę. Włącz symulację 60 Hz. Po zatrzymaniu sprawdź stan początkowy.</h3>

<p align="center"><a href="#szybki-start">Szybki start</a> · <a href="docs/architecture.md">Architektura</a> · <a href="docs/plan.md">Plan rozwoju</a> · <a href="README.md">English</a></p>

**vampire-blood-engine** to lekki silnik 2D i 3D napisany w języku [Blood](https://github.com/anomalyco/blood). Wizualny edytor Engine Studio działa w przeglądarce. Biblioteki symulacji i UI nie potrzebują bezpośredniego dostępu do przeglądarki, plików ani zegara systemowego.

**Pre-alpha** · baza v0.19 · v0.20 w budowie · Blood 0.0.26 · [MIT](LICENSE)

![Engine Studio z hierarchią sceny, widokiem 3D i inspektorem](docs/screenshots/engine-studio.png)

**Pierwsza próba w Studio.** Dodaj węzeł, cofnij zmianę i ponów ją. Włącz **Play**, odczekaj kilka sekund i naciśnij **Stop**. Edytor porówna sumę kontrolną przywróconej sceny z wartością sprzed symulacji. Zapisz scenę w pliku BSCN i otwórz ją ponownie.

## Szybki start

Na Linuksie przygotuj Git, curl, Clang 16+, LLD z wasm-ld, Node.js 22+ i Python 3. Poniższe polecenia instalują przypiętą wersję Blood i budują dwa moduły WASM.

```sh
git clone https://github.com/empios/blood-engine.git vampire-blood-engine
cd vampire-blood-engine
curl -fsSL https://blood-lang.org/install.sh | sh -s -- --version 0.0.26
export PATH="$HOME/.blood/bin:$PATH"
blood pkg fetch
./scripts/build-wasm-editor.sh
./scripts/build-wasm-3d.sh
python3 -m http.server 8787 --bind 127.0.0.1 --directory web
```

Otwórz [Engine Studio](http://127.0.0.1:8787/studio.html) lub porównaj [Lab 3D na Canvas](http://127.0.0.1:8787/lab3d.html) z [Lab 3D na WebGL2](http://127.0.0.1:8787/lab3d.html?renderer=webgl2).

| ![Ruiny i roślinność](docs/screenshots/lab-3d-ruins.png) | ![Edycja wokseli](docs/screenshots/lab-3d-voxel-csg.png) |
|:---|:---|
| **Geometria proceduralna** · Obracaj kamerę i oglądaj teren, ruiny i roślinność. | **Woksele** · Kliknięcie wycina otwór. Shift z kliknięciem dodaje materiał. |
| ![Edytor poziomów](docs/screenshots/level-editor.png) | ![Biblioteka komponentów](docs/screenshots/bloodui-kit.png) |
| **[Edytor poziomów](http://127.0.0.1:8787/editor.html)** · Wyeksportuj mapę BLVL, następnie wczytaj ją w Lab 3D. | **[UI Kit](http://127.0.0.1:8787/ui-kit.html)** · Obejrzyj kontrolki i motywy interfejsu. |

## Co już działa

- [Rdzeń](engine/src) udostępnia drzewo sceny, ECS, stały krok symulacji, generator losowy z ziarnem, fizykę 2D i zapytania przestrzenne 3D.
- [Studio](games/engine-editor/src) łączy [własne UI](ui/src), historię poleceń i widok Canvas. BUI1 opisuje polecenia rysowania, M3D1 przenosi rzutowane trójkąty.
- [WebGL2](web/webgl2.js) w Lab 3D odbiera siatkę i macierz kamery z Blood. Ruch kamery pomija sortowanie na CPU. Po utracie kontekstu obraz przejmuje Canvas.
- [Host natywny](docs/native-host.md) kompiluje się na Linuksie. Okno wymaga bibliotek platformy. Wyniki SwiftShader opisują renderowanie programowe.

Najbliższy etap obejmuje indeksowane siatki 3D z UV. Import GLB, wspólne polecenia Studio i CLI oraz eksport projektów są w [planie](docs/plan.md).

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
