// What the API routes share: intent.db and the tokenizer server, made once per server process, and the JSON replies.
import { resolve } from 'node:path';
import { rebuildDb } from './db.ts';
import { startTokenizerServer } from './tokenizerServer.ts';

async function start() {
  const { url: tokenizerUrl } = await startTokenizerServer(process.env.TOKENIZER_PORT);
  return { db: rebuildDb(resolve(process.cwd(), 'intent.db')), tokenizerUrl };
}

// On globalThis: a module reload in development must not rebuild intent.db under a request.
const shared = globalThis as typeof globalThis & { intentSearch?: ReturnType<typeof start> };
export const backend = () => (shared.intentSearch ??= start());

type Backend = Awaited<ReturnType<typeof start>>;

// A GET handler that answers with what `handle` returns, as JSON, or 500 with { error } when it throws.
export const route = (handle: (params: URLSearchParams, backend: Backend) => unknown) => async (request: Request) => {
  let status = 200;
  let body: unknown;
  try {
    body = await handle(new URL(request.url).searchParams, await backend());
  } catch (err) {
    status = 500;
    body = { error: (err as Error).message };
  }
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};
