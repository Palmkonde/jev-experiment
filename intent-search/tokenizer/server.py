"""The tokenizer server: AttaCut word splitting over HTTP, on 127.0.0.1 only.

GET /health   -> 200 {"tokenizer": "attacut"}, once the model has loaded.
POST /tokenize {"text": str} -> 200 {"words": [str]}

The port is TOKENIZER_PORT, default 8765. src/tokenizerServer.js starts it.
"""
import json
import os
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

# Largest request body read, in bytes: a query is one line of text.
MAX_BODY = 100_000


def exit_when_stdin_closes():
    while os.read(0, 1024):
        pass
    os._exit(0)


# The starter holds the other end of stdin, so this server goes when the starter does, however it ends.
# Started before the model loads, so a stop during the load works too.
if "--exit-on-stdin-close" in sys.argv:
    threading.Thread(target=exit_when_stdin_closes, daemon=True).start()

from pythainlp.tokenize import word_tokenize  # noqa: E402


def words(text):
    return word_tokenize(text, engine="attacut")


class Handler(BaseHTTPRequestHandler):
    def reply(self, status, body):
        data = json.dumps(body, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path != "/health":
            return self.reply(404, {"error": "not found"})
        self.reply(200, {"tokenizer": "attacut"})

    def do_POST(self):
        if self.path != "/tokenize":
            return self.reply(404, {"error": "not found"})
        try:
            length = int(self.headers["Content-Length"])
            if not 0 <= length <= MAX_BODY:
                raise ValueError
            text = json.loads(self.rfile.read(length))["text"]
            if not isinstance(text, str):
                raise ValueError
        except (KeyError, TypeError, ValueError):
            return self.reply(400, {"error": 'the body must be {"text": string}'})
        self.reply(200, {"words": words(text)})

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    words("โหลดโมเดล")  # load AttaCut now: /health must not answer before it is ready
    server = ThreadingHTTPServer(("127.0.0.1", int(os.environ.get("TOKENIZER_PORT") or 8765)), Handler)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
