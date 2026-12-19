"""Compare the actual HTTP bridge response with the compiled Haskell engine."""

import importlib.util
import json
from http.server import ThreadingHTTPServer
from pathlib import Path
import subprocess
from threading import Thread
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import urlopen

root = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("bridge", root / "server.py")
bridge = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bridge)

if not bridge.EXE.is_file():
    raise SystemExit("Build the Haskell engine before running this test.")

params = dict(
    scenario=1, count=20, strategy="Nearest", steps=30, fork=10,
    alt="Congestion", mask=1, originalMask=0,
)
expected = json.loads(subprocess.check_output(
    [str(bridge.EXE), *map(str, params.values())], timeout=120
))

with ThreadingHTTPServer(("127.0.0.1", 0), bridge.Handler) as http:
    thread = Thread(target=http.serve_forever, daemon=True)
    thread.start()
    url = f"http://127.0.0.1:{http.server_port}/api/run"
    try:
        with urlopen(url + "?" + urlencode(params), timeout=130) as response:
            assert response.status == 200
            assert response.headers.get_content_type() == "application/json"
            actual = json.load(response)
        assert actual == expected, "HTTP bridge must preserve engine history exactly"
        assert len(actual) == params["steps"] + 1
        assert len(actual[0]["people"]) == params["count"]

        for query in ("", "?" + urlencode({**params, "count": -1})):
            try:
                urlopen(url + query, timeout=130)
                raise AssertionError("Invalid input should return HTTP 400")
            except HTTPError as error:
                with error:
                    assert error.code == 400
                    assert "error" in json.load(error)
    finally:
        http.shutdown()
        thread.join()

print("Native Haskell-to-HTTP integration checks passed.")
