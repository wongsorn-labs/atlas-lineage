import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TopBar } from './TopBar';
import { APP_VERSION, type Person } from '@wongsorn-labs/atlas-lineage-shared';

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({ signOut: vi.fn(), user: { email: 'test@test.com' } }),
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

  it('opens the user menu with group, account and sign-out sections', async () => {
    render(<TopBar persons={[]} onSelectPerson={vi.fn()} />, { wrapper });
    await userEvent.click(screen.getByTestId('user-menu-button'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'ครอบครัว' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'test@test.com' })).toBeInTheDocument();
    // Every row says what it does instead of relying on its icon.
    for (const name of [/what to write down/i, /link person/i, /create tree/i, /incoming link requests/i, /trash/i, /language, theme/i, /sign out/i]) {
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
});
