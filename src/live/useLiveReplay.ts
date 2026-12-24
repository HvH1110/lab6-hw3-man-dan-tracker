import { useEffect, useEffectEvent, useMemo, useState } from 'react';
import type { Match } from '../domain/schema.ts';
import { FULL_TIME, scriptGoals, type GoalEvent } from './replay.ts';

export type ReplayState =
  | { readonly status: 'IDLE' }
  | { readonly status: 'LIVE'; readonly minute: number }
  | { readonly status: 'FULL_TIME' };

export const MS_PER_MINUTE = 80;

/**
 * Replays the next matchday minute by minute. The interval lives in an effect and is cleared in its cleanup
 * (full time or unmount), so no timer outlives the component. The timer callback advances the clock and reports
 * full time itself: no setState-in-effect cascade. `onFullTime` is an effect event (always the latest callback,
 * never a dependency that would restart the timer).
 */
export function useLiveReplay(scheduled: readonly Match[], onFullTime: (goals: GoalEvent[]) => void) {
  const goals = useMemo(() => scheduled.flatMap(scriptGoals).sort((a, b) => a.minute - b.minute), [scheduled]);
  const [state, setState] = useState<ReplayState>({ status: 'IDLE' });
  const running = state.status === 'LIVE';
  const reportFullTime = useEffectEvent((all: GoalEvent[]) => onFullTime(all));

  useEffect(() => {
    if (!running) return undefined;
    let minute = 0;
    const timer = setInterval(() => {
      minute += 1;
      if (minute >= FULL_TIME) {
        clearInterval(timer);
        setState({ status: 'FULL_TIME' });
        reportFullTime(goals);
      } else {
        setState({ status: 'LIVE', minute });
      }
    }, MS_PER_MINUTE);
    return () => clearInterval(timer);
  }, [running, goals]);

  const minute = state.status === 'LIVE' ? state.minute : state.status === 'FULL_TIME' ? FULL_TIME : 0;
  return {
    state,
    minute,
    goals,
    start: () => setState((prev) => (prev.status === 'IDLE' ? { status: 'LIVE', minute: 0 } : prev)),
  };
}
