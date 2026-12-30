"""Serve the working tree on loopback, always revalidating the scene modules."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os

class Server(ThreadingHTTPServer):
    # A cold module graph can have dozens of requests in flight.
    request_queue_size = 128

class Preview(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

if __name__ == "__main__":
    os.chdir(Path(__file__).resolve().parents[1])
    print("Open http://127.0.0.1:4175/")
    Server(("127.0.0.1", 4175), Preview).serve_forever()
