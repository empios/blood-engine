# Roadmapa `blood-engine` przed `1.0`

Ten dokument uczciwie oddziela to, co **już działa w czystym Blood (`caps: []`)**, od brakujących elementów wymaganych przed uznaniem silnika za gotowy do `1.0`.

## Gotowe (`v0.1` – `v0.13`)
- **Rdzeń (`engine/`, 38 modułów):** `SceneTree` + `Camera2D`, `CameraRig` (deadzone/lookahead/trauma²/hitstop/parallax), `physics` (`Rect2`/`Circle`/slab raycast/`ColliderPool`), `collision` (MTV/`sweep_rect_rect`/`SpatialHash2D`), `rigidbody` (`PhysicsWorld2D` z impulsami, tarciem Coulomba, flagami `on_ground`/`on_wall` i **`raycast`**), `joints` (`DistanceJoint`, `SpringJoint`, `OneWayPlatform`, `MovingPlatform`), `world_bake` (zachłanny baker + `PlatformerFeel`), `tilemap`, `path` (`FlowField` Dijkstra), `astar` (ważony point-to-point A*), `steering` (`seek`/`flee`/`arrive`/`pursuit`/`evade`/`wander`/boids), `procgen`, `triggers` (`Area2D` u64), `fsm`, `timer`, `particles` (`ParticleSystem2D` SoA, 6 presetów), `events` (`Particle.SoA`), `anim`, `tween`, `lighting` (25-ray), `spatial`, `save` (FNV-1a), **`level_fmt`** (`"BLVL"` v1, LE bytes + FNV-1a), `replay` (`ReplayTape`), `ecs` (`EntityPool` + generyczny `SparseSet<T>`), `mixer` (5 szyn audio, ducking, limiter głosów i cooldowny), `inventory` (stacki, atomic remove, `LootTable`), `dialogue` (graf narracyjny z 64 flagami fabularnymi), **`i18n`** (indeksowana tabela PL/EN + `tr_index` zero-alloc), **`debug`** (`ProfilerRing` min/avg/max/p95/budget overruns), `assets`, `input`, `backend`, `clock`, `handles`, `fx`, `rng`, `snapshot`.
- **UI (`ui/`, 5 modułów):** `theme` (4 motywy WCAG AA), `layout` (kotwice, `hbox`/`vbox`/`grid`), `widgets` (`UiTree`, interaktywny **`Slider`**, enkoder `BUI1` op kody `1..15`), `menu` (`MenuBuilder`, 5 presetów, `ValueChanged`, routing klawiatury/myszy), `controls` (`ScrollList` z `PushClip`/`PopClip`, `TabBar`, `Tooltip` z unikaniem krawędzi, UTF-8 `TextInput`).
- **4 grywalne dema WASM + edytor:** `physics-lab` (z żywym suwakiem głośności `BUI1`), `sector-runner`, `sektor-hs`, `horror-cards` oraz `web/editor.html` (`"BLVL"` v1 + kod Blood).

## Co nadal brakuje przed `1.0`
### `v0.11` — Zaawansowana fizyka i nawigacja AI *(zrobione)*
- [x] **Point-to-point A*** (`engine/src/astar.blood`) z wagami terenu (dla pojedynczych bossów i patroli NPC).
- [x] **Steering / Boids** (`engine/src/steering.blood`: `seek`, `flee`, `arrive`, `wander`, `pursuit`, `evade`, `cohesion`, `alignment`).
- [x] **Rozszerzenia fizyki:** platformy jednokierunkowe (*one-way*), platformy ruchome z przenoszeniem prędkości, `raycast` bezpośrednio po `PhysicsWorld2D` oraz wiązania `DistanceJoint` / `SpringJoint`.

### `v0.12` — Kompletna biblioteka widgetów `engine_ui` *(zrobione)*
- [x] Interaktywny **`Slider`** (drag + klawisze lewo/prawo pod głośność w `USTAWIENIA // AUDIO` w `physics-lab`).
- [x] **`ScrollList`** z przycinaniem viewportu (`PushClip`/`PopClip`) i przewijaniem kółkiem.
- [x] **`Tabs`** (`TabBar`) i **`Tooltip`** z automatycznym unikaniem krawędzi ekranu.
- [x] **`TextInput`** (bufor UTF-8 z walidacją punktów kodowych i operacjami kursora/backspace/delete).

### `v0.13` — Narzędzia, serializacja poziomów i lokalizacja *(zrobione)*
- [x] **Format poziomów `"BLVL"`** (`engine/src/level_fmt.blood`) — binarny zapis/odczyt map `TileMap2D` i obiektów (`LevelObject`) z weryfikacją FNV-1a.
- [x] **Przeglądarkowy edytor poziomów** (`web/editor.html` + `web/editor.js`) eksportujący/importujący `.blvl` oraz generujący kod Blood z podglądem *greedy bake*.
- [x] **Lokalizacja `i18n`** (`engine/src/i18n.blood`) — indeksowane tabele tekstów (PL/EN) z fallbackiem EN i `tr_index` zero-alloc.
- [x] **Telemetry / Profiler** (`engine/src/debug.blood`) — `ProfilerRing` czasów klatki (`min`/`avg`/`max`/`p95`, `budget_overruns`) i szczytowych liczników encji/par kolizji/cząsteczek.

### `v0.14` — Backend natywny i `1.0`
- [ ] **Natywny host desktopowy** oparty o oficjalny stos Blood (`pkg/ui` / `pkg/gpu` / `pkg/audio`) dla co najmniej jednej gry (`physics-lab` lub `sector-runner`) bez przeglądarki.
- [ ] **Publikacja dema na GitHub Pages** bezpośrednio z CI + stabilizacja ABI snapshotów (`PHY1`, `RUN4`, `BSL4`, `BUI1`, `BLVL`).
