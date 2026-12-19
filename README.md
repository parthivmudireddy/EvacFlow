# EvacFlow | Educational evacuation simulation

A deterministic Haskell experiment on a 24 × 16 grid. Ask how many people leave within a fixed horizon when routing changes at a chosen tick. Ticks and cells have no physical calibration. Use only for teaching.

[![Build and test](https://github.com/parthivmudireddy/EvacFlow/actions/workflows/ci.yml/badge.svg)](https://github.com/parthivmudireddy/EvacFlow/actions/workflows/ci.yml)

[Try the five-minute demo](DEMO.md) · [Build and test workflow](https://github.com/parthivmudireddy/EvacFlow/actions) · [Maintenance roadmap](ROADMAP.md)

## Features

- Compare nearest-exit, congestion-aware and hazard-aware routing on six preset layouts.
- Inspect and replay deterministic simulation states, track individual occupants, and compare a baseline against a fork with changed routing or exit closures.
- Visualize the same Haskell-generated histories in a browser with 3D and plan views, time scrubbing, density overlays and evacuation metrics.
- Run locally without a cloud service or internet connection after installing the prerequisites.

**Project status:** Student-built educational prototype. The simulation does not model calibrated walking speeds or validate real emergency procedures. No external adoption is claimed.

## Run offline on Windows

1. Extract the ZIP completely. Open the folder containing START-WINDOWS.bat in VS Code or PowerShell. Install GHC and Python before the demonstration. The intended setup is GHC 9.6.7 and Python 3.11.9, with a WebGL2 browser such as Edge or Chrome. GHC supplies base and containers. Cabal, Node, pip packages and network access are unnecessary for the app.
2. Check `ghc --version` and `python --version`. Run `.\START-WINDOWS.bat`. It builds the engine, runs the invariant suite and starts the local server. The script tries `py -3` if python is absent.
3. Open http://127.0.0.1:8770 and wait for Engine ready. Keep the terminal open. Stop with Ctrl+C. Run a rehearsal on the demonstration laptop before class.

Manual PowerShell steps, running each only after the previous succeeds

```powershell
ghc -O2 src\Main.hs -o engine.exe
.\engine.exe test
python tests\regression.py
python server.py
```

If the port is occupied, stop the previous instance. For a blank model, check WebGL2 and hardware acceleration, then refresh. Use the HTTP URL, since opening index.html directly bypasses the API.

## Run offline on Linux

From the extracted project directory, install GHC (9.6.7 is the intended version; GHC 9.0.2 was used on an earlier build) and Python 3 before going offline.

```sh
ghc -O2 src/Main.hs -o engine
./engine test
python3 tests/regression.py
python3 server.py
```

Open http://127.0.0.1:8770 in a WebGL2-capable browser. Run each command only after the previous succeeds. The service binds to loopback only; do not expose it as a public server.

## Run the experiment

The Design studio opens with 42 occupants and 120 ticks. Click Compare routing strategies to prepare the controlled 100-person challenge and fork automatically at tick zero, then Play or Show results. Both runs are calculated by Haskell. Use the expand icon on desktop to give the model more room. Escape restores the panels. Click an occupant to bring up the inspector. New baseline replaces both histories. The left settings are pending inputs. The map and table reflect the computed run. Change only policy or closed exits to fork. After changing layout, population or horizon, create a new baseline. A checked box closes an exit. E2 is upper east and E3 lower east in plan view.

Use the slider or click a lane. The timeline cursor follows the current tick. Pistachio green denotes the baseline, coral denotes the alternative, a white line marks the fork and diamonds mark completion. The filled shape inside each lane traces evacuation progress. The graph shows percent evacuated over the full horizon with a vertical time cursor. The table compares the same tick. Split view places the reference second. Drag to orbit in 3D, right-drag to pan and scroll to zoom. Reset view restores the current projection.

Click a person in either view or choose an ID under Inspector. The orange ring follows the active person. The line shows past cells, including the terminal cell after escape. Step backward to recover a departed occupant. The raw state pair is scoped to that ID. The guide’s Prepare comparison button performs the same action as Compare routing strategies.

## Architecture and Haskell

- src/Main.hs owns every grid, movement, decision, branch and metric. The pure run function validates eight arguments and returns Either String [State]. Main handles arguments, errors and JSON output.
- server.py serves web/ on loopback. It passes parameters to the local executable and checks that its response parses as JSON.
- web/app.js requests histories, retains the baseline, binds controls and presents frames. web/architecture.js batches static geometry and builds the floor texture locally. Its heatmap interpolates the colours of the 3 × 3 counts for display. Blank areas have no recorded density. The interpolation does not affect routing or produce additional measurements. web/scene.js draws local Three.js r170 geometry, interpolates adjacent positions and raycasts clicks. Drawing cannot change a simulation state.

```haskell
nextState :: State -> State
history :: Int -> State -> [State]
history n = take (n+1) . iterate nextState
forkHistory :: Int -> Strategy -> Int -> [State] -> [State]
```

World stores walls, exits, closures and hazard cells. Person has an ID, cell and Maybe Int exit tick. State collects these records with tick, policy, cumulative conflicts, density history and incoming decisions. Strategy and Decision are algebraic data types. Pattern matching distinguishes waiting from a rejected proposal and an unreachable position.

1. The initial placement sorts cells deterministically. The challenge fills the west side first. Only preset 2 contains hazard cells. The office layout adds partitions. Design studio (preset 5) adds 22 fixtures. Each Fixture stores a kind, an origin and a rectangular size. Haskell expands the footprint into impassable cells before spawning people or computing distances. The JSON walls list therefore includes furniture cells. The renderer draws desks, tables, seating, plants and storage instead of wall blocks in those cells. Glass and low walls still block movement. A cell models a whole furniture footprint or wall strip even if the visible mesh is thinner.
2. distances recursively removes the least-cost cell from a Set frontier seeded by open exits. Reverse Dijkstra charges entry into that cell. Normal cost is 1. Congestion adds 5 for occupied cells or Hazard adds 30 for hazard cells under the respective policy.
3. Each active ID considers only vacant orthogonal neighbours with strictly lower field value. Stable sorting favours east, west, south, north on ties. The choice ranks the neighbour's field value, which excludes entry into that neighbour. This inherited heuristic can still enter a hazard. No fixed destination is assigned in advance.
4. A fold resolves competing proposals in ascending order of (ID + tick) modulo total population. The first wins. Each loser adds one conflict. A person with no proposal adds none. Concurrent moves cannot swap or enter a cell vacated in that tick. map applies accepted moves and records exit times. Finished records persist.
5. iterate creates successive states lazily. Composition with take bounds the output to n+1 frames. At fork k, the engine reconstructs the deterministic baseline, keeps frames before k and copies state k with revised policy and closures. Positions, previous decisions and totals through k stay unchanged. The first affected move enters k+1. A fork at the final tick has no remaining moves. The client retains the original array. Each new alternative starts from the baseline.
6. Dijkstra costs roughly O((V+E) log V) on this bounded-degree grid. Sorting proposals by priority costs O(P log P). Density scans cost O(VP) per frame. Retaining serialized frames trades memory for direct scrubbing.

The CLI order is scenario, count, initial policy, steps, fork, alternative policy, alternative mask, initial mask. Bits 1, 2 and 4 close E1, E2 and E3 respectively. The UI sends both masks explicitly. For example, `.\engine.exe 1 100 Nearest 120 30 Congestion 1 0` closes E1 and changes routing at tick 30.

## Limits

One baseline and one replaceable alternative live in browser memory. Reloading clears them. The UI supports 0–150 occupants and 1–180 ticks. A zero population has undefined completion percentage, mean and completion tick. Empty means appear as dashes. Closed exits can reopen by forking. Hazards are static costs. No smoke propagation, injury, physical crowd pressure, calibrated speeds, multiple floors or guarantee of optimal evacuation is modelled. Rendering speed depends on the GPU, especially with split view. All assets are local.

See REPORT.md for earlier measured results and TESTING.md for current verification and limitations. See VIVA.md for the four-minute presentation.


## Tests and contributions

The repository includes a [GitHub Actions workflow](.github/workflows/ci.yml) for native compilation, regression checks, HTTP integration and mocked UI checks. See the Actions run history for actual status; the workflow definition alone does not establish a passing build.

See [TESTING.md](TESTING.md) for current verification, optional smoke and browser tests, and known coverage gaps. [REPORT.md](REPORT.md) documents historical experimental results; [VIVA.md](VIVA.md) provides an educational demo script. See [CONTRIBUTING.md](CONTRIBUTING.md) for reporting issues and making changes.

## Third-party components

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for the bundled renderer and its license. EvacFlow's original code is available under the [MIT license](LICENSE). The bundled third-party files retain their upstream license.
