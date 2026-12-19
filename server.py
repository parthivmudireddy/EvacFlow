from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import subprocess, json, os, sys, webbrowser
from urllib.parse import urlparse, parse_qs

ROOT = Path(__file__).resolve().parent
EXE = ROOT / ("engine.exe" if os.name == "nt" else "engine")


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(ROOT / "web"), **kw)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self):
        u = urlparse(self.path)
        if u.path != "/api/run":
            return super().do_GET()
        try:
            q = parse_qs(u.query)
            args = [
                q[k][0]
                for k in [
                    "scenario",
                    "count",
                    "strategy",
                    "steps",
                    "fork",
                    "alt",
                    "mask",
                    "originalMask",
                ]
            ]
            r = subprocess.run(
                [str(EXE), *args],
                capture_output=True,
                text=True,
                timeout=120,
                check=True,
            )
            data = r.stdout.encode()
            json.loads(data)
            status = 200
        except Exception as e:
            data = json.dumps({"error": str(e)}).encode()
            status = 400
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


if __name__ == "__main__":
    if not EXE.exists():
        sys.exit("Compile engine first: ghc -O2 src/Main.hs -o engine")
    url = "http://127.0.0.1:8770"
    with ThreadingHTTPServer(("127.0.0.1", 8770), Handler) as server:
        print("EvacFlow Final: " + url, flush=True)
        if "--open" in sys.argv:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("EvacFlow stopped.")
