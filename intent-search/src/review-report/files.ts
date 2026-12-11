// File helpers of the offline jobs and the report page.
import { renameSync, writeFileSync } from 'node:fs';

export const parseJsonl = <T = any>(text: string): T[] => text.trim().split('\n').map((line) => JSON.parse(line));

// All written aside first and then renamed: an interrupt must not leave half a file.
export function writeWhole(files: [URL, string][]) {
  for (const [url, body] of files) writeFileSync(new URL(`${url}.tmp`), body);
  for (const [url] of files) renameSync(new URL(`${url}.tmp`), url);
}
