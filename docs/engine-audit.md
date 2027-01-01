# Przejęcie v0.19

Punkt odniesienia 05e0cd0 na main (jedyna gałąź origin). Po 55db6e4 zmieniła się powłoka Studio i laboratoriów. Historia funkcji pozostaje w roadmapie. Skan takeover wykrył 59 plików multimedialnych i ryzyko nieudokumentowanych licencji. Jego heurystyka „tests=false” pomija testy Blood. Wyniki wykonania są w [pomiarach](performance-baseline.md).

## Granice dziewięciu pakietów

- engine i engine_ui zachowują caps bez uprawnień. SceneTree, Mesh3D, Camera2D/3D, SlotPool, SnapshotBuf i ProfilerRing nadają się do dalszego użycia.
- horror-cards, sektor-hs, sector-runner i physics-lab to cele regresji BLOD, BSL4, RUN4 i PHY1. Nie zmieniamy reguł.
- lab-3d ma źródłowy mesh, kamerę, eksport OBJ i osobny strumień do malowania. engine-editor łączy M3D1 z BUI1 i BSCN. native-host konwertuje trójkąty i podzbiór UI do ui.engine.TriInst i View.tris.
- RenderBackend obsługuje DrawCmd przez Headless. Brakuje kontraktu głębokości, tekstur i zasobów. Oba hosty JS osobno odczytują M3D1. Shell sort i rzutowanie obciążają CPU nawet gdy rasteryzację przejmie GPU.

## Toolchain

Workspace i CI przypinają 0.0.26 (#9278c48e, store #33f2e756). Najwyższy zaobserwowany tag upstream to v0.0.30. Migrację trzeba osobno zweryfikować. Przewodnik przypiętej wersji potwierdza Vec, slices, std.hot i efekty. Fetch zweryfikował 12 zależności locka, w tym verify, abi, color, motion i rodzinę ui. ui ma 13 źródeł C i 20 bibliotek w deklaracji FFI. Zablokowany pkg/gpu dostarcza Gpu, layout, cache, ring i lease. Gpu.Sim nie rasteruje. Sterownik sprzętowy jest obowiązkiem hosta. pkg/audio z v0.0.30 ma DSP i WAV w pamięci, nie występuje w locku i nie potwierdza wyjścia audio urządzenia.
