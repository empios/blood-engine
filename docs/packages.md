# Mapa pakietów vampire-blood-engine (punkt odniesienia v0.19)

```text
vampire-blood-engine/
  workspace.blood          # przypięty toolchain: "0.0.26", 9 pakietów
  engine/                  # pure, deterministyczny rdzeń 2D/3D w stylu Godota (caps: [], 45 modułów)
    src/commands.blood     # UndoStack (Command Pattern, max_depth, ucinanie ogona redo)
    src/scene_fmt.blood    # binarny format scen "BSCN" v1 (SceneNodeRec, LE bytes, FNV-1a)
    src/scene.blood        # SceneTree (z-sort, rotacja, reparent, subtree despawn) + Camera2D
    src/camera_rig.blood   # CameraRig (deadzone, lookahead, trauma^2, hitstop) + ParallaxLayer
    src/physics.blood      # Rect2, Circle, slab raycast_rect, ColliderPool (layer/mask)
    src/collision.blood    # MTV Contact (AABB/Circle/Circle-Rect), sweep_rect_rect, SpatialHash2D O(n)
    src/rigidbody.blood    # PhysicsWorld2D (Static/Dynamic/Kinematic, impulsy, tarcie, on_ground, raycast)
    src/joints.blood       # DistanceJoint, SpringJoint, OneWayPlatform, MovingPlatform
    src/world_bake.blood   # zachłanny baker TileMap2D -> PhysicsWorld2D + PlatformerFeel (coyote/double)
    src/tilemap.blood      # TileMap2D (move_and_slide, Bresenham LOS, BFS pathfinding)
    src/path.blood         # FlowField (Dijkstra min-heap, hazard_cost, zakaz corner-clip)
    src/astar.blood        # ważony point-to-point A* (min-heap, hazard avoidance)
    src/steering.blood     # seek, flee, arrive, pursuit, evade, wander, cohesion, alignment
    src/triggers.blood     # TriggerPool (Area2D na masce u64, Entered/Exited)
    src/fsm.blood          # StateMachine (tabela przejść, blokady min_time)
    src/timer.blood        # TimerPool (OneShot/Repeating, pause/resume/reset, bez dryfu)
    src/ecs.blood          # EntityPool + generyczny SparseSet<T> (swap_remove, tag masks)
    src/mixer.blood        # 5-bus AudioMixer (mute, ducking, cooldown, limit polifonii)
    src/inventory.blood    # stackowalny Inventory (atomic remove) + LootTable
    src/dialogue.blood     # graf dialogowy DialogueRunner (64 flagi fabularne u64)
    src/particles.blood    # ParticleSystem2D (@derive(Copy, std.SoA), RGBA lerp, 6 presetów)
    src/procgen.blood      # proceduralny generator bunkra (BFS-connected, pętle, rebuild_wall_colliders)
    src/anim.blood         # SpriteAtlas, AnimClip, deterministyczny AnimPlayer
    src/lighting.blood     # 2D raycastowany stożek widoczności / cienie latarki
    src/spatial.blood      # audio stereo 2D (gain/pan) + separacja roju
    src/save.blood         # binarny SaveBuf ("BSAV") z weryfikacją FNV-1a
    src/level_fmt.blood    # binarny format poziomów "BLVL" v1 (TileMap2D + LevelObject + FNV-1a)
    src/i18n.blood         # indeksowana tabela lokalizacji PL/EN (LocaleTable + tr_index)
    src/debug.blood        # ProfilerRing (min/avg/max/p95, budget_overruns, piki telemetrii)
    src/math3d.blood       # Vec3, Vec4, Mat4 (perspective/look_at/orbit_eye), Aabb3, Camera3D
    src/mesh3d.blood       # płaski Mesh3D (flat/smooth normals, bounds, walidacja, FNV-1a)
    src/procgen3d.blood    # FBM terrain, VoxelGrid3D (CSG fill/carve), sosny/łuki/ruiny, ekstruzja 2D->3D
    src/physics3d.blood    # Sphere3D, Ray3D, slab ray_aabb3, ray_sphere, Möller-Trumbore ray_tri, Collider3DPool
    src/render3d.blood     # software 3D pipeline (back-face cull, Lambert, Shell sort, M3D1 ABI v1)
    src/tween.blood        # TweenPool (6 krzywych easing bez libm, delay, Repeat/PingPong)
    src/replay.blood       # generyczny ReplayTape (FNV-1a digest)
    src/assets.blood       # AssetRegistry (Texture/Audio/Scene/Shader/Font)
    src/input.blood        # InputMap z akcjami i detekcją zbocza
    src/backend.blood      # GameApp<Action> + RenderBackend (.Headless)
    src/rng.blood          # SplitMix64, Fisher-Yates, RngSource, FNV-1a Hasher
    src/clock.blood        # fixed-timestep Accumulator (60 Hz)
    src/handles.blood      # generational handles (SlotPool)
    src/events.blood       # AudioEvent, FxEvent, DrawCmd, @derive(Copy, std.SoA) Particle
    src/fx.blood           # drgania, światło, mgła, trygonometria fast_sin/fast_cos
    src/snapshot.blood     # płaski bufor u32 pod pamięć liniową WASM
    src/engine_tests.blood & engine_prop_tests.blood # testy jednostkowe i std.Tape
  ui/                      # dedykowana pure biblioteka UI (engine_ui, caps: [], 7 modułów)
    src/theme.blood        # 4 diegetyczne motywy (Bsl4, Amber, Signal, Paper) + kontrast WCAG AA
    src/layout.blood       # AnchorPreset, hbox/vbox/grid, split_*, clamp_rect_inside
    src/widgets.blood      # płaski UiTree, interaktywny Slider, hit_test, fokus, BUI1 (1..20)
    src/menu.blood         # deklaratywny MenuBuilder, 5 presetów menu, SliderRow / ValueChanged
    src/controls.blood     # ScrollList (PushClip/PopClip), TabBar, place_tooltip, UTF-8 TextInput
    src/font.blood         # metryki UTF-8 i glify bitmapowe 5x7 bez DOM / libm
    src/editor.blood       # kontrolki edytorowe: SplitPane, Checkbox, TreeView, Dropdown, DragNumber
    src/ui_tests.blood & ui_prop_tests.blood # AA, focus/click-release, UTF-8, clip balance i std.Tape
  games/engine-editor/     # Engine Studio: pełny edytor na własnym engine_ui (BUI1 1..20) + M3D1 + BSCN
  games/lab-3d/            # Demo 3D: Teren FBM, Woksele CSG, Ekstruzja, Prymitywy, Ruiny + Flora, BLVL→3D
  games/native-host/       # Natywny host desktop/headless: M3D1 + adapter BUI1 -> pkg/ui (View.tris)
  games/physics-lab/       # Gra 1: Platformówka / piaskownica fizyki 2D + menu BUI1 z suwakiem audio
  games/sector-runner/     # Gra 2: Bunkier 2D real-time top-down (FlowField + FSM + F5/F9)
  games/sektor-hs/         # Gra 3: Protokół Kwarantanny BSL-4 (2×5 kolumn)
  games/horror-cards/      # Gra 4: Kampania roguelite deckbuilder
  web/                     # backend przeglądarkowy (zero bundlerów, zero node_modules)
    ui/                    # blood-ui.css, blood-ui.js (renderBuiStream 1..20, 9-slice, ikony), fonts.css
    hub.html, studio.html, studio.js, lab3d.html, lab3d.js, editor.html, editor.js, ui-kit.html, physics.html, runner.html, index.html, classic.html
    smoke.mjs, smoke-hs.mjs, smoke-runner.mjs, smoke-physics.mjs, smoke-3d.mjs, smoke-editor.mjs
  scripts/build-wasm*.sh   # build 6 celów freestanding WASM + pomiar raw/gzip
  docs/
    screenshots/           # zrzuty ekranu 1280×800 Studio, Lab 3D, Ruin, CSG, edytora BLVL i UI Kit
    abi-spec.md            # pełna specyfikacja binarnych ABI (PHY1, RUN4, BSL4, BUI1, BLVL, M3D1, BSCN, BLOD)
    native-host.md         # budowanie i uruchamianie natywnego hosta pkg/ui
    roadmap.md             # roadmapa pre-1.0 (v0.11–v0.19)
    godot-architecture.md  # Blood (natywny vs WASM) i mapowanie na koncepty Godota
    blood-notes.md         # szczere notatki z pracy z Blood 0.0.26
  .github/workflows/ci.yml # CI: check, lint, test, 6× .wasm, 6× smoke, native_host ELF + GitHub Pages deploy
```
