import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App } from '../../src/App.tsx';
import { losingStreak } from '../../src/domain/engine.ts';
import { fetchReturning, season, seasonJson } from './fixtures.ts';

async function renderReady() {
  render(<App fetchImpl={fetchReturning(seasonJson)} />);
  return screen.findByTestId('streak-count');
}

describe('dashboard', () => {
  it('shows the current losing streak, the position and the 2nd-from-bottom badge', async () => {
    const count = await renderReady();
    expect(count.textContent).toBe(String(losingStreak(season.matches, 'man-dan').current));
    expect(screen.getByText('11 of 12')).toBeDefined();
    expect(screen.getByText('2nd from bottom')).toBeDefined();
    const form = screen.getByRole('list', { name: 'Recent form, newest first' });
    expect(within(form).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['LLoss', 'LLoss', 'LLoss', 'LLoss', 'LLoss']);
  });

  it('renders an accessible standings table with the tracked club and the relegation zone', async () => {
    await renderReady();
    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('row')).toHaveLength(13); // header + 12 clubs
    const manDan = within(table).getByRole('rowheader', { name: /Man Dan FC/ });
    expect(manDan.textContent).toContain('(relegation zone)');
    expect(within(table).getAllByText('(relegation zone)', { exact: false })).toHaveLength(2);
  });

  it('time-travels to an earlier matchday', async () => {
    await renderReady();
    fireEvent.change(screen.getByLabelText('After matchday'), { target: { value: '4' } });
    expect(screen.getByTestId('streak-count').textContent).toBe('0'); // W D L D
    expect(screen.queryByText('2nd from bottom')).toBeNull();
    // only reactions up to matchday 4 are shown
    const fans = screen.getByRole('region', { name: 'Fan reactions' });
    expect(within(fans).getAllByRole('article')).toHaveLength(1);
  });

  it('shows the next matchday fixtures before the replay starts', async () => {
    await renderReady();
    const live = screen.getByRole('region', { name: /Matchday 11/ });
    expect(within(live).getAllByRole('listitem')).toHaveLength(6);
    expect(within(live).getByRole('button', { name: 'Replay matchday live' })).toBeDefined();
  });

  it('shows a retryable error when the data cannot be loaded', async () => {
    let calls = 0;
    const flaky: typeof fetch = async (...args) => {
      calls += 1;
      return calls === 1 ? new Response('nope', { status: 503 }) : fetchReturning(seasonJson)(...args);
    };
    render(<App fetchImpl={flaky} />);
    expect((await screen.findByRole('alert')).textContent).toContain('Could not load the league data');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.getByTestId('streak-count')).toBeDefined());
  });

  it('rejects a season file that does not match the schema', async () => {
    render(<App fetchImpl={fetchReturning({ ...season, focusClubId: 'nobody' })} />);
    expect((await screen.findByRole('alert')).textContent).toContain('not in the expected format');
  });
});
