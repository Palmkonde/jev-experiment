"""The WangchanBERTa server: thitiwutsuk/thai-sentiment-wangchanberta over HTTP, on 127.0.0.1 only, on the CPU.

GET /health   -> 200 {"model", "loadMs", "memoryBytes", ...}: the load this server did when it started.
POST /classify {"text": str} -> 200 {"model", "label": "pos" | "neu" | "neg" | "q", "probability"}

The text goes through the checkpoint's own normaliser first. Its repo has no licence, so clone it once:
  git clone https://github.com/thitiwutsuk/Thai-Slang-NLP-Normalize wangchanberta/normaliser
  git -C wangchanberta/normaliser checkout 4ad335adb48730eace42942b4003fe0bb59d2468
  uv run --project wangchanberta wangchanberta/server.py

The port is WANGCHANBERTA_PORT, default 8766.
"""
import hashlib
import json
import os
import resource
import subprocess
import sys
import time
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

import torch
import transformers
from huggingface_hub import hf_hub_download, snapshot_download
# Not used by name: transformers imports these on first use, which would count as load time.
from transformers import CamembertForSequenceClassification, CamembertTokenizer  # noqa: F401

REPO = "thitiwutsuk/thai-sentiment-wangchanberta"
REVISION = "cd22e447a16579d82c0e6c70c905ef487abc22f2"
MODEL = f"{REPO}@{REVISION}"
WEIGHTS_SHA256 = "715596618a845543752b51372995e371a4a6c2bf25d0366ed093c7e618ef3d0e"
NORMALISER = Path(__file__).resolve().parent / "normaliser"
NORMALISER_COMMIT = "4ad335adb48730eace42942b4003fe0bb59d2468"
# The class order and the token limit the checkpoint was trained with (scripts/train_sentiment.py, and its card).
CLASSES = ["pos", "neu", "neg", "q"]
MAX_LENGTH = 64
MAX_BODY_BYTES = 100_000

head = subprocess.run(["git", "-C", NORMALISER, "rev-parse", "HEAD"], capture_output=True, text=True).stdout.strip()
if head != NORMALISER_COMMIT:
    sys.exit(f"The normaliser in {NORMALISER} is not at {NORMALISER_COMMIT}: see this file's docstring")
sys.path.append(str(NORMALISER))
from src.normalize import normalize_thai  # noqa: E402

# Downloads, before the load is timed. No pickle file is fetched.
model_dir = Path(snapshot_download(REPO, revision=REVISION, allow_patterns=["*.json", "model.safetensors"]))
# The normaliser's slang dictionary, which it downloads itself; the snapshot folder names its version.
dictionary = Path(hf_hub_download("hadung1802/mlnorm-resources", "normdict/th.normdict.json", repo_type="dataset"))
with open(model_dir / "model.safetensors", "rb") as weights:
    digest = hashlib.file_digest(weights, "sha256").hexdigest()
if digest != WEIGHTS_SHA256:
    sys.exit(f"{model_dir} holds other weights than {MODEL}: {digest}")

start = time.perf_counter()
tokenizer = transformers.AutoTokenizer.from_pretrained(model_dir)
model = transformers.AutoModelForSequenceClassification.from_pretrained(model_dir, use_safetensors=True, trust_remote_code=False).eval()
normalize_thai("โหลดโมเดล")  # reads its dictionaries
load_ms = (time.perf_counter() - start) * 1000


def classify(text):
    normalized = normalize_thai(text)["normalized_text"]
    tokens = tokenizer(normalized, return_tensors="pt", truncation=True, max_length=MAX_LENGTH)
    with torch.inference_mode():
        probabilities = torch.softmax(model(**tokens).logits[0], dim=-1).tolist()
    best = max(range(len(CLASSES)), key=probabilities.__getitem__)
    return {"model": MODEL, "label": CLASSES[best], "probability": probabilities[best]}


classify("โหลดโมเดล")  # the first pass is slow: not part of any review's time

# Peak memory of this process, which macOS gives in bytes and Linux in KiB.
memory_bytes = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss * (1 if sys.platform == "darwin" else 1024)
HEALTH = {
    "model": MODEL,
    "loadMs": load_ms,
    "memoryBytes": memory_bytes,
    "quantization": str(next(model.parameters()).dtype).removeprefix("torch."),
    "digest": digest,
    "from": MODEL,
    "runtime": f"transformers {transformers.__version__}, torch {torch.__version__}, cpu",
    "normaliser": f"thitiwutsuk/Thai-Slang-NLP-Normalize@{NORMALISER_COMMIT}, MultiLexNorm++ dictionary@{dictionary.parts[-3]}",
    "maxLength": MAX_LENGTH,
}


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
        self.reply(200, HEALTH)

    def do_POST(self):
        if self.path != "/classify":
            return self.reply(404, {"error": "not found"})
        try:
            length = int(self.headers["Content-Length"])
            if not 0 <= length <= MAX_BODY_BYTES:
                raise ValueError
            text = json.loads(self.rfile.read(length))["text"]
            if not isinstance(text, str):
                raise ValueError
        except (KeyError, TypeError, ValueError):
            return self.reply(400, {"error": 'the body must be {"text": string}'})
        self.reply(200, classify(text))

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    server = HTTPServer(("127.0.0.1", int(os.environ.get("WANGCHANBERTA_PORT") or 8766)), Handler)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
