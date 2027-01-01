# Granica renderera

Symulacja Blood pozostaje niezależna od urządzenia. RenderBackend nadal obsługuje DrawCmd, a dane przestrzenne pochodzą z Mesh3D i Camera3D. M3D1 v1 opisuje współrzędne ekranowe i kolor. Nie da się z niego odzyskać głębokości. BUI1 i M3D1 pozostają bez zmian.

Nowy kontrakt rozdziela geometrię statyczną od macierzy kamery. Host przechowuje bufory GPU do zmiany checksumy siatki lub utraty kontekstu. Bufory WASM należy odczytywać ponownie po alokacjach. Przeglądarka odpowiada za zasoby WebGL2 i kompozycję z interfejsem Canvas. Przy niedostępnym urządzeniu host korzysta z istniejącego strumienia M3D1. Nie zmieniamy zegara ani kolejności symulacji.
