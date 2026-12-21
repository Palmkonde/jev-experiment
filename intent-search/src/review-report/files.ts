// File helpers of the offline jobs and the report page.
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { HandLabels } from '../lib/types.ts';

export const parseJsonl = <T = any>(text: string): T[] => text.trim().split('\n').map((line) => JSON.parse(line));

// All written aside first and then renamed: an interrupt must not leave half a file.
export function writeWhole(files: [URL, string][]) {
  for (const [url, body] of files) writeFileSync(new URL(`${url}.tmp`), body);
  for (const [url] of files) renameSync(new URL(`${url}.tmp`), url);
}

// A file of the app, by its path from intent-search, for the report pages.
const appPath = (file: string) => resolve(/*turbopackIgnore: true*/ process.cwd(), file);
export const readApp = (file: string) => readFileSync(appPath(file), 'utf8');
export const jsonlApp = <T,>(file: string) => parseJsonl<T>(readApp(file));
export const existsApp = (file: string) => existsSync(appPath(file));
export const jsonApp = <T,>(file: string): T => JSON.parse(readApp(file));
// The person writes this file by hand: none until they have started.
export const handLabels = (): HandLabels => {
  const file = 'seed/review-hand-labels.json';
  return existsSync(appPath(file)) ? jsonApp(file) : {};
};
