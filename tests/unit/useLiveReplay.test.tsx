import { act, renderHook } from '@testing-library/react';
import { FULL_TIME } from '../../src/live/replay.ts';
import { MS_PER_MINUTE, useLiveReplay } from '../../src/live/useLiveReplay.ts';
import { season } from './fixtures.ts';

const fixtures = season.matches.filter((m) => m.status === 'SCHEDULED');

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('useLiveReplay', () => {
  it('runs 90 minutes, reports full time exactly once, then clears its timer', () => {
    const onFullTime = vi.fn();
    const { result } = renderHook(() => useLiveReplay(fixtures, onFullTime));
    expect(result.current.state.status).toBe('IDLE');
    act(() => result.current.start());
    act(() => vi.advanceTimersByTime(MS_PER_MINUTE * 45));
    expect(result.current.state).toEqual({ status: 'LIVE', minute: 45 });
    act(() => vi.advanceTimersByTime(MS_PER_MINUTE * 60));
    expect(result.current.state.status).toBe('FULL_TIME');
    expect(result.current.minute).toBe(FULL_TIME);
    expect(onFullTime).toHaveBeenCalledTimes(1);
    expect(onFullTime).toHaveBeenCalledWith(result.current.goals);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('ignores a second start and leaves no timer behind on unmount mid-match', () => {
    const onFullTime = vi.fn();
    const { result, unmount } = renderHook(() => useLiveReplay(fixtures, onFullTime));
    act(() => result.current.start());
    act(() => result.current.start());
    act(() => vi.advanceTimersByTime(MS_PER_MINUTE * 10));
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(MS_PER_MINUTE * 200);
    expect(onFullTime).not.toHaveBeenCalled();
  });

  it('uses the latest onFullTime callback without restarting the clock', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { result, rerender } = renderHook(({ cb }) => useLiveReplay(fixtures, cb), { initialProps: { cb: first } });
    act(() => result.current.start());
    act(() => vi.advanceTimersByTime(MS_PER_MINUTE * 30));
    rerender({ cb: second });
    expect(result.current.minute).toBe(30);
    act(() => vi.advanceTimersByTime(MS_PER_MINUTE * 60));
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });
});
