// File helpers of the offline jobs and the report page.
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

export const parseJsonl = <T = any>(text: string): T[] => text.trim().split('\n').map((line) => JSON.parse(line));

// All written aside first and then renamed: an interrupt must not leave half a file.
export function writeWhole(files: [URL, string][]) {
  for (const [url, body] of files) writeFileSync(new URL(`${url}.tmp`), body);
  for (const [url] of files) renameSync(new URL(`${url}.tmp`), url);
}

// A file of the app, by its path from intent-search, for the report pages.
export const readApp = (file: string) => readFileSync(resolve(/*turbopackIgnore: true*/ process.cwd(), file), 'utf8');
