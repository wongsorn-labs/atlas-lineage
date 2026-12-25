import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Person } from '@wongsorn-labs/atlas-lineage-shared';
import { PeopleView } from './PeopleView';

const state = vi.hoisted(() => {
  const groups = [
    { id: 10, name: 'University friends', sortOrder: 0 },
    { id: 11, name: 'First job', sortOrder: 1 },
  ];
  return {
    treeId: 1,
    groups,
    searchContext: {
      fieldDefinitions: [{ key: 'work', label: 'Work' }],
      groupsByPerson: new Map([
        [1, ['University friends', 'First job']],
        [2, ['University friends']],
      ]),
      groupIdsByPerson: new Map([
        [1, new Set([10, 11])],
        [2, new Set([10])],
      ]),
      periodsStatus: 'success' as 'pending' | 'error' | 'success',
    },
  };
});
vi.mock('../contexts/TreeContext', () => ({ useTree: () => ({ currentTreeId: state.treeId }) }));
vi.mock('@/hooks/usePeopleSearch', () => ({ useSearchContext: () => state.searchContext }));
vi.mock('@/hooks/useGroups', () => ({ useGroups: () => ({ data: state.groups }) }));

const initialGroups = state.groups;
const initialContext = state.searchContext;
beforeEach(() => {
  state.treeId = 1;
  state.groups = initialGroups;
  state.searchContext = initialContext;
});

const listed = () =>
  within(screen.getByTestId('people-list'))
    .getAllByRole('button')
    .map((row) => document.getElementById(row.getAttribute('aria-labelledby')!)!.textContent);

async function pickGroup(name: string) {
  await userEvent.click(screen.getByTestId('people-group-filter'));
  await userEvent.click(await screen.findByRole('option', { name }));
}

const person = (id: number, nickname: string, extra: Partial<Person> = {}): Person =>
  ({ id, treeId: 1, name: `${nickname} Full`, nickname, attributes: {}, photo: null, birthPlace: null, ...extra }) as Person;

const people = [
  person(1, 'Nok', { attributes: { work: 'Siam Bank' } }),
  person(3, 'Ploy'),
  person(2, 'Beam'),
];


describe('PeopleView', () => {
  it('lists everyone sorted by nickname, with a count', () => {
    render(<PeopleView persons={people} selectedPerson={null} onSelectPerson={vi.fn()} />);
    const rows = within(screen.getByTestId('people-list')).getAllByRole('button');
    expect(rows.map((row) => row.getAttribute('aria-labelledby')).map((id) => document.getElementById(id!)!.textContent)).toEqual([
      'Beam',
      'Nok',
      'Ploy',
    ]);
    expect(screen.getByTestId('people-count')).toHaveTextContent('3 people');
    expect(screen.getByRole('button', { name: 'Nok' })).toHaveAccessibleDescription(/University friends, First job/);
  });

  it('opens a person when their row is chosen', async () => {
    const onSelect = vi.fn();
    render(<PeopleView persons={people} selectedPerson={null} onSelectPerson={onSelect} />);
    await userEvent.click(screen.getByRole('button', { name: 'Ploy' }));
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 3 }));
  });

  it('filters by text with the search rules and shows what matched', async () => {
    render(<PeopleView persons={people} selectedPerson={null} onSelectPerson={vi.fn()} />);
    await userEvent.type(screen.getByTestId('people-filter'), 'siam');
    expect(within(screen.getByTestId('people-list')).getAllByRole('button')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Nok' })).toHaveAccessibleDescription(/Work: Siam Bank/);
    expect(screen.getByTestId('people-count')).toHaveTextContent('1 of 3 people');
  });

  it('filters by group, and by people with no group', async () => {
    render(<PeopleView persons={people} selectedPerson={null} onSelectPerson={vi.fn()} />);
    await userEvent.click(screen.getByTestId('people-group-filter'));
    await userEvent.click(await screen.findByRole('option', { name: 'First job' }));
    expect(within(screen.getByTestId('people-list')).getAllByRole('button')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Nok' })).toBeInTheDocument();

    await userEvent.click(screen.getByTestId('people-group-filter'));
    await userEvent.click(await screen.findByRole('option', { name: 'No group' }));
    expect(within(screen.getByTestId('people-list')).getAllByRole('button')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Ploy' })).toBeInTheDocument();
  });

  it('says so when nothing matches or there is no one', async () => {
    const { rerender } = render(<PeopleView persons={people} selectedPerson={null} onSelectPerson={vi.fn()} />);
    await userEvent.type(screen.getByTestId('people-filter'), 'zzz');
    expect(screen.getByText('No people match these filters.')).toBeInTheDocument();
    rerender(<PeopleView persons={[]} selectedPerson={null} onSelectPerson={vi.fn()} />);
    expect(screen.getByText('No one here yet. Add a person with the + button.')).toBeInTheDocument();
  });

  it('filters by group id, not by the name on the period', async () => {
    // A stale period name (from before a rename) must not hide the person.
    state.searchContext = {
      ...state.searchContext,
      groupsByPerson: new Map([[1, ['Old job name']], [2, ['University friends']]]),
    };
    render(<PeopleView persons={people} selectedPerson={null} onSelectPerson={vi.fn()} />);
    await pickGroup('First job');
    expect(listed()).toEqual(['Nok']);
  });

  it('switches between the open family, contacts and both, marking contacts', async () => {
    const contacts = [person(9, 'Win', { treeId: 70 })];
    render(<PeopleView persons={people} contacts={contacts} selectedPerson={null} onSelectPerson={vi.fn()} />);
    expect(listed()).toEqual(['Beam', 'Nok', 'Ploy']);

    await userEvent.click(screen.getByRole('button', { name: 'Contacts' }));
    expect(listed()).toEqual(['Win']);

    await userEvent.click(screen.getByRole('button', { name: 'Everyone' }));
    expect(listed()).toEqual(['Beam', 'Nok', 'Ploy', 'Win']);
    expect(screen.getByRole('button', { name: 'Win' })).toHaveAccessibleDescription(/Contact/);
    expect(screen.getByRole('button', { name: 'Nok' })).not.toHaveAccessibleDescription(/Contact/);
  });

  it('drops a group filter when that group is merged away or deleted', async () => {
    const { rerender } = render(<PeopleView persons={people} selectedPerson={null} onSelectPerson={vi.fn()} />);
    await pickGroup('First job');

    state.groups = [initialGroups[0]];
    rerender(<PeopleView persons={people} selectedPerson={null} onSelectPerson={vi.fn()} />);
    expect(listed()).toEqual(['Beam', 'Nok', 'Ploy']);
    expect(screen.getByTestId('people-count')).toHaveTextContent('3 people');
    expect(screen.getByTestId('people-group-filter')).toHaveTextContent('All groups');
  });

  it('does not filter by group while groups are loading, and says so', () => {
    state.searchContext = { ...state.searchContext, periodsStatus: 'pending' };
    render(<PeopleView persons={people} selectedPerson={null} onSelectPerson={vi.fn()} />);
    expect(screen.getByTestId('people-groups-status')).toHaveTextContent('Loading groups');
    expect(screen.getByTestId('people-group-filter')).toBeDisabled();
    expect(listed()).toEqual(['Beam', 'Nok', 'Ploy']);
  });

  it('says when groups failed to load', () => {
    state.searchContext = { ...state.searchContext, periodsStatus: 'error' };
    render(<PeopleView persons={people} selectedPerson={null} onSelectPerson={vi.fn()} />);
    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't load groups");
    expect(screen.getByTestId('people-group-filter')).toBeDisabled();
  });
});
