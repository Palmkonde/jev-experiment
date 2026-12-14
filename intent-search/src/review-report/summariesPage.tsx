// The summary report at /review-sentiment/summaries: each restaurant's reviews beside the two no-model floors. Saved files only: no Python, no model.
import { existsSync } from 'node:fs';
import type { HandLabels } from '../lib/types.ts';
import { parseJsonl, readApp } from './files.ts';
import { textsHash } from './labeller.ts';
import { templateBullets, type AspectLabels } from './mainPoints.ts';

type Review = { id: string; restaurant_id: string; stars: number; text: string; posted_on: string };
type Extractive = { textsHash: string; restaurants: Record<string, string[]> };

const jsonl = <T,>(file: string) => parseJsonl<T>(readApp(file));
const json = <T,>(file: string): T => JSON.parse(readApp(file));

// The saved sentences by restaurant id. Throws when they were made from other review texts.
export function extractiveSentences(saved: Extractive, reviews: { id: string; text: string }[]) {
  if (saved.textsHash !== textsHash(reviews)) {
    throw new Error('extractive.json is stale. Re-run: uv run --project review-sentiment review-sentiment/extractive.py');
  }
  return saved.restaurants;
}

export function SummariesPage() {
  const reviews = jsonl<Review>('seed/reviews.jsonl');
  const restaurants = jsonl<{ id: string; name: string }>('seed/restaurants.jsonl');
  const extractive = extractiveSentences(json<Extractive>('review-sentiment/extractive.json'), reviews);
  // The labels the restaurant page shows: a hand label in place of Jev's. Never the answer key.
  const hand: HandLabels = existsSync('seed/review-hand-labels.json') ? json('seed/review-hand-labels.json') : {};
  const shown = new Map(
    json<{ labels: ({ review_id: string } & AspectLabels)[] }>('seed/review-labels.json').labels.map((r) => [r.review_id, { ...r, ...hand[r.review_id] } as AspectLabels]),
  );

  return (
    <main lang="en">
      <header>
        <h1>Review summaries</h1>
        <p>
          Two summaries of each restaurant’s reviews made with no model, for the model summaries to beat. The reviews are invented. No model summary
          has been written yet.
        </p>
        <ul>
          <li>
            <strong>Template floor:</strong> one bullet for each aspect that 3 or more reviews mention, worded from the polarity two thirds of them share.
            It reads the labels the restaurant page shows (Jev’s, or the hand label), never the answer key.
          </li>
          <li>
            <strong>Extractive floor:</strong> the 3 pieces of the reviews that PyThaiNLP scores highest by word frequency. PyThaiNLP splits at spaces
            and line breaks, so a piece is often one phrase, not a whole sentence.
          </li>
        </ul>
        <p>
          Summaries are judged by the <strong>Main points</strong> they cover, worked out from the answer key before any summary was written (the same
          3-mentions and two-thirds rule). This method is the researcher’s idea, not a published one.
        </p>
      </header>

      {restaurants.map(({ id, name }) => {
        const own = reviews.filter((r) => r.restaurant_id === id).sort((a, b) => b.posted_on.localeCompare(a.posted_on) || a.id.localeCompare(b.id));
        return (
          <section key={id} className="card">
            <h2 lang="th">{name}</h2>
            <div className="floors">
              <div>
                <h3>{own.length} reviews, newest first</h3>
                <ul lang="th">
                  {own.map((r) => <li key={r.id}>{r.stars} ★ {r.text}</li>)}
                </ul>
              </div>
              <Summary title="Template floor" bullets={templateBullets(own.map((r) => shown.get(r.id)!))} />
              <Summary title="Extractive floor" bullets={extractive[id]!} />
            </div>
          </section>
        );
      })}
    </main>
  );
}

function Summary({ title, bullets }: { title: string; bullets: string[] }) {
  return (
    <div>
      <h3>{title}</h3>
      <ul lang="th">
        {bullets.map((b, i) => <li key={i}>{b}</li>)}
      </ul>
    </div>
  );
}
