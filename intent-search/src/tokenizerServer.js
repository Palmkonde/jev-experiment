// Starts the tokenizer server (tokenizer/server.py), or reuses one already running. Node only: the dev server plugin
// and Vitest's global setup call it.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { TOKENIZER_PORT, tokenizerAddress } from './constants.js';

const PROJECT = fileURLToPath(new URL('../tokenizer', import.meta.url));
const START_TIMEOUT_MS = 60_000;
const SETUP = 'Setup: install uv, then run `uv sync` in intent-search/tokenizer.';

// 'ours' when the tokenizer server answers /health, 'free' when nothing listens, 'held' for anything else.
async function probe(url) {
  try {
    const res = await fetch(`${url}/health`, { signal: AbortSignal.timeout(2000) });
    const body = await res.json();
    return res.ok && body?.tokenizer === 'attacut' ? 'ours' : 'held';
  } catch (err) {
    return err.cause?.code === 'ECONNREFUSED' ? 'free' : 'held';
  }
}

// Returns { url, stop }. stop() ends a server this call started and leaves a reused one running.
// A started server also ends by itself when this process does, because it exits when its stdin closes.
// shortcut: whoever reused a server loses it when its starter ends (a dev server opened during a test run must then be
// restarted); share ownership if that starts to happen.
export async function startTokenizerServer(port) {
  port ||= TOKENIZER_PORT;
  if (!/^\d+$/.test(port) || port < 1 || port > 65535) {
    throw new Error(`TOKENIZER_PORT must be a port number from 1 to 65535, got "${port}": fix it in intent-search/.env or the environment.`);
  }
  const url = tokenizerAddress(port);
  const found = await probe(url);
  if (found === 'ours') return { url, stop: async () => {} };
  if (found === 'held') {
    throw new Error(`Port ${port} is held by something that is not the tokenizer server: free it, or set TOKENIZER_PORT in intent-search/.env. ${SETUP}`);
  }

  const child = spawn('uv', ['run', '--locked', '--project', PROJECT, 'python', `${PROJECT}/server.py`, '--exit-on-stdin-close'], {
    env: { ...process.env, TOKENIZER_PORT: String(port) },
    stdio: ['pipe', 'ignore', 'inherit'],
  });
  let ended = null;
  const exited = new Promise((done) => {
    child.on('error', (err) => done((ended = err.message))); // uv itself is missing
    child.on('exit', (code, signal) => done((ended = `it exited with ${signal ?? `code ${code}`}`)));
  });
  const stop = async () => {
    child.ref();
    child.stdin.end();
    child.kill(); // uv forwards this; it also ends a uv still installing packages, where nothing reads stdin yet
    await exited;
  };

  const deadline = Date.now() + START_TIMEOUT_MS;
  while (!ended && Date.now() < deadline) {
    if ((await probe(url)) === 'ours') {
      // The running server must not keep this process alive.
      child.unref();
      child.stdin.unref();
      return { url, stop };
    }
    await sleep(200);
  }
  const why = ended ?? `no answer within ${START_TIMEOUT_MS / 1000} s`;
  await stop();
  // Started together, the dev server and a test run both find the port free; the loser's child exits on "address in use".
  if ((await probe(url)) === 'ours') return { url, stop: async () => {} };
  throw new Error(`The tokenizer server did not start on port ${port}: ${why}. ${SETUP}`);
}
