# Contributing

EvacFlow is an educational evacuation simulation. Reports and patches are welcome.

- Describe the scenario, occupant count, routing policy, horizon, fork tick and exit masks when reporting simulation problems.
- For a UI report, include your browser and operating system and steps to reproduce. Do not post credentials or unrelated personal information.
- Preserve deterministic behavior and keep simulation decisions in Haskell. The browser should display engine results rather than inventing simulation states.
- Before proposing a change, run the engine's invariant checks and Python regression suite. For interface or bridge changes, also run the relevant smoke tests. See [TESTING.md](TESTING.md) for commands and scope.
- Keep changes focused and explain what was tested, what was not tested and any changes to results.

This is not a validated emergency-planning tool; do not represent it as one.
