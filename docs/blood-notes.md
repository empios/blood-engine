# Notatki z pracy z językiem Blood (`0.0.26`)

Szczere obserwacje z budowy `blood-engine` i gry **Płomień i Cień** na pre-alpha toolchainie **`blood 0.0.26 (#9278c48e, store vintage #33f2e756)`** (źródło: `anomalyco/blood`, Linux x86-64, Clang 18.1.3, LLD/wasm-ld 18.1.3).

## Co zadziałało świetnie

1. **Szybki inkrementalny `blood check` i cache testów:**
   - Pierwszy `blood check` całego workspace'u (`engine` + `games/horror-cards` + pobrany `pkg/verify`) zajął **~2,8 s**, a kolejne przyrostowe sprawdzenia **~1,7 s**.
   - `blood test engine` przy trafieniu w cache kończy się w **~0,02 s** (`cached=7`), a pełny zestaw 22 testów (jednostkowe + 4 testy `std.Tape` na 8 seedach + kampania 200 prób `verify.property` + 2 dowody `pkg/verify`) trwa **~3,6 s**.
2. **`@derive(Copy, std.SoA)` zadziałało od razu:**
   - `engine.events.Particle.SoA` skompilowało się bez błędów na natywnym targetcie **i** na freestanding `wasm32-unknown-unknown`.
   - Jedyna ważna zasada (udokumentowana): kolumny `priv std.Vec<F>` są zamknięte w domowym namespace typu (`engine.events`), więc pętle aktualizujące i serializujące cząsteczki (`step_particles`, `particles_all_finite`, `write_particles_snapshot`) trzymamy w `engine.events`.
3. **Freestanding WebAssembly bez importów hosta (`IMPORTS: []`):**
   - Komenda `blood build horror_cards --target wasm32-unknown-unknown --emit cdylib --opt z -o web/blood_engine.wasm` zadziałała w pierwszej próbie (~23 s na zimno).
   - Wynikowy plik `.wasm` zawiera **zero** importów od hosta i waży zaledwie **46 303 B (45.22 KiB raw)** / **18 009 B (17.59 KiB gzip -9)** — mimo że obejmuje cały rdzeń silnika, `Particle.SoA`, runtime `std.hot`, 13 kart, 4 przeciwników, replay log i hasher FNV-1a.
4. **Efekty (`needs` / `fails` / `provide`) i `caps: []`:**
   - Oba pakiety (`engine` i `horror_cards`) deklarują `caps: []`, co gwarantuje na poziomie manifestu brak dostępu do plików, sieci, zegara systemowego i losowości OS.
   - `engine.rng.RngSource` i `engine.events.EventSink` pokazują czyste granice efektów w kodzie headless.
5. **Weryfikacja wbudowana (`std.Tape` + `pkg/verify`):**
   - `test "..." (seed: u64, mut t: std.Tape)` uruchamia testy na VM z automatycznym shrinkingiem i obsługą `--seeds 24` (96 losowych przypadków w ~5,7 s).
   - `pkg/verify` bez problemu wyczerpująco sprawdziło maszynę faz (`deadlock: true`), a `verify.breaks(...)` potwierdziło, że celowo zepsuty model (`BuggyPhaseMachine`, dopuszczający `PlayCard` w `EnemyTurn`) zostaje złapany.
6. **`std.hot` jako stan sesji w WASM bez `std.Unsafe`:**
   - `std.hot.try_box_new` / `try_with_box_mut` / `try_box_drop` działają na freestanding `wasm32-unknown-unknown` i pozwalają trzymać złożony stan gry za nieprzezroczystym uchwytem `u64` bez mutowalnych globali i bez bloków `std.Unsafe`.
7. **Jakość `blood lint`:**
   - Wykrył m.in. `silent_try_discard`, `empty_catch_swallow` i `conditional_assert` w teście własnościowym (`prop_tests.blood`), dając konkretne wskazówki naprawy.

## Ograniczenia, pułapki składniowe i obejścia

1. **Refinement types (`where`) przy przypisaniu do pola `u32`:**
   - Typy typu `pub type Hp = u32 where self <= 40` są traktowane nominalnie przy przypisaniu do pól `u32` (`expected u32, found horror_cards.types.Hp`) i nie mają metody `.to_u32()` (bo bazowy `u32` jej nie ma).
   - **Obejście:** Przekazanie przez małą funkcję `priv fn unwrap_u32(v: u32) -> u32 { v }` lub bezpośrednie trzymanie `Hp`/`Sanity`/`Energy` jako typów pól w strukturze. W projekcie użyliśmy `as_hp(...)` -> `Hp` (wymusza dowód zakresu) + `unwrap_u32(...)` dla spójnego API `u32` na granicy snapshotu WASM.
2. **Długość slajów vs kolekcji (`.len` vs `.len()`):**
   - `Vec`, `Set`, `Map` i `str` używają metody `.len()`, natomiast natywne slajcy `[T]` nadal używają pola `.len` (np. `dst.len`). Łatwo się pomylić, choć komunikat błędu jest czytelny.
3. **`std.Vec.remove` zgłasza `std.NotFound`, a `Vec.swap_remove` też:**
   - W przeciwieństwie do `v[i]` (który robi trap poza zakresem), `remove` i `swap_remove` są fallible — trzeba obsłużyć je `try ... catch` bez pustego ramienia `() => {}` (bo `blood lint` słusznie ostrzega `empty_catch_swallow`).
4. **Podpisywanie `i64` / `BigInt` na granicy WASM ↔ JS:**
   - Funkcja eksportowana jako `-> u64` (`be_checksum`) wraca w JS jako **signed** `BigInt` (np. `-2065343405653743243n` zamiast `16381400668055808373n`).
   - **Obejście:** W `smoke.mjs` używamy `BigInt.asUintN(64, ex.be_checksum(h))`, a `web/main.js` odczytuje dwa niepodpisane słowa `u32` (`lo`, `hi`) wprost ze snapshotu.
5. **Kopiowanie `snapshot`/`events` do bufora scratch:**
   - Eksporty `@export` nie zwracają bezpośrednio slajów `[u32]`. Zamiast zwracać surowe wskaźniki (`std.Unsafe`), host alokuje raz mały bufor roboczy przez `blood_alloc(bytes, 16)` i przekazuje go jako `mut dst: [u32]` — zero alokacji per klatka i pełne bezpieczeństwo granic.
6. **Własne przybliżenia trygonometryczne w `engine/src/fx.blood`:**
   - Aby uniknąć niepotrzebnych zależności od `libm` i zachować determinizm bitowy między natywnym CPU a WASM, napisaliśmy prosty `fast_sin`/`fast_cos` oparty o wielomian Bhaskary + bezpieczny `clamp_finite`.
7. **Puste pakiety w workspace:**
   - `blood check` / `blood pkg lock` odrzucają workspace, jeśli którykolwiek z `members` nie ma jeszcze pliku `.blood`. Przy bootstrapie repozytorium warto najpierw wrzucić minimalny plik źródłowy do każdego pakietu.
8. **Brak `/* ... */` i średników, brak `import`/`use`:**
   - Po przeczytaniu `SKILL.md` i `blood guide` pisze się bardzo płynnie — najbardziej trzeba się odzwyczaić od `let mut`, `as`, `::`, `|x|` w closure'ach i `u8`/`u64` suffixów tam, gdzie typ wynika z kontekstu.
9. **Ostrzeżenie pre-alpha:**
   - Blood `0.0.26` jest w fazie pre-alpha bez gwarancji wstecznej kompatybilności przed `1.0`. W `workspace.blood` i `.github/workflows/ci.yml` przypięliśmy dokładną wersję `0.0.26`. Nie używamy `std.crypto`, `pkg/tls` ani innych nieaudytowanych pakietów kryptograficznych.
