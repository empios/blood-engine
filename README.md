<p align="center"><img src="web/mark.svg" width="70" alt=""></p>
<h1 align="center">Vampire Blood Engine</h1>
<p align="center">A 2D and 3D engine with a visual scene editor that runs in your browser.</p>

<p align="center">
  <a href="https://github.com/empios/vampire-blood-engine/actions/workflows/ci.yml"><img alt="CI main" height="34" src="web/badges/ci.svg"><img alt="main workflow status" height="28" src="https://img.shields.io/github/actions/workflow/status/empios/vampire-blood-engine/ci.yml?branch=main&amp;style=flat-square&amp;label=&amp;color=541c29"></a>
  <a href="docs/engine-progress.md"><img alt="Pre-alpha" src="web/badges/stage.svg"></a>
  <a href="docs/plan.md"><img alt="v0.20 dev" src="web/badges/roadmap.svg"></a>
  <a href="workspace.blood"><img alt="Blood 0.0.26" src="web/badges/toolchain.svg"></a>
  <a href="LICENSE"><img alt="MIT" src="web/badges/license.svg"></a>
</p>

<p align="center"><a href="https://empios.github.io/vampire-blood-engine/">Website</a> &nbsp; · &nbsp; <a href="https://empios.github.io/vampire-blood-engine/studio.html?lang=en">Open Studio</a> &nbsp; · &nbsp; <a href="https://empios.github.io/vampire-blood-engine/lab3d.html?renderer=webgl2">WebGL2 lab</a> &nbsp; · &nbsp; <a href="README.pl.md">Polski</a></p>

[![Vampire Engine Studio](web/studio-preview.png)](https://empios.github.io/vampire-blood-engine/studio.html?lang=en)

## Try a scene

[Open Studio](https://empios.github.io/vampire-blood-engine/studio.html?lang=en) on a desktop browser. Add a **Box**, drag **Position X** to move it, then undo the change. Press **Start**, wait a few seconds and press **Stop**. Studio compares the scene checksum with its value before playback. **Save** downloads a BSCN scene you can reopen with **Open**.

| Tool | What to explore |
|---|---|
| [Studio](web/studio.js) | Scene hierarchy, inspector, command history and a 60 Hz simulation with state restoration |
| [Lab 3D](web/lab3d.js) | Sculpt voxel geometry and compare Canvas with experimental WebGL2 |
| [Level editor](web/editor.js) | Save a BLVL tile map and open it in Lab 3D to inspect the extruded mesh |
| [Blood core](engine/src) | Fixed steps, seeded randomness, sparse-set ECS, 2D physics and 3D spatial queries |

Studio has its own workspace theme. Blood UI skins are reserved for games. Indexed meshes with UVs, GLB import and project export are [on the roadmap](docs/plan.md).

## Quick start

Use a Linux development environment with Git, curl, Clang 16+, LLD with wasm-ld, Node.js 22+ and Python 3. Install the pinned [Blood toolchain](https://blood-lang.org/) and build only the editor and 3D lab to start.

```sh
git clone https://github.com/empios/vampire-blood-engine.git
cd vampire-blood-engine
curl -fsSL https://blood-lang.org/install.sh | sh -s -- --version 0.0.26
export PATH="$HOME/.blood/bin:$PATH"
blood pkg fetch
./scripts/build-wasm-editor.sh
./scripts/build-wasm-3d.sh
python3 -m http.server 8787 --bind 127.0.0.1 --directory web
```

Open [Engine Studio](http://127.0.0.1:8787/studio.html?lang=en) or compare [Lab 3D on Canvas](http://127.0.0.1:8787/lab3d.html) with [Lab 3D on WebGL2](http://127.0.0.1:8787/lab3d.html?renderer=webgl2). Studio supports English and Polish. The labs and technical notes are in Polish.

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
