// Runs once when the server starts: intent.db is rebuilt and the tokenizer server started before the first request.
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') await (await import('./server/api.ts')).backend();
}
