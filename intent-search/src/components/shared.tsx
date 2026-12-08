import { Fragment } from 'react';
import { CATEGORIES } from '../lib/constants.ts';

export const pct = (x: number) => `${Math.round(x * 100)}%`;
export const km = (x: number) => `${x.toFixed(1)} กม.`;
export const minutes = (x: number) => `${Math.round(x)} นาที`;
export const unwantedLine = (x: number | null | undefined) => x != null && <p className="calc">ไม่เอา {pct(x)}</p>;
export const categoryNames = (keys: string[]) => keys.map((c) => CATEGORIES[c]).join(', ');

export async function getJson<T>(path: string, params: string | Record<string, string | number>): Promise<T> {
  // URLSearchParams writes a number as its text; its type does not say so.
  const res = await fetch(`${path}?${new URLSearchParams(params as Record<string, string>)}`);
  const body = await res.json();
  if (!res.ok) throw new Error(body.error);
  return body;
}

// `pairs` is [[label, { request, response } or null for a call that was not made]].
export function RawPanel({ pairs }: { pairs: [string, { request?: unknown; response?: unknown } | null | undefined][] }) {
  return (
    <details className="raw">
      <summary>Raw request / response</summary>
      {pairs.map(
        ([label, pair]) =>
          pair && (
            <Fragment key={label}>
              <h4>{label} request</h4>
              <pre>{JSON.stringify(pair.request, null, 2)}</pre>
              <h4>{label} response</h4>
              <pre>{JSON.stringify(pair.response, null, 2)}</pre>
            </Fragment>
          ),
      )}
    </details>
  );
}
