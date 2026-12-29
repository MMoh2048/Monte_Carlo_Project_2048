"""Ouvre le site sur ce PC. Usage : python site/serve.py (Ctrl + C pour arrêter)."""

import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PORT = 8048


class Handler(SimpleHTTPRequestHandler):
    # Sous Windows, le type des fichiers .js peut être mal réglé, et le navigateur les refuse.
    extensions_map = SimpleHTTPRequestHandler.extensions_map | {
        ".js": "text/javascript",
        ".json": "application/json",
        ".woff2": "font/woff2",
    }

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-cache")  # toujours la dernière version du code
        super().end_headers()

    def log_message(self, *args) -> None:
        pass  # pas une ligne par fichier chargé


if __name__ == "__main__":
    handler = partial(Handler, directory=Path(__file__).parent)
    with ThreadingHTTPServer(("127.0.0.1", PORT), handler) as server:
        address = f"http://localhost:{PORT}"
        print(f"Site ouvert sur {address} (Ctrl + C pour arrêter)")
        webbrowser.open(address)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("Arrêté.")
