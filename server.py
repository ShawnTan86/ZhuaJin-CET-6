"""Serve the ZhuaJin-CET-6 workbook on a stable loopback origin."""
import argparse
import json
import os
import re
import threading
import urllib.error
import urllib.request
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
MEDIA_ROOT = ROOT.parent / "ZhuaJin-CET-6-audio"
SOURCE = "https://cet6.koolearn.com/20230617/873399.html"
CACHE = ROOT / ".local" / "2023-06-1.source"
CACHE_LOCK = threading.Lock()
ASSETS = {
    "/": ("index.html", "text/html"),
    "/root-cards.html": ("root-cards.html", "text/html"),
    "/root-cards.js": ("root-cards.js", "text/javascript"),
    "/index.html": ("index.html", "text/html"),
    "/listening.html": ("listening.html", "text/html"),
    "/listening.css": ("listening.css", "text/css"),
    "/style.css": ("style.css", "text/css"),
    **{"/" + f: (f, "text/javascript") for f in
       ("app.js", "glosses.js", "vocabulary.js", "interactions.js", "paper-import.js", "library.js", "bank.js", "archive.js", "listening-bank.js", "listening-collection.js", "listening-archive.js", "listening.js", "listening-session.js", "listening-controls.js")},
}


def source_bytes(download):
    with CACHE_LOCK:
        if CACHE.is_file():
            return CACHE.read_bytes()
        if not download:
            return None
        request = urllib.request.Request(SOURCE, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(request, timeout=20) as response:
            data = response.read(4_000_001)
        if len(data) > 4_000_000 or b"Section C" not in data:
            raise ValueError("Source did not contain the reading paper")
        CACHE.parent.mkdir(exist_ok=True)
        tmp = CACHE.with_suffix(".tmp")
        tmp.write_bytes(data)
        os.replace(tmp, CACHE)
        return data


MEDIA_PATH = re.compile(r"/audio/cet6-20[12]\d-\d{2}-[a-z0-9-]+\.(?:mp3|m4a|ogg|wav)")
MEDIA_TYPES = {".mp3":"audio/mpeg", ".m4a":"audio/mp4", ".ogg":"audio/ogg", ".wav":"audio/wav"}


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        path = self.path.split("?", 1)[0]
        try:
            if MEDIA_PATH.fullmatch(path):
                self.media(path)
            elif path == "/api/media-index.js":
                installed = [p.relative_to(MEDIA_ROOT).as_posix()
                             for subdir in ("audio", "listening-papers")
                             for p in (MEDIA_ROOT / subdir).glob("cet6-*") if p.is_file()]
                script = "window.CET6_MEDIA = " + json.dumps(sorted(installed)) + ";"
                self.reply(script.encode(), "text/javascript")
            elif path == "/api/identity":
                self.reply(b'{"app":"zhuajin-cet6-v1"}', "application/json")
            elif path in ("/api/paper-source", "/api/paper-cached"):
                data = source_bytes(path.endswith("source"))
                if data is None:
                    self.reply(b"", "text/plain", 204)
                else:
                    self.reply(data, "text/plain")
            elif re.fullmatch(r"/listening-papers/cet6-20\d{2}-\d{2}-[a-z0-9-]+\.pdf", path):
                document = MEDIA_ROOT / path.lstrip("/")
                if document.is_file():
                    self.reply(document.read_bytes(), "application/pdf")
                else:
                    self.send_error(404)
            elif path in ASSETS:
                name, kind = ASSETS[path]
                self.reply((ROOT / name).read_bytes(), kind)
            else:
                self.send_error(404)
        except (OSError, ValueError) as err:
            self.send_error(502, type(err).__name__)

    def do_HEAD(self):
        path = self.path.split("?", 1)[0]
        if MEDIA_PATH.fullmatch(path):
            self.media(path, head=True)
        else:
            self.send_error(404)

    def media(self, request_path, head=False):
        path = MEDIA_ROOT / request_path.lstrip("/")
        if not path.is_file():
            self.send_error(404)
            return
        with path.open("rb") as f:
            size = os.fstat(f.fileno()).st_size
            start, end = 0, size - 1
            requested = self.headers.get("Range")
            if requested:
                m = re.fullmatch(r"bytes=(\d*)-(\d*)", requested.strip())
                if m and any(m.groups()):
                    a, b = m.groups()
                    start = int(a) if a else max(0, size - int(b))
                    end = min(int(b), end) if a and b else end
                else:
                    start = size
                if start > end:
                    self.send_response(416)
                    self.send_header("Content-Range", f"bytes */{size}")
                    self.end_headers()
                    return
            self.send_response(206 if requested else 200)
            self.send_header("Content-Type", MEDIA_TYPES[path.suffix])
            self.send_header("Accept-Ranges", "bytes")
            self.send_header("Content-Length", str(end - start + 1))
            if requested:
                self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
            self.end_headers()
            if head:
                return
            f.seek(start)
            remaining = end - start + 1
            try:
                while remaining:
                    chunk = f.read(min(65536, remaining))
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    remaining -= len(chunk)
            except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
                pass  # Browsers cancel the previous range request when seeking.

    def reply(self, data, kind, status=200):
        self.send_response(status)
        self.send_header("Content-Type", kind if kind == "application/pdf" else kind + "; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy", "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; img-src 'none'")
        self.end_headers()
        self.wfile.write(data)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--no-browser", action="store_true")
    parser.add_argument("--port", type=int, default=8767)
    options = parser.parse_args()
    url = f"http://127.0.0.1:{options.port}/"
    try:
        server = ThreadingHTTPServer(("127.0.0.1", options.port), Handler)
    except OSError:
        with urllib.request.urlopen(url + "api/identity", timeout=2) as response:
            identity = json.load(response)
            if identity.get("app") in ("cet6-reading-v1","cet6-reading-listening-v2","cet6-reading-listening-v3"):
                raise SystemExit("请关闭之前启动的旧版服务窗口，再双击启动.cmd。")
            if identity != {"app": "zhuajin-cet6-v1"}:
                raise SystemExit("本机端口已被其他程序占用。请关闭占用的程序后重试。")
        if not options.no_browser:
            webbrowser.open(url)
        return
    print(url, flush=True)
    if not options.no_browser:
        webbrowser.open(url)
    with server:
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
