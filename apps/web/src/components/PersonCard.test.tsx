import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Person } from '@wongsorn-labs/atlas-lineage-shared';
import { api } from '../api/client';
import { PersonCard } from './PersonCard';

vi.mock('../contexts/TreeContext', () => ({ useTree: () => ({ currentTreeId: 1 }) }));

const person = (id: number, nickname: string) => ({ id, nickname, name: nickname, treeId: 1, gender: null, photo: null, attributes: {} }) as unknown as Person;
const ball = person(1, 'Ball');
const nueng = person(2, 'Nueng');

afterEach(() => vi.restoreAllMocks());

describe('PersonCard', () => {
  it('saves the chosen person as the parent, not the person on the card', async () => {
    vi.spyOn(api.persons, 'list').mockResolvedValue([ball, nueng]);
    const create = vi.spyOn(api.relationships, 'create').mockResolvedValue({} as never);
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <PersonCard person={ball} onSelect={vi.fn()} />
      </QueryClientProvider>,
    );
    await userEvent.click(screen.getByTestId('add-relationship-button'));
    await userEvent.click(await screen.findByRole('option', { name: 'Nueng' }));
    await userEvent.click(screen.getByRole('option', { name: 'Parent' }));
    await userEvent.click(screen.getByRole('button', { name: /^add relationship$/i }));
    // A row's type is personId's role toward relatedPersonId.
    await waitFor(() => expect(create).toHaveBeenCalledWith({ personId: 2, relatedPersonId: 1, type: 'parent', side: null }, 1));
  });
});
