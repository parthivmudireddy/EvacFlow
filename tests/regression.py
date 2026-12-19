"""Run from the project root after building the engine."""

import json
import os
import subprocess
import time
from pathlib import Path

engine = Path.cwd() / ("engine.exe" if os.name == "nt" else "engine")


def run(
    sc=1, count=100, policy="Nearest", steps=120, fork=0, alt=None, mask=0, original=0
):
    args = [sc, count, policy, steps, fork, alt or policy, mask, original]
    start = time.perf_counter()
    raw = subprocess.check_output([engine, *map(str, args)])
    elapsed = time.perf_counter() - start
    frames = json.loads(raw)
    assert len(frames) == steps + 1
    for t, f in enumerate(frames):
        active, done = f["people"], f["retired"]
        assert sorted(p["id"] for p in active + done) == list(range(1, count + 1))
        assert f["tick"] == t and f["remaining"] == len(active)
        assert f["evacuated"] == len(done) == sum(f["utilization"])
        times = [p["exitTick"] for p in done]
        assert f["average"] == (sum(times) / len(times) if times else None)
        assert f["completion"] == (max(times) if times and not active else None)
        assert len(set(tuple(p["pos"]) for p in active)) == len(active)
        assert all(p["pos"] not in f["walls"] + f["blocked"] for p in active)
        assert f["utilization"] == [
            sum(p["pos"] == e for p in done) for e in f["exits"]
        ]
    print(
        args,
        round(elapsed, 3),
        "s",
        len(raw),
        "bytes",
        f["evacuated"],
        f["conflicts"],
        f["average"],
        f["completion"],
        f["utilization"],
    )
    return frames


base = run()
assert run() == base
aware = run(policy="Congestion")
assert run(alt="Congestion") == aware
alt = run(fork=30, alt="Congestion", mask=1)
assert alt[:30] == base[:30]
for field in ("people", "retired", "conflicts", "utilization"):
    assert alt[30][field] == base[30][field]
assert all(f["utilization"][0] == base[30]["utilization"][0] for f in alt[30:])
assert run(sc=3, mask=7, original=7)[-1]["unreachable"] == 100
run(sc=0, count=50)
run(sc=2, policy="Hazard", mask=1, original=1)
run(sc=4, count=150, steps=180, policy="Congestion")
studio = run(sc=5, count=150, policy="Congestion", steps=180)
assert studio[0]["unreachable"] == 0
assert len(studio[0]["fixtures"]) == 22
for fixture in studio[0]["fixtures"]:
    x,y = fixture["pos"]
    w,h = fixture["size"]
    assert all([i,j] in studio[0]["walls"] for i in range(x,x+w) for j in range(y,y+h))
run(sc=5, count=42)
run(count=0)
print("Regression checks passed")
