# 05e0cd0 • Linux x86_64, dwa vCPU

Blood 0.0.26, clang i LLD 19.1.7, opt z. Pojedynczy przebieg skryptów, gzip -9 z nagłówkiem. Pierwszy build współdzielił CPU z testem 24 seedów. Maksymalne RSS procesu potomnego do końca buildów WASM wyniosło 1 221 384 KiB. To pomiar kompilacji, nie pamięci klatki.

| cel | bajty | gzip | sekundy |
|---|---:|---:|---:|
| lab3d | 59626 | 25333 | 38.84 |
| studio | 74845 | 29355 | 4.72 |
| hs | 68967 | 25667 | 3.701 |
| physics | 75726 | 29746 | 2.919 |
| runner | 79443 | 31658 | 3.475 |
| classic | 45185 | 17859 | 1.922 |

Check 0,052 s, lint 1,051 s, test 132/132 w 25,438 s. Zestaw --seeds 24 wybrał 46 i zaliczył 46, pominął 86. Wszystkie sześć smoke Node przeszło (0,062–0,148 s na proces).

## Eksperyment v0.20

Lab 3D po zmianach waży 62 611 B (+2985), gzip 26 483 B (+1150). Powtórny build 3,819 s z rozgrzanym cache nie jest miarą przyspieszenia.

Chromium 156.0.8078.79, ANGLE SwiftShader, Linux x86_64. python3 scripts/test-gpu.py --bench mierzy medianę 11 prób po dwóch rozgrzewkach na buforze 512×512, z synchronicznym odczytem jednego piksela. Obejmuje wyczyszczenie celu, wysłanie instancji i rasteryzację. Canvas używa fillRect z jednolitym kolorem, WebGL2 próbkuje czerwony fragment atlasu. Są to mikropomiary równoważnego obrazu, nie czasy pełnej klatki silnika. Test 3D powtarza tę samą geometrię w jednym buforze, bez kosztu uploadu siatki. Nie wnioskuj z niego o wydajności sprzętu ani o instancjonowaniu 3D.

Pierwszy przebieg przed dodaniem bloku uniformów i warstw tekstur (ms)

| sprite’y | WebGL2 | Canvas |
|---:|---:|---:|
| 1000 | 12,7 | 0,6 |
| 10000 | 139,2 | 4,8 |
| 50000 | 858,7 | 33,0 |

392 / 3920 / 19600 trójkątów zajęło odpowiednio 2,4 / 9,2 / 33,8 ms.

Końcowy przebieg z blokiem uniformów i obsługą tablic tekstur (ms)

| sprite’y | WebGL2 | Canvas |
|---:|---:|---:|
| 1000 | 38,1 | 0,7 |
| 10000 | 292,0 | 5,7 |
| 50000 | 758,5 | 29,3 |

392 / 3920 / 19600 trójkątów zajęło 1,2 / 6,2 / 52,8 ms. Duży rozrzut między seriami i współdzielony CPU wykluczają przypisanie różnic zmianie kodu.

## Odroczenie projekcji kamery

Node 24.22.3, Linux x86_64, Blood 0.0.26 opt z, node web/smoke-3d.mjs --bench. Mediana 9 serii po dwóch rozgrzewkach, teren seed 37, 100 aktualizacji po 16 ms. l3d_step z sortowaniem i kodowaniem M3D1 zajął 12,1772 ms, l3d_gpu_step 0,1099 ms. To czas aktualizacji WASM bez odczytu macierzy, uploadu, rasteryzacji i kompozycji. Końcowe M3D1 identyczne słowo w słowo. Lab 63 539 B, gzip 26 762 B.
