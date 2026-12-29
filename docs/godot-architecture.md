# Architektura `blood-engine` (w stylu Godota)

## Ważne wyjaśnienie: czy Blood to język webowy?

**Nie.** **[Blood](https://github.com/anomalyco/blood)** (`anomalyco/blood`) to **język systemowy ogólnego przeznaczenia** (kompilowany przez LLVM do natywnego kodu maszynowego — podobnie jak Rust, Zig czy C++).

- **Natywnie** kompiluje binarki na Linux, macOS i Windows oraz posiada własny stos UI/GPU (`pkg/ui`, `pkg/ui/app`, `pkg/gpu`, `pkg/shader`, `pkg/audio`).
- **Dodatkowo** potrafi kompilować kod do samodzielnego **WebAssembly** (`wasm32-unknown-unknown`), co wykorzystaliśmy tutaj wyłącznie jako **jeden z backendów** do wygodnego podglądu dema w przeglądarce bez instalowania lokalnych bibliotek graficznych.

## Moduły silnika `engine/` inspirowane Godotem

Rdzeń `engine/` (`caps: []`) oddziela symulację i scenę od konkretnego backendu renderowania/audio:

| Koncept Godota | Moduł w `blood-engine` | Rola |
|---|---|---|
| `SceneTree` / `Node2D` / `Sprite2D` / `Camera2D` | [`engine/src/scene.blood`](../engine/src/scene.blood) | Płaska hierarchia węzłów z generational `Handle`, propagacją `Transform2D` (pozycja + rotacja + skala), stabilnym `z_index` sort, `reparent` bez cykli, pełnym usuwaniem poddrzew oraz `Camera2D` (`world_to_screen`, `screen_to_world`, `zoom`, `shake`, `clamp_to_world`). |
| `Rect2` / `Circle` / `RayCast2D` / `CollisionShape2D` | [`engine/src/physics.blood`](../engine/src/physics.blood), [`engine/src/collision.blood`](../engine/src/collision.blood) | Prymitywy AABB/okrąg, slab raycast, `ColliderPool`, wąskofazowe manifoldy `Contact` (MTV), `sweep_rect_rect` przeciwko tunelowaniu oraz broadphase `SpatialHash2D` O(n). |
| `RigidBody2D` / `CharacterBody2D` | [`engine/src/rigidbody.blood`](../engine/src/rigidbody.blood) | Deterministyczny `PhysicsWorld2D` (substeps, Euler pół-jawny, impulsy, restytucja, tarcie Coulomba, korekcja Baumgarte, flagi `on_ground`/`on_wall`/`on_ceiling`, `CollisionEvent`, `Body2D <= 64 B`). |
| `Control` / `PopupMenu` / `AcceptDialog` | [`ui/src/menu.blood`](../ui/src/menu.blood), [`ui/src/widgets.blood`](../ui/src/widgets.blood) | Deklaratywny `MenuBuilder`, gotowe presety (`title_menu`, `pause_menu`, `confirm_dialog`, `settings_menu` z `AudioSettings` i interaktywnym `Slider`), `UiTree` (op kody `BUI1` `1..15`) oraz routing klawiatura+mysz `MenuAction.ValueChanged`. |
| `ScrollContainer` / `TabBar` / `Tooltip` / `LineEdit` | [`ui/src/controls.blood`](../ui/src/controls.blood) | `ScrollList` (zbalansowane `PushClip`/`PopClip`, wheel scroll), `TabBar` (layout `hbox`, zero overlap), `place_tooltip` (flip/clamp wewnątrz viewportu) oraz UTF-8 `TextInput` z walidacją punktów kodowych. |
| `Tween` / `AnimationPlayer` | [`engine/src/tween.blood`](../engine/src/tween.blood) | Deterministyczny `TweenPool` (opóźnienia, `Once`/`Repeat`/`PingPong`) z 6 krzywymi easing bez `libm` (`Linear`, `InQuad`, `OutQuad`, `InOutCubic`, `OutBack`, `OutBounce`). |
| `TileMapLayer` / `AStarGrid2D` | [`engine/src/tilemap.blood`](../engine/src/tilemap.blood) | Siatka `TileMap2D` z flagami `TF_SOLID`/`TF_OPAQUE`/`TF_HAZARD`/`TF_TRIGGER`, kolizją ślizgową `move_and_slide`, Bresenham `has_line_of_sight` oraz BFS `next_step_toward`. |
| Procedural Bunker / Dungeon Generator | [`engine/src/procgen.blood`](../engine/src/procgen.blood) | Deterministyczny generator pokoi i 2-polowych korytarzy L (`generate_bunker`) z pętlą taktyczną, bezpiecznymi kratkami kwasu i `rebuild_wall_colliders` (testowany `std.Tape` na pełną łączność). |
| `AtlasTexture` / `AnimatedSprite2D` | [`engine/src/anim.blood`](../engine/src/anim.blood) | Płaski `SpriteAtlas` + `AnimClip` + deterministyczny `AnimPlayer` (`play`, `force_play`, `step`, pętla i one-shot, ochrona przed `NaN`/`Inf`). |
| Deterministic Replay Tape | [`engine/src/replay.blood`](../engine/src/replay.blood) | Generyczny `ReplayTape` (`seed` + `(kind, a, b)` + bieżący digest FNV-1a) współdzielony między grami. |
| `PointLight2D` / Visibility Polygon | [`engine/src/lighting.blood`](../engine/src/lighting.blood) | 25-promieniowy stożek widoczności raycastowany przeciwko `ColliderPool` (twarde cienie za ścianami bez `libm`). |
| `AudioStreamPlayer2D` / Crowd Steering | [`engine/src/spatial.blood`](../engine/src/spatial.blood) | Tłumienie i panorama stereo `(gain, pan)` oraz separacja roju `separation_push`. |
| Binary Checkpoint / Save System | [`engine/src/save.blood`](../engine/src/save.blood) | `SaveBuf` / `SaveReader` z nagłówkiem `"BSAV"`, wersją schematu i sumą integralności FNV-1a (odrzuca uszkodzone bajty). |
| `ResourceLoader` / `ResourceUID` | [`engine/src/assets.blood`](../engine/src/assets.blood) | Niezależny od platformy `AssetRegistry` (`Texture`, `Audio`, `Scene`, `Shader`, `Font`). Wersja webowa ładuje manifest `web/assets/manifest.json`; przyszły backend natywny mapuje te same ID na tekstury GPU. |
| `InputMap` / `Input.is_action_just_pressed` | [`engine/src/input.blood`](../engine/src/input.blood) | Mapowanie klawiszy i wskaźnika na nazwane akcje (`ACTION_CONFIRM`, `ACTION_END_TURN`, `ACTION_CARD_1..8`, `ACTION_HERO_PROTOCOL`, `ACTION_OVERDRIVE`, `ACTION_MOVE_UNIT`, `ACTION_COL_0..4`) z detekcją zbocza. |
| `_ready` / `_physics_process` / `_process` / `_draw` | [`engine/src/backend.blood`](../engine/src/backend.blood) | Trait `GameApp<Action>` oraz granica efektu `RenderBackend` (`RenderBackend.Headless` dla testów i serwerów dedykowanych). |
| `Engine.physics_ticks_per_second` | [`engine/src/clock.blood`](../engine/src/clock.blood) | Akumulator fixed-timestep 60 Hz z ochroną przed spiralą śmierci i `NaN`/`Inf`. |
| `CPUParticles2D` / `AudioStreamPlayer` / Signals | [`engine/src/events.blood`](../engine/src/events.blood), [`engine/src/fx.blood`](../engine/src/fx.blood), [`engine/src/particles.blood`](../engine/src/particles.blood) | Bufor zdarzeń `AudioEvent` / `FxEvent`, `Particle.SoA`, światowy `ParticleSystem2D` (`@derive(Copy, std.SoA)`, RGBA/size lerp, 6 presetów: explosion/sparks/smoke/blood/fire/rain). |
| `Camera2D` Rig / `Parallax2D` / Hitstop | [`engine/src/camera_rig.blood`](../engine/src/camera_rig.blood) | Deadzone, lookahead, kwadratowy shake (`trauma^2`), freeze-frame hitstop, zoom lerp i nieskończone przewijanie warstw tła `ParallaxLayer`. |
| `TileMap` → `StaticBody2D` Baker / Jump Feel | [`engine/src/world_bake.blood`](../engine/src/world_bake.blood) | Zachłanne łączenie poziomych ciągów `TF_SOLID` do szerokich `Static` boxów w `PhysicsWorld2D` + `PlatformerFeel` (coyote time, jump buffer, double jump). |
| `Timer` (OneShot / Repeating) | [`engine/src/timer.blood`](../engine/src/timer.blood) | Generational `TimerPool` (`start`, `pause`, `resume`, `reset`, `cancel`, `step`, `just_finished`, `progress`, `fire_count`) z ochroną przed `NaN`/`Inf` i brakiem dryfu powtórzeń. |
| `AnimationTree` / StateMachine | [`engine/src/fsm.blood`](../engine/src/fsm.blood) | Płaska maszyna stanów `StateMachine` z tabelą przejść `(from, event -> to)`, blokadą `min_time` przed zbyt wczesną zmianą stanu i jawnym `force_state`. |
| `NavigationAgent2D` / Weighted Flow Field | [`engine/src/path.blood`](../engine/src/path.blood) | `FlowField` z kolejką binarną min-heap (Dijkstra) na `TileMap2D`: unika `TF_HAZARD` przez `hazard_cost` i blokuje ściskanie narożników na przekątnych. |
| `Area2D` (enter/exit signals) | [`engine/src/triggers.blood`](../engine/src/triggers.blood) | `TriggerPool` z maską bitową `u64` (do 64 aktorów `0..63` bez alokacji per klatka) i ściśle naprzemiennymi zdarzeniami krawędziowymi `Entered`/`Exited`. |
| `Entity` / Sparse-Set ECS | [`engine/src/ecs.blood`](../engine/src/ecs.blood) | Generational `EntityPool` + generyczny O(1) `SparseSet<T>` (`swap_remove`, gęsta iteracja, maski tagów 64-bit) i komponenty `TransformComp`, `VelocityComp`, `HealthComp`, `FactionComp`. |
| `AudioServer` / Bus Mixer | [`engine/src/mixer.blood`](../engine/src/mixer.blood) | 5 szyn audio (`Master`/`Music`/`SFX`/`UI`/`Ambient`), mute, ducking envelope, per-cue cooldown i limit polifonii na tick. |
| Inventory / Equipment / LootTable | [`engine/src/inventory.blood`](../engine/src/inventory.blood) | Stackowalny `Inventory` z atomowym `remove`, ścisłą konserwacją liczby przedmiotów oraz deterministycznym `LootTable`. |
| Dialogue / Quest Graph | [`engine/src/dialogue.blood`](../engine/src/dialogue.blood) | Płaski `DialogueRunner` z 64 flagami fabularnymi (`u64`), warunkowymi wyborami i zdarzeniami questów bez alokacji stringów. |
| `AStarGrid2D` (point-to-point A*) | [`engine/src/astar.blood`](../engine/src/astar.blood) | Ważony A* z kolejką min-heap, unikaniem `TF_HAZARD` i blokadą ściskania narożników na przekątnych. |
| Steering / Boids AI | [`engine/src/steering.blood`](../engine/src/steering.blood) | `seek`, `flee`, `arrive`, `pursuit`, `evade`, `wander`, `cohesion`, `alignment`, `truncate` bez `libm`. |
| `Joint2D` / One-Way & Moving Platforms | [`engine/src/joints.blood`](../engine/src/joints.blood) | `DistanceJoint`, `SpringJoint` (Hooke + tłumienie), `should_collide_one_way` i `MovingPlatform` (ping-pong carry). |
| `PackedScene` / Level Format (`"BLVL"`) | [`engine/src/level_fmt.blood`](../engine/src/level_fmt.blood), [`web/editor.html`](../web/editor.html) | Binarny format `"BLVL"` v1 (mapa `TileMap2D`, `LevelObject`, LE bytes, FNV-1a) z przeglądarkowym edytorem eksportującym `.blvl` i kod Blood. |
| `TranslationServer` / `i18n` | [`engine/src/i18n.blood`](../engine/src/i18n.blood) | Indeksowana tabela PL/EN (`LocaleTable.tr`, fallback EN, zero-alloc `tr_index`). |
| `Performance` / Frame Profiler | [`engine/src/debug.blood`](../engine/src/debug.blood) | `ProfilerRing` (`min`/`avg`/`max`/`p95`, `fps_est`, `budget_overruns`, piki encji/par kolizji/cząsteczek). |
| `Vector3` / `Basis` / `Camera3D` / `AABB` | [`engine/src/math3d.blood`](../engine/src/math3d.blood) | `Vec3`, `Vec4`, `Mat4` (`perspective`, `look_at`, `orbit_eye`), `Aabb3`, `Camera3D` bez `libm`. |
| `ArrayMesh` / `SurfaceTool` | [`engine/src/mesh3d.blood`](../engine/src/mesh3d.blood) | Płaski `Mesh3D` (`positions`, `normals`, `indices`, `tri_colors`, `bounds`, walidacja i FNV-1a). |
| Procedural 3D / Voxel CSG / Flora | [`engine/src/procgen3d.blood`](../engine/src/procgen3d.blood) | Value noise + FBM terrain, `VoxelGrid3D` (*hidden-face culling* + CSG `fill_box`/`carve_box`/`carve_sphere`), ekstruzja `TileMap2D` / `BLVL` → 3D, `Box`/`Cylinder`/`UV-Sphere`/`Torus`/`Cone`, sosny i łuki ruin. |
| `PhysicsServer3D` / `RayCast3D` | [`engine/src/physics3d.blood`](../engine/src/physics3d.blood) | `Sphere3D`, `Ray3D`, `RayHit3D`, slab `ray_aabb3`, `ray_sphere`, Möller–Trumbore `ray_tri`, `raycast_mesh` i `Collider3DPool` (`layer`/`mask`). |
| Software 3D Pipeline (`"M3D1"`) | [`engine/src/render3d.blood`](../engine/src/render3d.blood), [`web/lab3d.html`](../web/lab3d.html) | Back-face culling, cieniowanie Lamberta, sortowanie Shell *painter's*, enkoder `M3D1` ABI v1, live `Importuj .blvl` i eksport Wavefront `.obj`. |
| `RandomNumberGenerator` | [`engine/src/rng.blood`](../engine/src/rng.blood) | Deterministyczny SplitMix64, Fisher-Yates, efekt `RngSource` i hasher FNV-1a pod replaye. |

## Dwa backendy — jedna gra

```text
     [ games/lab-3d/, physics-lab/, sector-runner/, sektor-hs/, horror-cards/ ]
                                        │
                                   [ engine/ ]
                 SceneTree · PhysicsWorld2D · Physics3D · BLVL · M3D1
                      Particle.SoA · FixedTimestep · RNG · FX
                                        │
                  ┌─────────────────────┴─────────────────────┐
                  ▼                                           ▼
      [ WASM + Canvas 2D / Web Audio ]            [ Natywny host pkg/ui ]
         (działa już dziś w web/)               games/native-host/ (View.tris)
                                                1002K ELF (libc.so.6 headless)
```

Dzięki takiemu podziałowi zmiana backendu (z przeglądarkowego WASM na natywne okno desktopowe `pkg/ui` / `pkg/ui/app`) nie wymaga przepisywania logiki gry, reguł, testów `std.Tape` ani dowodów `pkg/verify`. Specyfikacja wszystkich formatów binarnych znajduje się w [`docs/abi-spec.md`](abi-spec.md), a opis budowania hosta natywnego w [`docs/native-host.md`](native-host.md).
