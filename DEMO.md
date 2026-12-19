# Try EvacFlow in five minutes

EvacFlow is a local educational simulation, not a hosted web app or a real-world emergency planning tool.

## 1. Install and launch

Download the repository using **Code → Download ZIP**, extract the complete folder, and follow the [Windows or Linux setup in the README](README.md). Then visit http://127.0.0.1:8770 in Chrome or Edge. Wait for **Engine ready**. The interface consumes actual Haskell-generated frames.

## 2. Compare routing policies

1. Click **Compare routing strategies**. The app creates a 100-person baseline using nearest-exit routing and an alternative using congestion-aware routing, both over 120 ticks, with a fork at tick zero.
2. Click **Play**, or **Show results** to inspect the last recorded tick immediately.
3. Compare evacuated counts, elapsed ticks and conflicts. Toggle the heatmap, switch between 3D and plan views, and scrub back through the history.
4. Select an occupant to inspect its decision and previous position. Try a later fork by selecting a tick, changing a routing strategy or exit closure, and pressing **Fork**.

[GitHub Actions run #1](https://github.com/parthivmudireddy/EvacFlow/actions/runs/50503079548) reproduced 60/100 evacuated with nearest-exit and 100/100 with congestion-aware routing in this specific layout and horizon. These are simulated outcomes, not universal or real-world guarantees; see [REPORT.md](REPORT.md). The workflow also includes a subsequent real-browser screenshot check; see the run's artifacts if it succeeds.

## 3. Reproduce without a browser

After building the engine, run these two commands from the repository directory on Linux (on Windows use Command Prompt and `engine.exe` instead of `./engine`):

```sh
./engine 1 100 Nearest 120 0 Nearest 0 0 > nearest.json
./engine 1 100 Nearest 120 0 Congestion 0 0 > congestion.json
```

Inspect the generated histories in Python:

```sh
python3 -c "import json; files=['nearest.json','congestion.json']; print([(f, {k:json.load(open(f))[-1][k] for k in ['evacuated','remaining','conflicts','completion']}) for f in files])"
```

On Windows use `python` instead of `python3`. These commands create local experiment output; they are not needed for the interactive demo.

## 4. Report a reproducible problem

If results differ from the documented historical benchmark or a feature fails, record the scenario, routing policy, occupant count, horizon, fork tick, closures, operating system, GHC version, and browser. Share the minimal reproduction via GitHub Issues. See [CONTRIBUTING.md](CONTRIBUTING.md).
