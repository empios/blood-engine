# AGENTS.md — vampire-blood-engine

Przewodnik dla kolejnych iteracji i agentów pracujących nad repozytorium `vampire-blood-engine`.

## Przypięty toolchain

- **Kompilator:** `blood 0.0.26 (#9278c48e, store vintage #33f2e756)` z oficjalnego repozytorium **`anomalyco/blood`** (nie `jkindrix/blood`).
- **Instalacja:** `curl -fsSL https://blood-lang.org/install.sh | sh -s -- --version 0.0.26` (`export PATH="$HOME/.blood/bin:$PATH"`).
- **Host/linker WASM:** `clang` 16+, `lld` / `wasm-ld` (target: `wasm32-unknown-unknown --emit cdylib --opt z`).
- **Workspace:** `workspace.blood` przypina `toolchain: "0.0.26"` dla członków `engine`, `ui` (`engine_ui` — biblioteka UI), `games/horror-cards`, `games/sektor-hs`, `games/sector-runner`.
- **Skill UI:** `skills/game-ui-designer/SKILL.md` opisuje standardy diegetycznego UI, assetów 9-slice i architektury `BloodUI`.
- **Studio:** Skórki Blood UI i assety DD są przeznaczone dla gier. Studio ma własny styl w web/studio.css i web/studio-panels.js. Wspólny dekoder BUI1 pozostaje w web/bui.js.

## Zasady architektury

1. **`engine/` musi pozostać czysty i generyczny (architektura w stylu Godota):**
   - `caps: []` — zero dostępu do DOM, GPU, FS, sieci, zegara systemowego lub RNG OS.
   - Moduły: `scene.blood` (`SceneTree`, `Transform2D`, `NodeKind`), `assets.blood` (`AssetRegistry`), `input.blood` (`InputMap`), `backend.blood` (`GameApp`, `RenderBackend`), plus `rng`, `clock`, `handles`, `events` (`Particle.SoA`), `fx`, `snapshot`.
   - Brak nazw/reguł z konkretnej gry (używaj numerycznych ID zdarzeń `AudioEvent`/`FxEvent`/`DrawCmd`).
   - Pamiętaj, że `@derive(std.SoA)` zamyka kolumny `priv std.Vec<F>` w domowym namespace (`engine.events`).
2. **`games/horror-cards/` (SEKTOR ZERO):**
   - `caps: []`, zależność od `engine`, zależność testowa `verify`.
   - Zachowaj niezmienniki domenowe (`where` refinement types w `types.blood`) oraz `deck + hand + discard + exiled == total_cards_owned` z unikalnymi `uid`.
   - Każda nielegalna akcja w `rules.step` zwraca `.Rejected` **bez mutacji stanu** (ten sam `checksum`).
   - Eksporty WASM w `wasm_api.blood` utrzymuj bez `std.Unsafe` (stan sesji w `std.hot`, bufor snapshotu przez `mut dst: [u32]`).
3. **`web/` (backend przeglądarkowy — nie jedyny cel Blood!):**
   - Brak bundlerów, brak `node_modules` — czysty HTML/CSS/ES module + Canvas 2D + proceduralny Web Audio.
   - `web/assets/` przechowuje zoptymalizowane ilustracje WebP w stylu *Hearthstone* + `manifest.json`.
   - Offsety `SnapshotBuf` w `web/main.js` i `web/smoke.mjs` muszą dokładnie odpowiadać `games/horror-cards/src/render.blood`.
   - Pamiętaj, że WASM zwraca `u64` jako signed `BigInt` w JS (`BigInt.asUintN(64, ...)`).
4. **Bezpieczeństwo:**
   - Nie używaj `std.crypto`, `pkg/tls` ani zewnętrznych nieaudytowanych zależności.
   - Nie commituj tokenów, `.env`, ani skompilowanego `web/blood_engine.wasm` (`.gitignore`).

## Składnia Blood `0.0.26` (przypomnienie)

Przed edycją `.blood` przeczytaj `$HOME/.blood/toolchains/v0.0.26/share/skill/SKILL.md` lub uruchom `blood guide`.
- Brak `import`/`use`, lifetime'ów `'a`, rzutowań `as`, komentarzy `/* */`, średników i `::`.
- `let` jest domyślnie mutowalne (nie ma `let mut`); przy wywołaniach jawne `mut x` / `move x`.
- `Vec`/`Set`/`Map`/`str` mają `.len()`, a slajcy `[T]` mają `.len`.
- Refinement types (`where`) sprawdzane są przy przypisaniu do typu bazowego; użyj `unwrap_u32` albo trzymaj typ refined na polu.

## Komendy weryfikacji (wykonuj po zmianach)

```sh
blood check
blood lint
blood test --show-output
blood test --seeds 24
./scripts/build-wasm.sh
node web/smoke.mjs
```

## Zamykanie milestone’u

Dla każdego etapu utwórz osobny PR do main. Sprawdź diff, testy, CI dla ostatniego commita, wymagane recenzje i konflikty. Scal po pozytywnej weryfikacji, bez omijania zabezpieczeń. W razie błędów popraw gałąź i powtórz weryfikację. Publikacja i tag v1.0 nadal wymagają osobnej decyzji właściciela.
