<p align="center"><img src="docs/vampire.svg" width="100%" alt="Vampire Blood Engine"></p>

<h3 align="center">Edit a scene. Run it at 60 Hz. Stop and verify the original state.</h3>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="docs/architecture.md">Architecture</a> ·
  <a href="docs/plan.md">Development plan</a> ·
  <a href="README.pl.md">Polski</a>
</p>

**vampire-blood-engine** is a lightweight 2D and 3D engine written in [Blood](https://github.com/anomalyco/blood). Its visual editor, Engine Studio, runs in a browser. The simulation and UI libraries have no direct access to the browser, filesystem or system clock.

**Pre-alpha** · v0.19 baseline · v0.20 in development · Blood 0.0.26 · [MIT](LICENSE)

[![Engine Studio with scene hierarchy, live 3D viewport, inspector and timeline](docs/screenshots/engine-studio.png)](docs/screenshots/engine-studio.png)

**Try this in Studio.** Add a node, undo the change, then redo it. Press **Play**, let the simulation run and press **Stop**. Studio compares the restored scene checksum with the one it recorded before playback. You can save the scene as a BSCN file and open it again.

## Quick start

Use a Linux development environment with Git, curl, Clang 16+, LLD with wasm-ld, Node.js 22+ and Python 3. Install the pinned [Blood toolchain](https://blood-lang.org/) and build only the editor and 3D lab to start.

```sh
git clone https://github.com/empios/blood-engine.git vampire-blood-engine
cd vampire-blood-engine
curl -fsSL https://blood-lang.org/install.sh | sh -s -- --version 0.0.26
export PATH="$HOME/.blood/bin:$PATH"
blood pkg fetch
./scripts/build-wasm-editor.sh
./scripts/build-wasm-3d.sh
python3 -m http.server 8787 --bind 127.0.0.1 --directory web
```

Open [Engine Studio](http://127.0.0.1:8787/studio.html) or compare [Lab 3D on Canvas](http://127.0.0.1:8787/lab3d.html) with [Lab 3D on WebGL2](http://127.0.0.1:8787/lab3d.html?renderer=webgl2). The interface and technical notes are in Polish.

## Explore the engine

| [![Procedural ruins and trees](docs/screenshots/lab-3d-ruins.png)](docs/screenshots/lab-3d-ruins.png) | [![Voxel geometry and sculpting controls](docs/screenshots/lab-3d-voxel-csg.png)](docs/screenshots/lab-3d-voxel-csg.png) |
|:---|:---|
| **Procedural geometry** · Orbit the camera and inspect terrain, ruins and foliage. | **Voxel editing** · In voxel mode, click to carve and Shift-click to add material. |
| [![Tile map editor](docs/screenshots/level-editor.png)](docs/screenshots/level-editor.png) | [![BloodUI component gallery](docs/screenshots/bloodui-kit.png)](docs/screenshots/bloodui-kit.png) |
| **[Level editor](http://127.0.0.1:8787/editor.html)** · Export a BLVL map and load it in Lab 3D to see its 3D extrusion. | **[UI kit](http://127.0.0.1:8787/ui-kit.html)** · Inspect the widgets and themes used by the browser hosts. |

## What runs today

- **[Engine](engine/src)** combines a scene tree, sparse-set ECS, fixed-step simulation, seeded randomness, 2D physics and 3D spatial queries.
- **[Studio](games/engine-editor/src)** uses the [UI library](ui/src), a command history and a Canvas viewport. BUI1 describes drawing commands and M3D1 carries projected triangles.
- **[Experimental WebGL2](web/webgl2.js)** receives mesh data and camera matrices from Blood in Lab 3D. Moving the camera skips CPU triangle sorting. Canvas takes over if the context is lost.
- **[Native host](docs/native-host.md)** builds on Linux. Opening a desktop window requires the platform development libraries. Browser GPU tests use SwiftShader and do not establish hardware frame rates.

The next milestone adds indexed 3D meshes with UVs. GLB import, shared editor and CLI commands, and standalone project export are [planned](docs/plan.md).

## Verify a change

From the repository root, with Blood on your PATH, run the full regression suite. The existing demos serve as compatibility tests.

```sh
set -e
blood check
blood lint
blood test --show-output
blood test --seeds 24
for script in scripts/build-wasm*.sh; do "$script"; done
for test in web/smoke*.mjs; do node "$test"; done
```

For pixel checks and context recovery, install Chromium and Python Playwright, then run `python3 scripts/test-gpu.py`. Add `--bench` for the software rendering benchmark.

[Package map](docs/packages.md) · [Binary formats](docs/abi-spec.md) · [Measurements](docs/performance-baseline.md) · [Progress](docs/engine-progress.md) · [Roadmap](docs/roadmap.md) · [Contributor notes](AGENTS.md)
