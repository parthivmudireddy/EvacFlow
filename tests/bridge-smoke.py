"""HTTP/static-file checks with subprocess mocked; no Haskell simulation here."""
import importlib.util
from pathlib import Path
from threading import Thread
from urllib.request import urlopen
from urllib.error import HTTPError
from unittest.mock import patch
from subprocess import CompletedProcess
from http.server import ThreadingHTTPServer

root = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("bridge", root / "server.py")
bridge = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bridge)

with ThreadingHTTPServer(("127.0.0.1", 0), bridge.Handler) as http:
    thread = Thread(target=http.serve_forever, daemon=True)
    thread.start()
    url = f"http://127.0.0.1:{http.server_port}"
    try:
        for asset in ["/", "/app.js", "/scene.js", "/studio.css",
                      "/architecture.js", "/vendor/three.module.js",
                      "/vendor/OrbitControls.js"]:
            with urlopen(url + asset, timeout=5) as response:
                assert response.status == 200
                assert response.headers["Cache-Control"] == "no-store"
                assert response.read()
        query = "?scenario=1&count=100&strategy=Nearest&steps=120&fork=10&alt=Congestion&mask=1&originalMask=0"
        with patch.object(bridge.subprocess, "run", return_value=CompletedProcess([], 0, '[]', '')) as run:
            with urlopen(url + "/api/run" + query, timeout=5) as response:
                assert response.read() == b"[]"
            assert run.call_args.args[0][1:] == ["1", "100", "Nearest", "120", "10", "Congestion", "1", "0"]
        try:
            urlopen(url + "/api/run", timeout=5)
            raise AssertionError("Missing arguments should fail")
        except HTTPError as exc:
            assert exc.code == 400
    finally:
        http.shutdown()
        thread.join()
print("HTTP bridge smoke test passed (engine subprocess mocked).")
