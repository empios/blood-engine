# v0.19 • v0.20 w toku

Baza 05e0cd0. [Audyt](engine-audit.md), [architektura i uruchomienie](architecture.md), [pomiary](performance-baseline.md), [dług](technical-debt.md), [kolejność etapów](roadmap.md).

## Zweryfikowany zakres

- Studio Obsidian • biblioteka czterech obiektów, inspektor z próbką koloru, opcjonalna panorama. Blood 135/135, smoke WASM, 75 363 B (29 395 B gzip).

- engine.gpu w Blood, G3D1 v1, macierz Camera3D, culling AABB, Camera2D i SpriteAtlas. Bez migracji BUI1 i M3D1.
- Opcjonalny WebGL2 w Lab 3D, bufor głębi, CCW, mgła, szkielet, odtworzenie siatki po utracie urządzenia. Test techniczny używa indeksowanych instancji 2D, UV, alpha, warstw RGBA8 i renderowania do tekstury.
- Lokalnie check i lint czyste, 134/134 testy, 46/46 wybranych w --seeds 24. Sześć buildów opt z i sześć smoke Node przeszło. Host Linux zbudowany, przy starcie brak obsługi okna Wayland/XCB/xkbcommon. Brak potwierdzenia renderowania natywnego.
- Chromium SwiftShader przeszedł test pikseli i wymuszone WebGL2 → Canvas → WebGL2. Dodano krok CI, zdalny workflow nieuruchomiony. Ostatnia mediana dla 50 tys. instancji 758,5 ms na CPU. Canvas pozostaje domyślny.

## Odroczona projekcja GPU

PR #1 scalony na 93fcedf. Ruch kamery i automatyczny obrót pomijają software sort. Test zgodności M3D1 obejmuje pięć trybów, raycast, CSG i BLVL. 134/134 testy Blood, Chromium SwiftShader i smoke 3D przeszły lokalnie. 100 aktualizacji WASM spadło z 12,1772 do 0,1099 ms. Edycja siatki i picking mogą nadal generować M3D1.

## Kolejny krok

[Plan rozwoju](plan.md) zaczyna się od testu indeksowanego quada z UV i dekodera zgodnego z G3D1 v1.

Indeksowane siatki 3D z UV, materiały i instancje 3D, wspólny bufor poleceń Blood oraz test sprzętowy. Lab prezentuje obraz w 1280×720. Studio nadal używa Canvas. v0.20 w toku.

## Studio i strona projektu

Nowy interfejs Studio i strona główna działają w katalogu web. Stary cel index.html otwiera się jako bsl4.html. Graficzne zasoby UI gier pozostają poza Studio. Build Pages obejmuje sześć modułów WASM. Dalsza praca nad rendererem pozostaje w zakresie v0.20.

## Witryna i lokalizacja Studio

Dodano wybór EN/PL bez przeładowania sceny. Test scripts/test-studio.py sprawdza zmianę języka, Undo po przełączeniu i zawartość trzech zakładek strony w szerokościach 390 i 1440 px. Odznaki projektu są lokalnymi SVG. Stan CI pochodzi z GitHub Actions. Laboratoria pozostają po polsku.
