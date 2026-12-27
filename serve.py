"""Serve the working tree on loopback, always revalidating the scene modules."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os

class Preview(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

if __name__ == "__main__":
    os.chdir(Path(__file__).resolve().parent)
    print("Open http://127.0.0.1:4175/")
    ThreadingHTTPServer(("127.0.0.1", 4175), Preview).serve_forever()
