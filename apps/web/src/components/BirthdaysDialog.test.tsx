import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import type { TimelinePerson } from '@wongsorn-labs/atlas-lineage-shared';
import '../i18n';
import { server } from '../test/mocks/server';
import { BirthdaysDialog } from './BirthdaysDialog';

const now = new Date();
const person = (id: number, nickname: string, daysAway: number | null): TimelinePerson => {
  const date = daysAway == null ? null : new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysAway);
  return {
    id, nickname, name: nickname, photo: null, birthYear: null,
    birthMonth: date && date.getMonth() + 1, birthDay: date && date.getDate(),
    deathYear: null, deathMonth: null, deathDay: null, familyName: 'Jaidee', isContact: false,
  } as TimelinePerson;
};

function renderDialog(people: TimelinePerson[], onSelectPerson = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><BirthdaysDialog people={people} onSelectPerson={onSelectPerson} /></QueryClientProvider>);
  return onSelectPerson;
}

describe('BirthdaysDialog', () => {
  it('counts birthdays within a week and lists the soonest first', async () => {
    server.use(http.get('/api/calendar/feed', () => HttpResponse.json({ feed: null })));
    const onSelect = renderDialog([person(1, 'Later', 30), person(2, 'Now', 0), person(3, 'Soon', 1), person(4, 'Unknown', null)]);
    await userEvent.click(screen.getByRole('button', { name: 'Birthdays, 2 in the next 7 days' }));
    const rows = within(screen.getByTestId('birthdays-list')).getAllByRole('button');
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringMatching(/Now.*Today/), expect.stringMatching(/Soon.*Tomorrow/), expect.stringMatching(/Later.*In 30 days/),
    ]);
    expect(screen.getByText(/1 person has no day/)).toBeInTheDocument();
    await userEvent.click(rows[1]);
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 3 }));
  });

  it('makes the calendar link, changes the reminder and turns it off', async () => {
    const saved: unknown[] = [];
    server.use(
      http.get('/api/calendar/feed', () => HttpResponse.json({ feed: null })),
      http.put('/api/calendar/feed', async ({ request }) => {
        const body = (await request.json()) as object;
        saved.push(body);
        return HttpResponse.json({ feed: { token: 'secret', ...body } });
      }),
      http.delete('/api/calendar/feed', () => new HttpResponse(null, { status: 204 })),
    );
    renderDialog([]);
    await userEvent.click(screen.getByTestId('birthdays-button'));
    await userEvent.click(await screen.findByTestId('calendar-connect'));
    expect(await screen.findByTestId('calendar-link')).toHaveValue(`${window.location.origin}/api/calendar/birthdays/secret.ics`);
    expect(screen.getByTestId('calendar-apple')).toHaveAttribute('href', expect.stringMatching(/^webcal:/));

    await userEvent.click(screen.getByTestId('calendar-remind-days'));
    await userEvent.click(await screen.findByRole('option', { name: /1 week before/ }));
    await waitFor(() => expect(saved).toEqual([
      { remindDaysBefore: 3, language: 'en' }, { remindDaysBefore: 7, language: 'en' },
    ]));

    await userEvent.click(screen.getByRole('button', { name: 'Turn off' }));
    await userEvent.click(within(screen.getByRole('dialog', { name: /Turn off the calendar link/ })).getByRole('button', { name: 'Turn off' }));
    expect(await screen.findByTestId('calendar-connect')).toBeInTheDocument();
  });
});
