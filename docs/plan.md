# vampire-blood-engine • plan rozwoju

**Pierwszy cel użytkowy** — otworzyć pusty projekt w Engine Studio, zaimportować model GLB, umieścić go w scenie, cofnąć i ponowić zmianę, uruchomić symulację, wrócić do edycji i wyeksportować działający katalog WWW. Człowiek i agent mają móc powtórzyć te operacje na tych samych plikach.

[Stan prac](engine-progress.md) · [Historia i zakres wersji](roadmap.md) · [Pomiary](performance-baseline.md)

## Kolejność wdrażania

Numery wersji w roadmapie identyfikują zakres. Wcześniej realizujemy wybrane części Studio i CLI, a pozostałe wymagania zachowujemy w ich wersjach. Każdy punkt poniżej kończy osobny PR. Kolejny zależy od testów poprzedniego.

| Etap | Zmiana | Jak sprawdzimy wynik |
|---|---|---|
| 1 · GPU | Rozszerzyć Mesh3D o niezależne UV i indeksy, wersjonować G3D1, zachować dekoder v1 | Quad z czterema wierzchołkami i sześcioma indeksami, test szwu UV, błędnego indeksu i uciętego bufora |
| 2 · GPU | Dodać materiały, instancje 3D i bufor poleceń w Blood | Odczyt pikseli po zmianie materiału i odtworzeniu kontekstu. Sprawdzić liczbę wywołań i zgodność geometrii |
| 3 · GPU | Podłączyć viewport Studio, resize i HiDPI. Zachować Canvas | Picking w skali 1× i 2×, utrata kontekstu w trakcie edycji, zgodność BUI1 i M3D1 |
| 4 · Odbiór v0.20 | Porównać renderery na tej samej scenie i fizycznym GPU | Zapisać model GPU, sterownik, rozdzielczość, p50/p95/p99, pamięć i statystyki. Sprawdzić pełną listę wymagań v0.20 przed przejściem dalej |
| 5 · Zasoby | Rozszerzyć AssetRegistry i SlotPool o stabilne ID, generacje, graf i cache | Odrzucenie starego uchwytu, brakującej zależności i cyklu. Powtarzalny import po zmianie ścieżki |
| 6 · GLB | Importować najpierw statyczne trójkąty z UV i teksturą do formatu runtime | Własne pliki wzorcowe, uszkodzone zakresy, jawny błąd dla nieobsługiwanych cech, porównanie obrazu po ponownym imporcie |
| 7 · Studio | Projekt, Asset Browser, hierarchia i zapis sceny z referencją do modelu | Otworzyć BSCN v1, edytować, wykonać Undo/Redo, zapisać i ponownie otworzyć. Play/Stop przywraca stan |
| 8 · CLI | Wspólny model poleceń Studio i CLI, manifest, new/check/build/test oraz diagnostyka JSON | Ten sam zestaw zmian przez GUI i CLI daje zgodne identyfikatory i stan. Błąd nie zmienia projektu |
| 9 · Eksport | Spakować tylko wymagane zasoby i runtime WASM | Dwa czyste buildy mają ten sam manifest. Przeglądarka uruchamia eksport bez serwera deweloperskiego i brakujących plików |

## Po pierwszym eksporcie

1. Zmierzyć prototyp WebGPU na tych samych buforach i scenach. Decyzję o utrzymaniu drugiego backendu oprzeć na pokryciu urządzeń i kosztach utrzymania.
2. Rozwinąć materiały, oświetlenie i prefabrykaty. Sprawdzić migracje scen i budżet klatki.
3. Uruchomić ten sam projekt natywnie, kolejno na macOS arm64, Linux i Windows. Każda platforma wymaga osobnego buildu i próby uruchomienia.
4. Domknąć pozostałe wymagania roadmapy, w tym fizykę, animacje, audio, VFX, profiler i rozszerzenia. Bloodshot ocenić jako opcjonalny importer na podstawie próbki GLB i licencji.

## Zasady odbioru

- Logika i walidacja w Blood. Host obsługuje urządzenia. Komendy edytora działają bez zależności od konkretnego dostawcy AI.
- Dla każdego PR uruchomić check, lint, testy, odpowiednie buildy i smoke. Dodać przypadek błędny, test integracyjny i opis API. Dla optymalizacji podać koszt przed i po.
- Zaktualizować dziennik, przejrzeć diff, sprawdzić końcowy commit w CI i wymagane recenzje. Scalić po pozytywnej weryfikacji. Oddzielnie odnotować wynik wdrożenia Pages.
- Zachować demonstracje jako regresje. Bez automatycznej publikacji ani tagu v1.0.
