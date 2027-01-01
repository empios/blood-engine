# Specyfikacja binarnych formatów ABI (`blood-engine`)

Wszystkie kontrakty wymiany danych między rdzeniem w Blood (`engine`, `engine_ui`, `games/*`) a hostami (WebAssembly + Canvas 2D, Node.js smoke tests, narzędzia CLI, przyszłe backendy natywne) opierają się na **płaskich tablicach słów `u32` (little-endian)** w pamięci liniowej lub jawnych bajtach LE dla formatów plikowych.

- **Kolejność bajtów:** little-endian (`LE`). Liczby zmiennoprzecinkowe zapisywane są jako standardowe bity IEEE-754 `f32` (`std.f32.to_bits`).
- **Kolory:** pakowane jako `0xRRGGBBAA` (big-endian w obrębie słowa `u32`: `R = >>24`, `G = >>16`, `B = >>8`, `A = & 0xFF`).
- **Sumy kontrolne (`FNV-1a 64-bit`):** offset basis `14695981039346656037` (`0xCBF29CE484222325`), prime `1099511628211` (`0x00000100000001B3`). Wartości `u32` karmione są bajtami LE (`b0, b1, b2, b3`), `checksum_lo = cs & 0xFFFFFFFF`, `checksum_hi = cs >> 32`.
- **Bezpieczeństwo:** każda wartość `f32` przed kodowaniem jest przycinana (`clamp_finite`), więc poprawny snapshot nie zawiera `NaN` ani `Inf`.

---

## Przegląd formatów

| Format | Magic (`u32`) | ASCII | ABI / Wersja | Źródło | Przeznaczenie |
| --- | --- | --- | --- | --- | --- |
| `PHY1` | `0x50485931` | `"PHY1"` | `1` | [`games/physics-lab/src/game.blood`](../games/physics-lab/src/game.blood) | Snapshot fizyki 2D, pocisków, cząsteczek i audio menu |
| `RUN4` | `0x52554E34` | `"RUN4"` | `3` | [`games/sector-runner/src/game.blood`](../games/sector-runner/src/game.blood) | Snapshot platformówki/shootera top-down z raycastem latarki |
| `BSL4` | `0x42534C34` | `"BSL4"` | `2` | [`games/sektor-hs/src/render.blood`](../games/sektor-hs/src/render.blood) | Snapshot karcianki taktycznej 5-kolumnowej z podglądem obrażeń |
| `BUI1` | `0x42554931` | `"BUI1"` | `1` | [`ui/src/widgets.blood`](../ui/src/widgets.blood) | Strumień poleceń rysowania UI (`engine_ui`) |
| `BLVL` | `0x424C564C` | `"BLVL"` | `1` | [`engine/src/level_fmt.blood`](../engine/src/level_fmt.blood) | Przenośny plik poziomu `.blvl` (mapa + obiekty + FNV-1a) |
| `M3D1` | `0x4D334431` | `"M3D1"` | `1` | [`engine/src/render3d.blood`](../engine/src/render3d.blood) | Posortowane trójkąty 3D (software painter-sort) |
| `BLOD` | `0x424C4F44` | `"BLOD"` | `1` | [`games/horror-cards/src/render.blood`](../games/horror-cards/src/render.blood) | Legacy karcianka `horror-cards` (snapshot stanu + FX) |

---

## 1. `PHY1` — Physics Lab (ABI v1)

Magic: `0x50485931`, ABI: `1`.

### Nagłówek (24 słowa `u32`, indeksy `0..23`)

| Offset | Typ | Pole | Opis |
| --- | --- | --- | --- |
| `0` | `u32` | `magic` | `0x50485931` (`"PHY1"`) |
| `1` | `u32` | `abi_version` | `1` |
| `2` | `u32` | `tick_lo` | Dolne 32 bity licznika ticków |
| `3` | `u32` | `menu_mode` | `0=Closed`, `1=Pause`, `2=Settings` |
| `4` | `u32` | `baked_count` | Liczba prostokątów z greedy bake |
| `5` | `u32` | `score` | Wynik |
| `6` | `u32` | `hits` | Liczba trafień |
| `7` | `u32` | `on_ground` | `1` jeśli gracz stoi na ziemi |
| `8` | `u32` | `jumps_left` | Pozostałe skoki (`PlatformerFeel`) |
| `9..13` | `f32` | `cam.{x, y, zoom, shake_x, shake_y}` | Stan kamery `CameraRig` |
| `14..15` | `f32` | `player.{x, y}` | Pozycja gracza |
| `16..17` | `f32` | `parallax_far.{x, y}` | Przesunięcie warstwy dalekiej |
| `18..19` | `f32` | `parallax_near.{x, y}` | Przesunięcie warstwy bliskiej |
| `20` | `u32` | `hitstop_active` | `1` podczas hitstopu |
| `21..22` | `u32` | `checksum_lo`, `checksum_hi` | 64-bitowy checksum deterministyczny |
| `23` | `u32` | `facing_left` | `1` gdy `facing_x < 0` |

### Sekcje o zmiennej długości

1. **Ściany statyczne:** `rect_count: u32`, następnie `rect_count × 4` słów `f32`: `(x, y, w, h)`.
2. **Ciała dynamiczne / niebędące ścianami:** `dyn_count: u32`, następnie `dyn_count × 8` słów:
   - `[0] flags: u32` (`bit 0 = active`, `bit 1 = Circle(1)/Box(0)`, `bit 2 = on_ground`)
   - `[1..6] f32`: `(x, y, hw, hh, vx, vy)`
   - `[7] tag: u32` (`1=Wall`, `2=Player`, `3=Crate`, `4=Orb`, `5=Target`)
3. **Pociski swept (`bolts`):** `bolt_count: u32`, następnie `bolt_count × 4` słów `f32`: `(px, py, x, y)`.
4. **Cząsteczki (`ParticleSystem2D`):** `pt_count: u32` (max `96`), następnie `pt_count × 6` słów:
   - `(x: f32, y: f32, size: f32, color_rgba: u32, kind: u32, alpha: f32)`.
5. **Ogon audio menu (3 słowa):** `(music_on: u32, sfx_on: u32, volume_pct: u32 [0..100])`.

---

## 2. `RUN4` — Sector Runner (ABI v3)

Magic: `0x52554E34`, ABI: `3`. Siatka: `MAP_W × MAP_H = 360` kafelków (`24×15` lub wg pól w nagłówku).

### Nagłówek (30 słów `u32`, indeksy `0..29`)

| Offset | Typ | Pole | Opis |
| --- | --- | --- | --- |
| `0` | `u32` | `magic` | `0x52554E34` (`"RUN4"`) |
| `1` | `u32` | `abi_version` | `3` |
| `2` | `u32` | `phase` | Faza rozgrywki |
| `3` | `u32` | `tick_lo` | Dolne 32 bity licznika ticków |
| `4..5` | `u32` | `map_w`, `map_h` | Wymiary mapy |
| `6` | `f32` | `tile_size` | Rozmiar kafelka (px) |
| `7..9` | `f32` | `px`, `py`, `aim_rad` | Pozycja i kąt celowania gracza |
| `10..11` | `u32` | `hp`, `ammo` | HP i amunicja |
| `12..13` | `f32` | `reload_timer`, `hurt_flash` | Timery przeładowania i trafienia |
| `14..17` | `u32` | `score`, `kills`, `cores_collected`, `exit_open` | Postęp rundy |
| `18..22` | `f32` | `cam.{x, y, zoom, shake_x, shake_y}` | Kamera |
| `23` | `u32` | `tracer_active` | `1` gdy aktywny smugacz |
| `24..27` | `f32` | `tracer.{x0, y0, x1, y1}` | Odcinek strzału |
| `28..29` | `u32` | `checksum_lo`, `checksum_hi` | Checksum stanu |

### Sekcje następujące

1. **Kafelki:** `map_w × map_h` słów `u32`: `tile_id | (visible_bit << 4)`.
2. **Przeciwnicy:** `z_count: u32`, następnie `z_count × 6` słów:
   - `(flags: u32, x: f32, y: f32, hp: u32, max_hp: u32, hit_flash: f32)`
   - `flags`: `bit 0 = active`, `bit 1 = alerted`, `bits 2..3 = kind`, `bits 4..5 = FSM state` (`0=Idle, 1=Chase, 2=Attack, 3=Stun`).
3. **Znajdźki (`pickups`):** `p_count: u32`, następnie `p_count × 4` słów:
   - `(active | (kind << 1): u32, x: f32, y: f32, bob_scale: f32)`.
4. **Cząsteczki (`Particle.SoA`):** `pt_count: u32` (max `80`), następnie `pt_count × 5` słów:
   - `(x: f32, y: f32, size: f32, kind: u32, alpha: f32)`.
5. **Stożek latarki (2D raycast):** `vc: u32` (`<= 25`), następnie `vc × 2` słów `f32`: `(x, y)`.
6. **Ogon ABI v3 (4 słowa):**
   - `anim_packed: u32` (`clip_id | (anim_frame << 8)`)
   - `seed_lo: u32`, `seed_hi: u32`, `wave: u32`.

---

## 3. `BSL4` — Sektor Zero Tactical Card Game (ABI v2)

Magic: `0x42534C34`, ABI: `2`.

### Sekcje stałe (indeksy `0..143`)

| Offset | Typ | Zawartość |
| --- | --- | --- |
| `0..1` | `u32` | `magic = 0x42534C34`, `abi_version = 2` |
| `2..4` | `u32` | `phase`, `turn`, `step_count_lo` |
| `5..14` | `u32` | `player_hp`, `player_armor`, `ap`, `reserve_ap`, `overload`, `locked_ap`, `protocol_used`, `turn_noise_spent`, `noise`, `breach` |
| `15..19` | `u32` | `enemy_hp`, `enemy_armor`, `avatar_spawned`, `next_drop_col`, `next_drop_kind` |
| `20..24` | `u32` | `deck_len`, `hand_len`, `grave_len`, `total_cards_owned`, `player_board_cards` |
| `25..29` | `u32`/`i32` | Animacja: `kind`, `src_col`, `dst_col`, `amount (i32)`, `seq` |
| `30..33` | `u32` | `checksum_lo`, `checksum_hi`, `seed_lo`, `seed_hi` |
| `34..43` | `f32`/`u32` | FX: `time`, `shake_x`, `shake_y`, `candle_flicker`, `fog_offset`, `flash_kind (u32)`, `flash_alpha`, `banner_kind (u32)`, `banner_timer`, `enemy_bob` |
| `44..48` | `u32` | 5 kolumn kafelków: `bio | (fire << 4) | (drop_kind << 8) | (flags << 16)` |
| `49..63` | `u32`/`i32` | Podgląd ruchu (`15` słów): `valid`, `ap_cost`, `noise_delta`, `overload_delta`, `dmg[0..4]`, `chain_mask`, `kill_mask`, `silence_mask`, `push_from`, `push_to`, `boss_dmg` |
| `64..103` | `u32` | `player_lane` (`5 × 8` słów na jednostkę) |
| `104..143` | `u32` | `enemy_lane` (`5 × 8` słów na jednostkę) |

**Rekord jednostki (8 słów `u32`):**
`[0] uid`, `[1] kind`, `[2] atk`, `[3] hp`, `[4] max_hp`, `[5] armor`, `[6] infection`, `[7] flags | (intent_kind << 8) | (intent_val << 16) | ((intent_dir & 0xFF) << 24)`.

### Sekcje zmienne (od offsetu `144`)

1. `log_count: u32`, następnie `log_count × 3` słów: `(turn_code, col_val, noise_flags)`.
2. `hand_len × 2` słów: `(uid, kind)` (`hand_len` z offsetu `21`).
3. `particle_count: u32` (max `80`), następnie `particle_count × 5` słów (`Particle.SoA`: `x, y, size, kind, alpha`).

---

## 4. `BUI1` — `engine_ui` Draw Command Stream (ABI v1)

Magic: `0x42554931`, ABI: `1`.

### Nagłówek (4 słowa `u32`)

| Offset | Typ | Pole | Wartości |
| --- | --- | --- | --- |
| `0` | `u32` | `magic` | `0x42554931` (`"BUI1"`) |
| `1` | `u32` | `abi_version` | `1` |
| `2` | `u32` | `theme_id` | `0=Bsl4`, `1=Amber`, `2=Signal`, `3=Paper` |
| `3` | `u32` | `cmd_count` | Liczba poleceń rysowania |

### Rekord `UiDrawCmd` (10 słów `u32` na polecenie)

`[0] op: u32`, `[1..4] rect.{x, y, w, h}: f32`, `[5] color_rgba: u32`, `[6] accent_rgba: u32`, `[7] value: f32`, `[8] aux_a: u32`, `[9] aux_b: u32`.

### Kody operacji (`draw_op_code`)

| Kod | `DrawOp` | Kod | `DrawOp` | Kod | `DrawOp` |
| --- | --- | --- | --- | --- | --- |
| `1` | `PanelNineSlice` | `8` | `TextLabel` | `15` | `TextCaret` |
| `2` | `FillRect` | `9` | `IconGlyph` | `16` | `SplitHandle` |
| `3` | `BorderRect` | `10` | `ModalBackdrop` | `17` | `CheckboxBox` |
| `4` | `ProgressBar` | `11` | `SliderTrack` | `18` | `TreeRow` |
| `5` | `LedPip` | `12` | `PushClip` | `19` | `DropdownBox` |
| `6` | `SlotBezel` | `13` | `PopClip` | `20` | `DragField` |
| `7` | `BadgePill` | `14` | `TabPill` | — | — |

> Dla `ScrollList` i `TreeView` polecenia `PushClip (12)` i `PopClip (13)` są zawsze zbalansowane (weryfikowane przez `std.Tape`). Kody `16..20` tłumaczone są zarówno przez [`web/ui/blood-ui.js`](../web/ui/blood-ui.js) (`renderBuiStream`), jak i przez natywny adapter [`games/native-host/src/bui_adapter.blood`](../games/native-host/src/bui_adapter.blood) (`BUI1 → pkg/ui`).

---

## 5. `BLVL` — Portable Binary Level Format (v1)

Magic: `0x424C564C`, Wersja: `1`. Serializowany w pamięci jako słowa `u32`, a na dysku / w przeglądarce jako jawne bajty little-endian (`.blvl`, rozmiar wielokrotność 4 bajtów, minimum 32 bajty).

### Nagłówek (8 słów `u32` = 32 bajty)

| Offset (`u32`) | Bajty | Typ | Pole | Ograniczenia |
| --- | --- | --- | --- | --- |
| `0` | `0..3` | `u32` | `magic` | `0x424C564C` (`"BLVL"`) |
| `1` | `4..7` | `u32` | `version` | `1` |
| `2` | `8..11` | `u32` | `width` | `1..128` |
| `3` | `12..15` | `u32` | `height` | `1..128` |
| `4` | `16..19` | `f32` | `tile_size` | finite, `[1.0, 512.0]` |
| `5` | `20..23` | `u32` | `obj_count` | `0..512` |
| `6..7` | `24..31` | `u32` | `hash_lo`, `hash_hi` | FNV-1a 64-bit po polach `[0..5]` oraz `[8..end]` |

### Ciało

1. **Kafelki:** `width × height` słów `u32` (row-major `y * width + x`):
   - `tile_id = word & 0x00FFFFFF`
   - `flags = (word >> 24) & 0xFF` (`TF_SOLID`, `TF_HAZARD`, `TF_TRIGGER`, ...).
2. **Obiekty (`LevelObject`):** `obj_count × 6` słów `u32` (24 bajty/obiekt):
   - `[0] kind: u32` (`1=Player`, `2=Exit`, `3=Crate`, `4=Orb`, `5=EnemySpawn`, `6=Trigger`, `7=Target`)
   - `[1..4] x, y, w, h: f32` (finite)
   - `[5] param: u32`.

Dekoder `decode_level` / `decode_level_bytes` odrzuca plik przy złej długości, nieznanej wersji/magicu, wymiarach poza zakresem, `NaN`/`Inf` oraz niezgodności FNV-1a (testowane na losowych flipach bitów w `engine.prop_tests` i krzyżowo JS → WASM w [`web/smoke-3d.mjs`](../web/smoke-3d.mjs)).

---

## 6. `M3D1` — Software 3D Triangle Stream (ABI v1)

Magic: `0x4D334431`, ABI: `1`. Emitowany przez `engine.render3d.encode_3d_snapshot` (wstępnie posortowany algorytmem malarza far → near przez Shell sort).

### Nagłówek (12 słów `u32`, indeksy `0..11`)

| Offset | Typ | Pole | Opis |
| --- | --- | --- | --- |
| `0` | `u32` | `magic` | `0x4D334431` (`"M3D1"`) |
| `1` | `u32` | `abi_version` | `1` |
| `2` | `u32` | `mode` | `0=Terrain`, `1=Voxel`, `2=Extrusion`, `3=Primitives`, `4=Ruins`, `5=BLVL` |
| `3` | `u32` | `mesh_verts` | Liczba wierzchołków źródłowego `Mesh3D` |
| `4` | `u32` | `mesh_tris` | Liczba trójkątów po hidden-face culling |
| `5` | `u32` | `drawn_tris` | Liczba trójkątów w buforze (po near/offscreen/back-face culling) |
| `6` | `u32` | `naive_tris` | Liczba trójkątów bez cullingu (np. `solid * 12` dla wokseli) |
| `7..8` | `u32` | `seed_lo`, `seed_hi` | 64-bitowy seed generatora |
| `9..10` | `u32` | `crc_lo`, `crc_hi` | Suma kontrolna geometrii `Mesh3D` |
| `11` | `u32` | `flags` | `bit 0 = Fog3D enabled`, `bit 1 = raycast hit active` |

### Rekord trójkąta (7 słów `u32` × `drawn_tris`)

`(x0: f32, y0: f32, x1: f32, y1: f32, x2: f32, y2: f32, rgba: u32)`.

Eksport surowej siatki do `.obj` (`encode_raw_mesh` w `lab_3d`):
`[vert_count, tri_count, (x, y, z: f32) × vert_count, (i0, i1, i2: u32) × tri_count]`.

Bufor trafienia raycastu (`l3d_hit_ptr`, 10 słów `u32`):
`[hit_flag, dist: f32, tri_idx, px: f32, py: f32, pz: f32, nx: f32, ny: f32, nz: f32, carve_count]`.

---

## 7. `BSCN` — Portable Scene Graph Format (v1)

Magic: `0x4253434E` (`"BSCN"`), Wersja: `1`, źródło: [`engine/src/scene_fmt.blood`](../engine/src/scene_fmt.blood). Serializowany jako jawne bajty little-endian (`.bscn`, rozmiar `32 + node_count * 48` bajtów).

### Nagłówek (8 słów `u32` = 32 bajty)

| Offset (`u32`) | Typ | Pole | Ograniczenia |
| --- | --- | --- | --- |
| `0` | `u32` | `magic` | `0x4253434E` (`"BSCN"`) |
| `1` | `u32` | `version` | `1` |
| `2` | `u32` | `node_count` | `0..128` |
| `3..4` | `u32` | `seed_lo`, `seed_hi` | 64-bitowy seed generatora |
| `5` | `u32` | `flags` | `bit 0 = Fog3D enabled` |
| `6..7` | `u32` | `hash_lo`, `hash_hi` | FNV-1a 64-bit po `[0..5]` i `[8..end]` |

### Rekord węzła (`SceneNodeRec`, 12 słów `u32` = 48 bajtów/węzeł)

`[0] id`, `[1] parent_id (i32, -1=root)`, `[2] kind` (`0=Root, 1=Group, 2=Box, 3=Pine, 4=Arch, 5=Sphere, 6=Cylinder`), `[3..5] x, y, z (f32)`, `[6..8] sx, sy, sz (f32)`, `[9] color_rgba`, `[10] flags` (`bit 0 = NF_VISIBLE`, `bit 1 = NF_BOB_ANIM`), `[11] param`.

---

## Dodatek: `BLOD` — Legacy Horror Cards (ABI v1)

Magic: `0x424C4F44`, ABI: `1`. Zachowany dla wstecznej kompatybilności z [`web/index.html`](../web/index.html).

- `0..43` (`44` słów): nagłówek stanu (`magic`, `abi`, `phase`, `encounter`, `turn`, `step_lo`, statystyki gracza/wroga, statusy, intencja, liczniki kart, `checksum_lo/hi`, `seed_lo/hi`).
- `44..55` (`12` słów): FX (`time`, `shake_x`, `shake_y`, `candle_flicker`, `fog_offset`, `flash_kind`, `flash_alpha`, `banner_kind`, `banner_timer`, `enemy_bob`, `card_play_anim`, `card_play_kind`).
- Następnie: `hand_len × 2` słów `(uid, kind)`, `reward_options_len` słów `kind`, `particle_count` (`<= 96`) + `particle_count × 5` słów (`Particle.SoA`).

## G3D1 v1 — geometria GPU

Lab 3D eksportuje l3d_gpu_mesh(handle, ptr, capacity) w słowach u32 LE. Bufor za krótki pozostaje nietknięty, funkcja zwraca wymagany rozmiar. Zero oznacza błąd. Nagłówek zawiera 0x47334431, 1, liczbę trójkątów N. Dokładna długość wynosi 3 + 12N. Każdy trójkąt CCW zawiera trzy rekordy xyz f32 oraz kolor 0xRRGGBBAA u32 po oświetleniu. Nie ma indeksów ani UV w tym formacie. engine.gpu.encode_mesh sprawdza indeksy i skończoność przed emisją.

l3d_gpu_camera(handle, ptr, 16) zapisuje macierz view-projection w kolejności kolumnowej i zwraca 1. Zero oznacza pominięcie rysowania (błędne dane wejściowe lub poza frustum). engine.gpu.visible odrzuca AABB, gdy wszystkie osiem rogów leży poza wspólną płaszczyzną. Nie dzieli przez w. Strumienie M3D1 i BUI1 nadal mają wersję 1.

### Odroczona projekcja Lab 3D

l3d_gpu_step(handle, dt_ms) obraca kamerę, l3d_gpu_set_camera(handle, yaw_mrad, pitch_mrad, dist_cm) ustawia parametry jak l3d_set_camera. Zwracają 1 po aktualizacji lub 0 dla nieprawidłowego uchwytu. Obie operacje unieważniają M3D1, pozostawiając siatkę G3D1. Pierwszy odczyt długości, treści lub sumy kontrolnej odtwarza projekcję. Dotychczasowe eksporty CPU zachowują semantykę. W Blood update_camera i advance_camera wymagają render_frame przed bezpośrednim odczytem proj_tris.

## Studio • suma dokumentu

ed_scene_checksum(handle) zwraca u64 SceneDoc.checksum() albo 0 dla nieprawidłowego uchwytu. Host używa BigInt.asUintN(64, …). ed_checksum i słowa 12–13 ed_meta_ptr pozostają sumą stanu edytora z historią, zaznaczeniem i trybem Play. Po Undo dokument może być identyczny mimo różnicy w historii Redo.
