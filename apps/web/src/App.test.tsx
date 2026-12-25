import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import { usePersons, useTimelinePeople } from './hooks/usePersons';
import { useRelationships } from './hooks/useRelationships';
import type { Person, Relationship } from '@wongsorn-labs/atlas-lineage-shared';

vi.mock('./hooks/usePersons');
vi.mock('./hooks/useRelationships');
const auth = vi.hoisted(() => ({
  user: { id: '1', email: 'test@test.com' } as { id: string; email: string } | null,
  isLoading: false,
}));
vi.mock('./pages/LandingPage', () => ({ LandingPage: () => <div data-testid="landing-page" /> }));
vi.mock('./contexts/AuthContext', () => ({
  useAuth: () => ({ ...auth, signIn: vi.fn(), signOut: vi.fn(), signInWithGoogle: vi.fn() }),
  AuthProvider: ({ children }: { children: import('react').ReactNode }) => <>{children}</>,
}));
vi.mock('./contexts/TreeContext', () => ({
  useTree: () => ({
    trees: [{ id: 1, name: 'Default Tree', description: null, ownerId: '1', createdAt: '', updatedAt: '', role: 'owner' }],
    currentTree: { id: 1, name: 'Default Tree', description: null, ownerId: '1', createdAt: '', updatedAt: '', role: 'owner' },
    currentTreeId: 1,
    isLoading: false,
    setCurrentTreeId: vi.fn(),
  }),
  TreeProvider: ({ children }: { children: import('react').ReactNode }) => <>{children}</>,
}));
vi.mock('./components/TopBar', () => ({
  TopBar: ({ persons }: { persons: Person[] }) => (
    <div data-testid="top-bar" data-person-count={persons.length} />
  ),
}));
vi.mock('./components/TimelineView', () => ({
  TimelineView: ({ onSelectPerson }: { onSelectPerson: (p: { id: number }) => void }) => (
    <button type="button" onClick={() => onSelectPerson({ id: 9 })}>pick 9</button>
  ),
}));
vi.mock('./components/PersonPanel', () => ({
  PersonPanel: ({ person }: { person: Person }) => <div data-testid="panel">{person.nickname}</div>,
}));
vi.mock('./components/HierarchyView', () => ({ HierarchyView: () => <div data-testid="hierarchy" /> }));
vi.mock('./components/MapView', () => ({
  MapView: ({ relationships }: { relationships: Relationship[] }) => (
    <div data-testid="map" data-relationship-count={relationships.length} />
  ),
}));

function makePersonsQuery(
  overrides: Partial<ReturnType<typeof usePersons>> = {},
): ReturnType<typeof usePersons> {
  return {
    data: [],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
    ...overrides,
  } as ReturnType<typeof usePersons>;
}

function makeRelationshipsQuery(
  overrides: Partial<ReturnType<typeof useRelationships>> = {},
): ReturnType<typeof useRelationships> {
  return {
    data: [],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
    ...overrides,
  } as ReturnType<typeof useRelationships>;
}

describe('App', () => {
  beforeEach(() => {
    auth.user = { id: '1', email: 'test@test.com' };
    auth.isLoading = false;
    localStorage.removeItem('hadSession');
    vi.mocked(usePersons).mockReturnValue(makePersonsQuery());
    vi.mocked(useRelationships).mockReturnValue(makeRelationshipsQuery());
    vi.mocked(useTimelinePeople).mockReturnValue({ data: [] } as unknown as ReturnType<typeof useTimelinePeople>);
  });

  it('shows loading state instead of empty app while data is loading', () => {
    vi.mocked(usePersons).mockReturnValue(makePersonsQuery({ isLoading: true }));

    render(<App />);

    expect(screen.getByRole('status')).toHaveTextContent('Loading family data');
    expect(screen.queryByTestId('top-bar')).not.toBeInTheDocument();
  });

  it('shows an error state with retry actions for failed queries', async () => {
    const retryPeople = vi.fn();
    const retryRelationships = vi.fn();
    vi.mocked(usePersons).mockReturnValue(
      makePersonsQuery({ isError: true, refetch: retryPeople }),
    );
    vi.mocked(useRelationships).mockReturnValue(
      makeRelationshipsQuery({ isError: true, refetch: retryRelationships }),
    );

    render(<App />);

    await userEvent.click(screen.getByRole('button', { name: 'Retry people' }));
    await userEvent.click(screen.getByRole('button', { name: 'Retry relationships' }));

    expect(screen.getByText('Could not load family data')).toBeInTheDocument();
    expect(retryPeople).toHaveBeenCalledTimes(1);
    expect(retryRelationships).toHaveBeenCalledTimes(1);
  });

  it('shows the card of someone picked on the timeline who is not in the open family', async () => {
    const win = { id: 9, treeId: 70, viaTreeId: 70, name: 'Winai', nickname: 'Win', isContact: true, familyName: null };
    vi.mocked(useTimelinePeople).mockReturnValue({ data: [win] } as unknown as ReturnType<typeof useTimelinePeople>);
    render(<App />);
    expect(screen.queryByTestId('panel')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Timeline' }));
    await userEvent.click(screen.getByRole('button', { name: 'pick 9' }));
    expect(screen.getByTestId('panel')).toHaveTextContent('Win');
  });

  it('shows visitors the home page without waiting for the session check', () => {
    auth.user = null;
    auth.isLoading = true;

    const { rerender } = render(<App />);
    expect(screen.getByTestId('landing-page')).toBeInTheDocument();

    auth.isLoading = false;
    rerender(<App />);
    expect(screen.getByTestId('landing-page')).toBeInTheDocument();
  });

  it('keeps the loading screen for a browser that was signed in, until it signs out', () => {
    const { unmount } = render(<App />);
    expect(screen.getByTestId('top-bar')).toBeInTheDocument();
    unmount();

    // The next visit: the session check has not answered yet.
    auth.user = null;
    auth.isLoading = true;
    const next = render(<App />);
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByTestId('landing-page')).not.toBeInTheDocument();

    auth.isLoading = false;
    next.rerender(<App />);
    expect(screen.getByTestId('landing-page')).toBeInTheDocument();
    expect(localStorage.getItem('hadSession')).toBeNull();
  });
});
