import { useEffect, useState } from 'react';
import { SeasonSchema, type Season } from '../domain/schema.ts';

export const SEASON_URL = `${import.meta.env.BASE_URL}data/season.json`;

export type SeasonView =
  | { readonly status: 'LOADING' }
  | { readonly status: 'READY'; readonly season: Season }
  | { readonly status: 'ERROR'; readonly error: string };

export async function fetchSeason(signal: AbortSignal, fetchImpl: typeof fetch = fetch): Promise<Season> {
  const response = await fetchImpl(SEASON_URL, { signal, headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const parsed = SeasonSchema.safeParse(await response.json());
  if (!parsed.success) throw new Error('The season file is not in the expected format.');
  return parsed.data;
}

/** Loads the season once (and on retry); the request is aborted on unmount. */
export function useSeason(fetchImpl?: typeof fetch): { view: SeasonView; retry: () => void } {
  const [view, setView] = useState<SeasonView>({ status: 'LOADING' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetchSeason(controller.signal, fetchImpl).then(
      (season) => setView({ status: 'READY', season }),
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setView({ status: 'ERROR', error: error instanceof Error && !error.message.startsWith('HTTP') ? error.message : 'Could not load the league data. Try again.' });
      },
    );
    return () => controller.abort();
  }, [fetchImpl, attempt]);
  return {
    view,
    retry: () => {
      setView({ status: 'LOADING' });
      setAttempt((n) => n + 1);
    },
  };
}
