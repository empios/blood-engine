# Architektura `blood-engine` (w stylu Godota)

## Ważne wyjaśnienie: czy Blood to język webowy?

**Nie.** **[Blood](https://github.com/anomalyco/blood)** (`anomalyco/blood`) to **język systemowy ogólnego przeznaczenia** (kompilowany przez LLVM do natywnego kodu maszynowego — podobnie jak Rust, Zig czy C++).

- **Natywnie** kompiluje binarki na Linux, macOS i Windows oraz posiada własny stos UI/GPU (`pkg/ui`, `pkg/ui/app`, `pkg/gpu`, `pkg/shader`, `pkg/audio`).
- **Dodatkowo** potrafi kompilować kod do samodzielnego **WebAssembly** (`wasm32-unknown-unknown`), co wykorzystaliśmy tutaj wyłącznie jako **jeden z backendów** do wygodnego podglądu dema w przeglądarce bez instalowania lokalnych bibliotek graficznych.

## Moduły silnika `engine/` inspirowane Godotem

Rdzeń `engine/` (`caps: []`) oddziela symulację i scenę od konkretnego backendu renderowania/audio:

| Koncept Godota | Moduł w `blood-engine` | Rola |
|---|---|---|
| `SceneTree` / `Node2D` / `Sprite2D` / `Camera2D` | [`engine/src/scene.blood`](../engine/src/scene.blood) | Płaska, *data-oriented* hierarchia węzłów oparta o generational `Handle` (zero zagnieżdżonych referencji), propagacja `Transform2D` (local → world) i generowanie `DrawCmd`. |
| `ResourceLoader` / `ResourceUID` | [`engine/src/assets.blood`](../engine/src/assets.blood) | Niezależny od platformy `AssetRegistry` (`Texture`, `Audio`, `Scene`, `Shader`, `Font`). Wersja webowa ładuje manifest `web/assets/manifest.json`; przyszły backend natywny mapuje te same ID na tekstury GPU. |
| `InputMap` / `Input.is_action_just_pressed` | [`engine/src/input.blood`](../engine/src/input.blood) | Mapowanie klawiszy i wskaźnika na nazwane akcje (`ACTION_CONFIRM`, `ACTION_END_TURN`, `ACTION_CARD_1..7`) z detekcją zbocza (`pressed` vs `just_pressed`). |
| `_ready` / `_physics_process` / `_process` / `_draw` | [`engine/src/backend.blood`](../engine/src/backend.blood) | Trait `GameApp<Action>` oraz granica efektu `RenderBackend` (`RenderBackend.Headless` dla testów i serwerów dedykowanych). |
| `Engine.physics_ticks_per_second` | [`engine/src/clock.blood`](../engine/src/clock.blood) | Akumulator fixed-timestep 60 Hz z ochroną przed spiralą śmierci i `NaN`/`Inf`. |
| `CPUParticles2D` / `AudioStreamPlayer` / Signals | [`engine/src/events.blood`](../engine/src/events.blood), [`engine/src/fx.blood`](../engine/src/fx.blood) | Bufor zdarzeń `AudioEvent` / `FxEvent`, `Particle.SoA` (`@derive(Copy, std.SoA)`), drgania kamery, światło i mgła. |
| `RandomNumberGenerator` | [`engine/src/rng.blood`](../engine/src/rng.blood) | Deterministyczny SplitMix64, Fisher-Yates, efekt `RngSource` i hasher FNV-1a pod replaye. |

## Dwa backendy — jedna gra

```text
           [ games/horror-cards/  (lub kolejna gra 2D: arcade, roguelike) ]
                                       │
                                  [ engine/ ]
                  SceneTree · InputMap · AssetRegistry · GameApp
                     Particle.SoA · FixedTimestep · RNG · FX
                                       │
                 ┌─────────────────────┴─────────────────────┐
                 ▼                                           ▼
     [ WASM + Canvas 2D / Web Audio ]            [ Przyszły backend natywny ]
        (działa już dziś w web/)                  pkg/ui · pkg/gpu · pkg/audio
```

Dzięki takiemu podziałowi zmiana backendu (z przeglądarkowego WASM na natywne okno desktopowe `pkg/gpu` / `pkg/ui`) nie wymaga przepisywania logiki gry, reguł, testów `std.Tape` ani dowodów `pkg/verify`.
