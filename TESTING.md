# Final Simple release verification

## Checks performed for this ZIP

- Confirmed the Nova initialization bug: app.js assigned an onclick handler to the nonexistent signals element. The HTML now contains that control, and every literal DOM ID reference in app.js is checked by the smoke test.
- Node syntax checks passed for all JavaScript modules and both bundled Three.js files.
- Python syntax checks passed for the bridge and all Python tests.
- `node tests/ui-smoke.cjs` passed: automatic initialization, guided comparison requests, tick-zero setup, play/pause, jump to results, backward/forward, inspector, signal/heat toggles and a later fork. DOM, renderer and HTTP are mocked; no simulation result is generated in JavaScript.
- `python tests/bridge-smoke.py` passed: the HTTP server served the actual static files with no-store caching, forwarded all eight arguments in order and returned HTTP 400 for missing arguments. Engine subprocess is mocked.
- src/Main.hs matched the supplied Nova archive byte-for-byte, SHA-256 ce304713b200c83b9f61b0712abc797a11a2543cea93f901ac957df5dd9566dc. No simulation logic was moved to the frontend.

## Not verified here

GHC was unavailable in this execution environment, and the Chromium wrapper had no installed browser binary. Therefore this release's native build, WebGL rendering, real Haskell-to-browser flow and Windows launcher were not independently tested here. The original engine's earlier benchmarks are documented in REPORT.md, not new measurements. The launcher builds and tests the native engine before starting the server; rehearse on your Windows laptop.

## Rehearsal checklist

1. Extract everything, run START-WINDOWS.bat, confirm the engine test passes and the browser shows Engine ready at http://127.0.0.1:8770.
2. Click Compare routing strategies. Confirm two views are visible and the tick is zero. Click Play, then Show results. Expect the earlier benchmark: nearest 60/100, congestion-aware 100/100, alternative completion tick 99.
3. Slide back to tick 10; select an occupant and advance one tick. Confirm the Inspector updates.
4. Check E1, click Fork at tick 11 and press Show results. Confirm both histories remain available.
5. Optional: stop the server and run `python tests/regression.py` from the project directory; the compiled engine must already exist.
6. Optional real-browser automation (needs internet for installation only): `python -m pip install playwright`, `python -m playwright install chromium`, launch EvacFlow, then `python tests/browser.py` in a second terminal. Fixed click coordinates in this script may need adjustment for layout changes. For an existing Chromium installation set CHROMIUM_PATH before running.

## Repository preparation checks — December 19, 2026

The Final-Simple archive was inspected before preparation. The following checks were rerun with Node.js 24.24.0 and Python 3.12.16:

- `node tests/ui-smoke.cjs`: passed (mocked DOM, renderer and HTTP).
- `python3 tests/bridge-smoke.py`: passed (real local HTTP server; engine subprocess mocked).
- JavaScript module syntax checks and Python byte-compilation: passed.
- The Haskell engine SHA-256 is `ce304713b200c83b9f61b0712abc797a11a2543cea93f901ac957df5dd9566dc`, identical to the input archive.

GHC is unavailable in the preparation environment. No new native build, Haskell regression run, or real-browser integration test was performed. Historical results remain labelled as such. The public prototype still needs the native build and real-browser rehearsal. Run the commands in the README on a machine with GHC and complete the checklist above.

### Repeat the smoke checks

From the project root, with optional Node.js and Python installed:

```sh
node tests/ui-smoke.cjs
python3 tests/bridge-smoke.py
```

On Windows use `python tests/bridge-smoke.py`. These are not substitutes for the native invariant or regression tests.

## Continuous integration

The [Build and test workflow](.github/workflows/ci.yml) runs on main-branch pushes, pull requests and manual dispatch. It uses Ubuntu 24.04 and the distribution GHC package, then runs the native invariant suite, deterministic regression suite, real HTTP integration and mocked UI/bridge smoke tests. This does not certify Windows startup or WebGL rendering. Read the [actual workflow run history](https://github.com/parthivmudireddy/EvacFlow/actions) for results.

After compiling the engine, run `python3 tests/integration.py` (or `python tests/integration.py` on Windows). It compares the JSON response from the real Python HTTP bridge with the output of the Haskell executable and checks invalid requests. It uses an ephemeral loopback port; no manual server startup is necessary.

### First successful native CI run

[Run #1 (December 19, 2026)](https://github.com/parthivmudireddy/EvacFlow/actions/runs/50503079548) passed checkout, installation of GHC 9.14.1, native compilation and invariant checks, Python regression and live HTTP integration, mocked UI/bridge smoke tests, and syntax checks. The regression log reproduced the specific 100-occupant challenge: nearest 60 evacuated (513 conflicts); congestion-aware 100 evacuated (403 conflicts, completion tick 99). These observations do not validate real emergency procedures.

### Browser demonstration evidence

The workflow now also runs a targeted real Chromium comparison against the compiled Haskell engine. If that step passes, its run publishes two actual screenshots as the `evacflow-comparison` artifact. This is a headless browser test, not a physical-GPU or Windows launcher test. The browser step was not part of run #1; see subsequent runs for its result.
