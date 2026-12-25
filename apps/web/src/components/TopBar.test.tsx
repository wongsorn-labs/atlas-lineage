import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TopBar } from './TopBar';
import { APP_VERSION, type Person } from '@wongsorn-labs/atlas-lineage-shared';

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({ signOut: vi.fn(), user: { email: 'test@test.com', contactsTreeId: 70 } }),
}));
vi.mock('../contexts/TreeContext', () => ({
  useTree: () => ({
    currentTreeId: 1,
    currentTree: { id: 1, name: 'ครอบครัว', role: 'owner' },
    trees: [{ id: 1, name: 'ครอบครัว' }],
    setCurrentTreeId: vi.fn(),
  }),
}));
vi.mock('../contexts/ThemeContext', () => ({
  useTheme: () => ({ theme: 'light', toggleTheme: vi.fn() }),
}));
const searchContext = vi.hoisted(() => ({
  fieldDefinitions: [{ key: 'work', label: 'Work' }],
  groupsByPerson: new Map([[2, ['University friends']]]),
  groupIdsByPerson: new Map([[2, new Set([10])]]),
  periodsStatus: 'success',
}));
vi.mock('@/hooks/usePeopleSearch', () => ({ useSearchContext: () => searchContext }));
vi.mock('./MembersDialog', () => ({ MembersDialog: () => <div data-testid="members-dialog" /> }));
vi.mock('./EditTreeDialog', () => ({ EditTreeDialog: () => <div /> }));

const makePerson = (id: number, name: string, nickname: string | null = null): Person =>
  ({ id, name, nickname, treeId: 1, photo: null, attributes: {}, gender: null, birthYear: null, birthMonth: null, birthDay: null, birthTime: null, deathYear: null, deathMonth: null, deathDay: null, deathTime: null, birthLat: null, birthLng: null, birthPlace: null, notes: null, createdAt: '', updatedAt: '' }) as Person;

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>
);

describe('TopBar', () => {
  it('renders the top bar and no sidebar or person list', () => {
    render(<TopBar persons={[makePerson(1, 'Ada Lovelace')]} onSelectPerson={vi.fn()} />, { wrapper });
    expect(screen.getByTestId('top-bar')).toBeInTheDocument();
    expect(screen.queryByText('Ada Lovelace')).not.toBeInTheDocument();
  });

  it('shows matches only while typing, and picking one selects that person', async () => {
    const onSelect = vi.fn();
    render(<TopBar persons={[makePerson(1, 'Alice', 'อลิซ'), makePerson(2, 'Bob')]} onSelectPerson={onSelect} />, { wrapper });
    expect(screen.queryByTestId('person-search-results')).not.toBeInTheDocument();
    await userEvent.type(screen.getByTestId('person-search'), 'อลิซ');
    expect(screen.getByTestId('person-search-results')).toHaveTextContent('อลิซ');
    await userEvent.click(screen.getByRole('button', { name: 'อลิซ' }));
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }));
  });

  it('finds people by a custom-field value or a group and shows what matched', async () => {
    const onSelect = vi.fn();
    const nok = { ...makePerson(1, 'Siriporn', 'Nok'), attributes: { work: 'Siam Bank' } };
    render(<TopBar persons={[nok, makePerson(2, 'Thanakorn', 'Beam')]} onSelectPerson={onSelect} />, { wrapper });

    await userEvent.type(screen.getByTestId('person-search'), 'siam');
    const result = screen.getByRole('button', { name: 'Nok' });
    expect(result).toHaveAccessibleDescription('Work: Siam Bank');

    await userEvent.clear(screen.getByTestId('person-search'));
    await userEvent.type(screen.getByTestId('person-search'), 'university');
    expect(screen.getByRole('button', { name: 'Beam' })).toHaveAccessibleDescription('Known through University friends');
    expect(screen.queryByRole('button', { name: 'Nok' })).not.toBeInTheDocument();
  });

  it('finds contacts too, and says that they are contacts', async () => {
    const onSelect = vi.fn();
    const contact = { ...makePerson(9, 'Winai', 'Win'), treeId: 70 };
    render(<TopBar persons={[makePerson(1, 'Winnie')]} contacts={[contact]} onSelectPerson={onSelect} />, { wrapper });
    await userEvent.type(screen.getByTestId('person-search'), 'win');
    expect(screen.getByRole('button', { name: 'Win' })).toHaveAccessibleDescription('Contact');
    expect(screen.getByRole('button', { name: 'Winnie' })).not.toHaveAccessibleDescription();
    await userEvent.click(screen.getByRole('button', { name: 'Win' }));
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 9 }));
  });

  it('adds a person to the open family, or to contacts when chosen', async () => {
    const { api } = await import('../api/client');
    const create = vi.spyOn(api.persons, 'create').mockResolvedValue(makePerson(9, 'Win'));
    render(<TopBar persons={[]} onSelectPerson={vi.fn()} />, { wrapper });
    for (const [choice, treeId] of [['ครอบครัว', 1], ['Contact', 70]] as const) {
      await userEvent.click(screen.getByTestId('add-person-button'));
      const option = screen.getByRole('radio', { name: new RegExp(`^${choice}`) });
      await userEvent.click(option);
      expect(option).toBeChecked();
      await userEvent.type(screen.getByTestId('nickname-input'), 'Win');
      await userEvent.click(screen.getByRole('button', { name: /^add person$/i }));
      await waitFor(() => expect(create).toHaveBeenLastCalledWith(expect.objectContaining({ nickname: 'Win' }), treeId));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    }
    vi.restoreAllMocks();
  });

  it('opens the user menu with group, account and sign-out sections', async () => {
    render(<TopBar persons={[]} onSelectPerson={vi.fn()} />, { wrapper });
    await userEvent.click(screen.getByTestId('user-menu-button'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'ครอบครัว' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'test@test.com' })).toBeInTheDocument();
    // Every row says what it does instead of relying on its icon.
    expect(screen.getAllByRole('button', { name: /what to write down/i })).toHaveLength(2); // for the tree, and for contacts
    for (const name of [/link person/i, /create tree/i, /incoming link requests/i, /trash/i, /language, theme/i, /sign out/i]) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
  });

  it('the add-person button opens the form dialog', async () => {
    render(<TopBar persons={[]} onSelectPerson={vi.fn()} />, { wrapper });
    await userEvent.click(screen.getByTestId('add-person-button'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('shows the app version and build commit at the bottom of the user menu', async () => {
    render(<TopBar persons={[]} onSelectPerson={vi.fn()} />, { wrapper });
    await userEvent.click(screen.getByTestId('user-menu-button'));
    expect(screen.getByTestId('app-version')).toHaveTextContent(`Version ${APP_VERSION} (abc1234)`);
  });

  it('does not add the person twice when only saving the group failed', async () => {
    const { api } = await import('../api/client');
    const create = vi.spyOn(api.persons, 'create').mockResolvedValue(makePerson(9, 'Ball'));
    const update = vi.spyOn(api.persons, 'update').mockResolvedValue(makePerson(9, 'Ball'));
    const period = vi.spyOn(api.periods, 'create').mockRejectedValueOnce(new Error('500')).mockResolvedValueOnce({} as never);
    render(<TopBar persons={[]} onSelectPerson={vi.fn()} />, { wrapper });
    await userEvent.click(screen.getByTestId('add-person-button'));
    await userEvent.type(screen.getByTestId('nickname-input'), 'Ball');
    await userEvent.click(screen.getByRole('button', { name: /new group/i }));
    await userEvent.type(screen.getByTestId('known-group-input'), 'Running club');
    await userEvent.type(screen.getByTestId('known-year-input'), '2018');
    const save = screen.getByRole('button', { name: /^add person$/i });
    await userEvent.click(save);
    expect(await screen.findByText(/could not save/i)).toBeInTheDocument();
    await userEvent.click(save);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(create).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledTimes(1);
    expect(period).toHaveBeenLastCalledWith({ personId: 9, groupName: 'Running club', fromYear: 2018, toYear: null });
    vi.restoreAllMocks();
  });
});
