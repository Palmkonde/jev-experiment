import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import type { TestProject } from 'vitest/node';
import { startTokenizerServer } from './tokenizerServer.ts';

declare module 'vitest' {
  interface ProvidedContext {
    tokenizerUrl: string;
  }
}

export default async function setup({ provide }: TestProject) {
  // Only TOKENIZER_PORT is read from .env: the live Jev cases run only with the key exported in the shell.
  const env = resolve(import.meta.dirname, '../../.env');
  const fromFile = existsSync(env) ? parseEnv(readFileSync(env, 'utf8')).TOKENIZER_PORT : undefined;
  const { url, stop } = await startTokenizerServer(process.env.TOKENIZER_PORT ?? fromFile);
  provide('tokenizerUrl', url);
  return stop;
}
