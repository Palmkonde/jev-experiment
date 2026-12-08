import { spawn } from 'node:child_process';
import type { Socket } from 'node:net';
import { resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { TOKENIZER_PORT, tokenizerAddress } from '../lib/constants.ts';

const PROJECT = resolve(process.cwd(), 'tokenizer');
const START_TIMEOUT_MS = 60_000;
const SETUP = 'Setup: install uv, then run `uv sync` in intent-search/tokenizer.';

async function probe(url: string) {
  try {
    const res = await fetch(`${url}/health`, { signal: AbortSignal.timeout(2000) });
    const body = await res.json();
    return res.ok && body?.tokenizer === 'attacut' ? 'ours' : 'held';
  } catch (err) {
    return (err as { cause?: { code?: string } }).cause?.code === 'ECONNREFUSED' ? 'free' : 'held';
  }
}

export async function startTokenizerServer(given?: string | number) {
  const port = String(given || TOKENIZER_PORT);
  if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535) {
    throw new Error(`TOKENIZER_PORT must be a port number from 1 to 65535, got "${port}": fix it in intent-search/.env or the environment.`);
  }
  const url = tokenizerAddress(port);
  const found = await probe(url);
  if (found === 'ours') return { url, stop: async () => {} };
  if (found === 'held') {
    throw new Error(`Port ${port} is held by something that is not the tokenizer server: free it, or set TOKENIZER_PORT in intent-search/.env. ${SETUP}`);
  }

  const child = spawn('uv', ['run', '--locked', '--project', PROJECT, 'python', `${PROJECT}/server.py`, '--exit-on-stdin-close'], {
    env: { ...process.env, TOKENIZER_PORT: port },
    stdio: ['pipe', 'ignore', 'inherit'],
  });
  let ended: string | null = null;
  const exited = new Promise<string>((done) => {
    child.on('error', (err) => done((ended = err.message)));
    child.on('exit', (code, signal) => done((ended = `it exited with ${signal ?? `code ${code}`}`)));
  });
  const stop = async () => {
    child.ref();
    child.stdin!.end();
    child.kill(); // uv forwards this; it also ends a uv still installing packages, where nothing reads stdin yet
    await exited;
  };

  const deadline = Date.now() + START_TIMEOUT_MS;
  while (!ended && Date.now() < deadline) {
    if ((await probe(url)) === 'ours') {
      child.unref();
      (child.stdin as Socket).unref();
      return { url, stop };
    }
    await sleep(200);
  }
  const why = ended ?? `no answer within ${START_TIMEOUT_MS / 1000} s`;
  await stop();
  if ((await probe(url)) === 'ours') return { url, stop: async () => {} };
  throw new Error(`The tokenizer server did not start on port ${port}: ${why}. ${SETUP}`);
}
