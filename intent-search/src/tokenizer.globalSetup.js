import { resolve } from 'node:path';
import { loadEnv } from 'vite';
import { startTokenizerServer } from './tokenizerServer.js';

export default async function setup({ provide }) {
  const { TOKENIZER_PORT } = loadEnv('test', resolve(import.meta.dirname, '..'), '');
  const { url, stop } = await startTokenizerServer(TOKENIZER_PORT);
  provide('tokenizerUrl', url);
  return stop;
}
