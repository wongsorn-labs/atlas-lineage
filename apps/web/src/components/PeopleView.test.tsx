import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Person } from '@wongsorn-labs/atlas-lineage-shared';
import { PeopleView } from './PeopleView';

vi.mock('../contexts/TreeContext', () => ({ useTree: () => ({ currentTreeId: 1 }) }));
const searchContext = vi.hoisted(() => ({
  fieldDefinitions: [{ key: 'work', label: 'Work' }],
  groupsByPerson: new Map([
    [1, ['University friends', 'First job']],
    [2, ['University friends']],
  ]),
}));
vi.mock('@/hooks/usePeopleSearch', () => ({ useSearchContext: () => searchContext }));
vi.mock('@/hooks/useGroups', () => ({
  useGroups: () => ({
    data: [
      { id: 10, treeId: 1, name: 'University friends', sortOrder: 0 },
      { id: 11, treeId: 1, name: 'First job', sortOrder: 1 },
    ],
  }),
}));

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
});
