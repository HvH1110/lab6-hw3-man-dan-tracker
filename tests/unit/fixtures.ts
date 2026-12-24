import { readFileSync } from 'node:fs';
import { SeasonSchema, type Season } from '../../src/domain/schema.ts';

export const seasonJson: unknown = JSON.parse(readFileSync('public/data/season.json', 'utf8'));
export const season: Season = SeasonSchema.parse(seasonJson);

export function fetchReturning(body: unknown, status = 200): typeof fetch {
  return (async () => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })) as typeof fetch;
}
