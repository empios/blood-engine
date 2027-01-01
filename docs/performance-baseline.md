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
