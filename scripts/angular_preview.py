"""Local Angular test server. Never forward API requests to a real backend."""
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import threading
from urllib.parse import urlsplit

REPO = Path(__file__).resolve().parents[1]
ROOT = REPO / "build/angular-app/browser"
HEADERS = (REPO / "public/_headers").read_text(encoding="utf8").split("\n\n")[0].splitlines()[1:]


class Preview(SimpleHTTPRequestHandler):
    def end_headers(self):
        for line in HEADERS:
            key, value = line.strip().split(":", 1)
            self.send_header(key, value.strip())
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == "/api/account/v1/status":
            body = b'{"configured":false,"account":null}'
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        target = Path(self.translate_path(path))
        if path == "/api" or path.startswith("/api/") or not target.resolve().is_relative_to(ROOT):
            self.send_error(404)
            return
        if not target.exists() and "text/html" in self.headers.get("Accept", "") and not target.suffix:
            self.path = "/index.html"
        try:
            super().do_GET()
        except (BrokenPipeError, ConnectionResetError):
            # A navigation can cancel in-flight catalog requests.
            pass

    def log_message(self, *args):
        pass


@contextmanager
def preview():
    if not (ROOT / "index.html").is_file():
        raise SystemExit("Build Angular first")
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Preview, directory=str(ROOT))) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            yield "http://127.0.0.1:" + str(server.server_port)
        finally:
            server.shutdown()
