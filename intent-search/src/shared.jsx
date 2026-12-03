import { Fragment } from 'react';
import { CATEGORIES } from './constants.js';

export const pct = (x) => `${Math.round(x * 100)}%`;
export const km = (x) => `${x.toFixed(1)} กม.`;
export const minutes = (x) => `${Math.round(x)} นาที`;
export const unwantedLine = (x) => x != null && <p className="calc">ไม่เอา {pct(x)}</p>;
export const categoryNames = (keys) => keys.map((c) => CATEGORIES[c]).join(', ');

export async function getJson(path, params) {
  const res = await fetch(`${path}?${new URLSearchParams(params)}`);
  const body = await res.json();
  if (!res.ok) throw new Error(body.error);
  return body;
}

// `pairs` is [[label, { request, response } or null for a call that was not made]].
export function RawPanel({ pairs }) {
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
