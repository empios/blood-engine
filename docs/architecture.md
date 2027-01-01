# Granica renderera

Symulacja Blood pozostaje niezależna od urządzenia. RenderBackend nadal obsługuje DrawCmd, a dane przestrzenne pochodzą z Mesh3D i Camera3D. M3D1 v1 opisuje współrzędne ekranowe i kolor. Nie da się z niego odzyskać głębokości. BUI1 i M3D1 pozostają bez zmian.

Nowy kontrakt rozdziela geometrię statyczną od macierzy kamery. Host przechowuje bufory GPU do zmiany checksumy siatki lub utraty kontekstu. Bufory WASM należy odczytywać ponownie po alokacjach. Przeglądarka odpowiada za zasoby WebGL2 i kompozycję z interfejsem Canvas. Przy niedostępnym urządzeniu host korzysta z istniejącego strumienia M3D1. Nie zmieniamy zegara ani kolejności symulacji.

## Uruchomienie eksperymentu

Po scripts/build-wasm-3d.sh uruchom python3 -m http.server --directory web i wybierz /lab3d.html?renderer=webgl2. Bez parametru działa Canvas. Testy przeglądarkowe wymagają Chromium i pythonowego Playwright. Polecenie python3 scripts/test-gpu.py --bench uruchamia też pomiar na SwiftShader.

RenderDevice w web/webgl2.js jest właścicielem osobnego canvasu. begin(w,h,dpi,target) czyści kolor i głębię, ustawia viewport i zeruje stats. upload(words,key) przyjmuje G3D1. draw(vp,fog,wire) rysuje nieprzezroczystą siatkę. texture(w,h,bytes) przyjmuje RGBA8. sprites(texture,batch) pobiera Float32Array z rekordami x,y,w,h,u,v,du,dv w logicznych pikselach i znormalizowanych UV. Jedna tekstura na partię. Kolejność instancji jest kolejnością mieszania. target(w,h) tworzy framebuffer z głębią, jego texture można odczytać w kolejnym przebiegu (odwróć V dla osi Y w dół). release(texture), target.dispose() i device.dispose() zwalniają obiekty. Po odtworzeniu kontekstu klient musi ponownie utworzyć tekstury i cele. Lab ponawia upload przy zmianie sumy kontrolnej lub odtworzeniu urządzenia.

engine.gpu.append_sprite przekształca Rect2 przez Camera2D i pobiera region SpriteAtlas. Zwraca false bez zmiany bufora dla niewidocznego lub błędnego rekordu. Wywołujący grupuje kolejne rekordy jednego atlasu w SnapshotBuf, przekazuje widok Float32Array do sprites i czyści bufor przy zmianie materiału. textureArray(w,h,layers,bytes) przyjmuje kolejne pełne warstwy RGBA8. Trzeci argument sprites wybiera jedną warstwę dla całej partii. Macierz 3D trafia do 64-bajtowego bloku std140. Liczniki dotyczą przesłanych trójkątów przed testami GPU i wiązań tekstur podczas rysowania.

## Interfejs Studio

[Widok referencyjny](../web/studio-preview.png) przedstawia rzeczywisty edytor z domyślną sceną. Makieta ma trzy strefy. Pasek pliku i narzędzia HTML obsługują akcje WASM, środek zawiera doki i viewport, a dolny pas pokazuje konsolę, historię i stan sceny. Minimalna szerokość robocza wynosi 880 px. Na węższych ekranach przewijaj w poziomie.

Blood nadal wyznacza prostokąty doków, obsługuje wskaźnik i stan. Studio używa niezależnego dekodera web/bui.js i warstwy web/studio-panels.js. Pomija kolory i tekstury gier. Skórki Blood UI oraz pliki web/assets/dd pozostają w hostach demonstracyjnych. Współrzędne logiczne 1280×720 są skalowane do rozmiaru bufora wyświetlacza. Po zmianie sceny lub rozmiaru host odświeża widok.

Polecenie python3 scripts/test-studio.py uruchamia test interakcji. Opcja --capture aktualizuje obraz strony projektu i obu wersji README po zbudowaniu engine_editor.wasm.

## Language and site presentation

Studio starts in English. The language selector switches the existing WASM session between English and Polish. The explicit URL parameter `?lang=en` or `?lang=pl` takes precedence over the stored `vampire.studio.lang` preference. Shared BUI1 IDs remain unchanged. The labs still use Polish.

The castle in web/nightfall.webp is original AI-generated site artwork, independent of the renderer. The tool previews are captures of the actual tools. The badges in web/badges describe project metadata. The separate GitHub Actions badge reports live CI status.

### Studio Obsidian

Blood owns the inspector layout. Docks at least 500 logical pixels tall reserve a selection header. The host docks the four creation commands below the tree when all rows fit above them. Otherwise Add node opens the same controls as a popup. Panorama toggles a screen-space backdrop from the website. It has no BSCN representation and does not affect picking, lighting or exports. The inspector sphere illustrates the palette swatch with a gradient.
