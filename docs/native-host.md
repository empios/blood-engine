# Natywny host desktopowy (`games/native-host/`)

Pakiet `native_host` uruchamia czystą logikę 3D silnika (`lab_3d` + `engine.render3d` `"M3D1"`) bezpośrednio na oficjalnym natywnym stosie GUI Blooda (**`pkg/ui` + `pkg/ui/app`**) — **bez przeglądarki i bez WebAssembly**.

## Jak to działa

- `games/native-host/src/main.blood` pobiera posortowane trójkąty `engine.render3d.ProjTri` z `lab_3d.game.Lab3dState` i zamienia je na natywne instancje GPU `ui.engine.TriInst` przekazywane do `View.tris` wewnątrz `ui.app.run`.
- `games/native-host/src/bui_adapter.blood` dekoduje nasz własny strumień **`"BUI1"` (op kody `1..20`)** — lewy panel dokowany (`SplitPane`, `TreeView`, `Checkbox`, `DragNumber`) jest generowany w 100% przez `engine_ui` i renderowany razem ze sceną 3D przez ten sam natywny backend `pkg/ui`.
- Górny pasek zapewnia przełączanie wszystkich 5 wbudowanych scen (`1 Teren`, `2 Woksele`, `3 Ekstruzja`, `4 Prymitywy`, `5 Ruiny`).
- **Ścisła izolacja uprawnień:** `engine/`, `ui/` (`engine_ui`) oraz wszystkie 5 celów WASM nadal pozostają w pełni czyste (`caps: []`, zero `ffi`). Uprawnienia `allow_ffi: true` i `allow_callbacks: ["blood_ui_live_relayout_cb"]` ma wyłącznie pakiet `native_host`.

## Budowanie i uruchamianie

```sh
export PATH="$HOME/.blood/bin:$PATH"
blood pkg fetch
blood test
blood build native_host.main --opt 2 -o games/native-host/native_host
./games/native-host/native_host
```

## Zweryfikowany wynik (Ubuntu 24.04 headless, Blood `0.0.26`)

- **Rozmiar binarki:** `1017K` (stripped ELF 64-bit LSB PIE, x86-64).
- **Zależności dynamiczne (`ldd`):** wyłącznie `libc.so.6` (oraz `linux-vdso.so.1`, `ld-linux-x86-64.so.2`).
- **Zachowanie bez nagłówków GUI:** `pkg/ui` automatycznie wykrywa brak nagłówków Wayland/XCB/xkbcommon na etapie kompilacji i linkuje czysto (bez wymuszania `-dev` w środowiskach headless/CI). Przy uruchomieniu wypisuje komunikat i zwraca kod wyjścia `2`:
  ```text
  ui linux: built without Wayland/XCB/xkbcommon headers; native window host unavailable
  ```

## Aktywacja natywnego okna na desktopie Linux

Aby uruchomić pełne okno GPU na lokalnym systemie Linux, zainstaluj nagłówki deweloperskie okna/wejścia przed przebudową `native_host`:

```sh
sudo apt-get install -y libwayland-dev libxcb1-dev libxkbcommon-dev libvulkan-dev
blood build native_host.main --opt 2 -o games/native-host/native_host
./games/native-host/native_host
```
