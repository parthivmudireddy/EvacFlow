# Experimental and verification report

The numerical results and detailed verification below come from the earlier engine release. Final Simple preserves its Haskell source byte-for-byte. Earlier browser results do not certify this updated interface; see TESTING.md for this release’s checks.

## Controlled comparison

Congestion challenge, 100 occupants, all exits open, ticks 0–120 inclusive. The alternative forks at 0. The original upload and revised engine produced the same outcomes.

| Measure at tick 120 | Nearest | Congestion-aware |
|---|---:|---:|
| Evacuated | 60 | 100 |
| Remaining | 40 | 0 |
| Unreachable | 0 | 0 |
| Completion percentage | 60% | 100% |
| Completion tick | Incomplete | 99 |
| Mean exit tick of evacuees | 60.00 | 45.94 |
| Rejected competing moves | 513 | 403 |
| E1 / E2 / E3 | 60 / 0 / 0 | 50 / 27 / 23 |
| Peak 3 × 3 count centred on an active person | 9 | 9 |

The alternative evacuated 40 additional people, a gain of 40 percentage points or 66.7% relative to 60. Conflicts decreased by 110/513, about 21.4%. The means describe different subsets. No time saving for full evacuation can be computed because the baseline did not finish. The west exit has one interior approach cell. When that cell empties into the exit, a follower must wait until the next snapshot to enter the vacated cell. This limits continuous service to one person every two ticks. Congestion costs redirect some traffic to the east. These effects are specific to this layout and policy.

## Additional runs

| Preset and policy | People | Horizon | Evacuated | Completion tick | E1 / E2 / E3 |
|---|---:|---:|---:|---:|---|
| Design studio, nearest | 42 | 120 | 42 | 41 | 20 / 11 / 11 |
| Design studio, congestion-aware | 150 | 180 | 150 | 114 | 56 / 47 / 47 |
| Normal, nearest | 50 | 120 | 50 | 45 | 22 / 14 / 14 |
| Blocked E1, hazard-aware | 100 | 120 | 100 | 106 | 0 / 47 / 53 |
| All closed, nearest | 100 | 120 | 0 | — | 0 / 0 / 0 |
| Office, congestion-aware | 150 | 180 | 150 | 114 | 57 / 47 / 46 |
| Challenge, switch to congestion-aware and close E1 at 30 | 100 | 120 | 89 | — | 15 / 37 / 37 |

The 15 west exits in the last row happened before closure. This run changes two factors, so it cannot isolate the effect of routing.

## Historical verification (earlier release)

- Extracted the original archive, reviewed application code and vendor imports, compiled with GHC 9.0.2 on Linux and ran the original engine test. Started the original bridge and generated the original 50-person default in Chromium. Original browser logged a missing resource. The supplied inspector used the first active record even after a click.
- Saved both original 100-person API histories. Compared all 121 frames in each to the revised engine for active IDs and positions, world geometry, closures, hazards, density, tick, policy, evacuation, conflicts, unreachable counts, utilization and means where defined. All matched. New peak display includes current occupancy from frame zero. Undefined means changed from numeric zero to null.
- Built final Haskell source with optimization. The engine test passed placement, uniqueness, movement, conservation, retired-person stability, history and fork checks. The compiler used a locally extracted Debian toolchain and BFD linker. Its package cache utility warned about a missing relocated settings file and inferred the native platform.
- Ran python tests/regression.py. Passed deterministic rerun, tick-zero equivalence, nonzero fork prefix, closure, all inaccessible, empty population, accounting, metric recomputation and maximum settings. A 150-person, 180-tick furnished studio run took about 1.26 s for engine execution and output capture, producing 2.55 MB while browser tests were running. An independent flood fill from the three open exits reached all walkable studio cells. The regression suite checks the 22 fixture footprints against the obstacle set. This single measurement excludes browser rendering and HTTP.
- Ran tests/browser.py against the loopback service using Playwright Chromium and software WebGL. Passed click selection of occupant 3 and viewport expansion, forward/back persistence, visual changes for plan, density and orbit/reset, slider, restart, split comparison, completed-person inspection, replacement fork at 10, playback, pause, all closed and a 390 px width overflow check. No final console or page errors captured. Screenshot demo.png shows a real tick-zero branch at tick 23. The final colour pass was checked separately in Chromium with the opening view and challenge heatmap. Browser checks compare changed images and UI values, not every rendered coordinate.
- For optional browser testing only, install Playwright and its Chromium browser before going offline with `python -m pip install playwright` and `python -m playwright install chromium`. Start the server, then run `python tests/browser.py` in another terminal. The test uses a fixed 1440 × 900 click coordinate. Run Python tests without -O.
- Windows batch execution, GHC 9.6.7, physical GPU frame rate, touch interaction and a complete Windows offline rehearsal remain unverified. The ZIP contains source and build instructions, without a Windows executable.

## Historical changes by file

| File | Changes |
|---|---|
| src/Main.hs | Furnished studio, blocked fixture footprints, Decision type, incoming move reasons, retired IDs, explicit forkHistory, current peak, completion and percentages, expanded checks. Original placement and routing preserved. |
| web/index.html and web/studio.css | Aubergine editor workspace, expanded viewport, tick ruler, progress tracks, responsive laboratory, guide dialog, controls, inspector, timeline and scientific labels. |
| web/app.js | Automatic baseline, adjustable horizon, replaceable fork, fixed-time comparison chart and table, selected ID tracking, history trails and developer view. |
| web/architecture.js | Instanced office furniture, local floor texture, glazing, cutaway walls and interpolated density overlay. |
| web/scene.js | Orthographic camera, plan fit, on-demand rendering, closed signage, click events, orange selection and trail. |
| server.py | Formatting only. Same local protocol. |
| START-WINDOWS.bat | Compiler checks, Python launcher fallback, failure reporting. |
| tests/ | Added regression and browser scripts. |
| README.md, VIVA.md, REPORT.md, demo.png, studio.png | Updated setup and architecture, presentation, results and screenshot. |

The supplied Three.js and OrbitControls files remain unchanged.
