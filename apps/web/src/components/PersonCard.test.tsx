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

const setup = (props: { readOnly?: boolean } = {}) => {
  vi.spyOn(api.persons, 'list').mockResolvedValue([ball, nueng]);
  vi.spyOn(api.relationships, 'byPerson').mockResolvedValue([
    { id: 7, treeId: 1, personId: 2, relatedPersonId: 1, type: 'parent', side: null, createdAt: '' },
  ]);
  const onSelect = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PersonCard person={ball} onSelect={onSelect} {...props} />
    </QueryClientProvider>,
  );
  return onSelect;
};

afterEach(() => vi.restoreAllMocks());

describe('PersonCard', () => {
  it('opens a relative from their row, and closes from the header', async () => {
    const onSelect = setup();
    await userEvent.click(await screen.findByRole('button', { name: /Nueng Parent/ }));
    expect(onSelect).toHaveBeenLastCalledWith(nueng);
    await userEvent.click(screen.getByRole('button', { name: 'Close card' }));
    expect(onSelect).toHaveBeenLastCalledWith(null);
  });

  it('keeps every delete action behind the more menu', async () => {
    setup();
    await screen.findByTestId('relationship-badge');
    expect(screen.queryByTestId('delete-person-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('delete-relationship-button')).not.toBeInTheDocument();

    await userEvent.click(screen.getByTestId('person-more-button'));
    await userEvent.click(await screen.findByTestId('remove-relationships-item'));
    await userEvent.click(await screen.findByTestId('delete-relationship-button'));
    expect(await screen.findByText('Remove this relationship?')).toBeInTheDocument();
  });

  it('asks before deleting the person', async () => {
    const remove = vi.spyOn(api.persons, 'delete').mockResolvedValue(undefined as never);
    setup();
    await userEvent.click(screen.getByTestId('person-more-button'));
    await userEvent.click(await screen.findByTestId('delete-person-button'));
    expect(remove).not.toHaveBeenCalled();
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(remove).toHaveBeenCalledWith(1, 1));
  });

  it('adds a group the person is known through from the card', async () => {
    const create = vi.spyOn(api.periods, 'create').mockResolvedValue({} as never);
    setup();
    await userEvent.click(screen.getByTestId('add-known-button'));
    expect(screen.getByRole('heading', { name: 'How do you know Ball?' })).toBeInTheDocument();
    expect(screen.queryByTestId('period-person')).not.toBeInTheDocument();
    await userEvent.type(screen.getByTestId('period-group'), 'Running club');
    await userEvent.type(screen.getByTestId('period-from'), '2018');
    await userEvent.click(screen.getByRole('button', { name: 'Save period' }));
    await waitFor(() => expect(create).toHaveBeenCalledWith({ treeId: 1, personId: 1, groupName: 'Running club', fromYear: 2018, toYear: null }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('shows no editing actions when read-only', async () => {
    setup({ readOnly: true });
    await screen.findByTestId('relationship-badge');
    for (const id of ['person-more-button', 'edit-person-button', 'add-relationship-button', 'add-known-button']) {
      expect(screen.queryByTestId(id)).not.toBeInTheDocument();
    }
  });

  it('saves the chosen person as the parent, not the person on the card', async () => {
    const create = vi.spyOn(api.relationships, 'create').mockResolvedValue({} as never);
    setup();
    await userEvent.click(screen.getByTestId('add-relationship-button'));
    await userEvent.click(await screen.findByRole('option', { name: 'Nueng' }));
    await userEvent.click(screen.getByRole('option', { name: 'Parent' }));
    await userEvent.click(screen.getByRole('button', { name: /^add relationship$/i }));
    // A row's type is personId's role toward relatedPersonId.
    await waitFor(() => expect(create).toHaveBeenCalledWith({ personId: 2, relatedPersonId: 1, type: 'parent', side: null }, 1));
  });
});
