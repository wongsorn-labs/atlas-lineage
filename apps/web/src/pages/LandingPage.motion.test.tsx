import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { LandingPage } from './LandingPage';

vi.mock('../contexts/AuthContext', () => ({ useAuth: () => ({ user: null, isLoading: false, signIn: vi.fn(), signInWithGoogle: vi.fn() }) }));
vi.mock('../contexts/ThemeContext', () => ({ useTheme: () => ({ theme: 'light', toggleTheme: vi.fn() }) }));

const search = () => within(screen.getByTestId('clue-search'));
const views = () => within(screen.getByTestId('live-views'));
const viewsPart = () => within(screen.getByTestId('live-views').parentElement!);
const query = () => (search().getByRole('searchbox') as HTMLInputElement).value;
const openView = () => views().getAllByRole('button', { pressed: true })[0].getAttribute('aria-label');
/** Advances in small steps, because each timer is set by the render the last one caused. */
const play = (ms: number) => {
  for (let t = 0; t < ms; t += 50) act(() => void vi.advanceTimersByTime(50));
};

/** Renders with a device that does or does not ask for reduced motion, and everything on screen. */
function renderWith({ reducedMotion }: { reducedMotion: boolean }) {
  vi.stubGlobal('matchMedia', () => ({ matches: reducedMotion, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(private callback: (entries: { intersectionRatio: number }[]) => void) {}
      observe() {
        this.callback([{ intersectionRatio: 1 }]);
      }
      disconnect() {}
    },
  );
  render(<LandingPage />);
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('LandingPage motion', () => {
  it('types through the clues once and comes to rest on the first', () => {
    renderWith({ reducedMotion: false });
    expect(query()).toBe('shrimp');

    play(2700);
    expect('university'.startsWith(query())).toBe(true);
    expect(query()).not.toBe('university');
    play(1200);
    expect(query()).toBe('university');

    play(20_000);
    expect(query()).toBe('shrimp');
    expect(search().getByRole('button', { name: 'Play again' })).toBeInTheDocument();
    play(10_000);
    expect(query()).toBe('shrimp');
  });

  it('hands the search over, with the clue complete, as soon as it is used', () => {
    renderWith({ reducedMotion: false });
    play(2700);
    fireEvent.focus(search().getByRole('searchbox'));
    expect(query()).toBe('university');
    play(10_000);
    expect(query()).toBe('university');
  });

  it('tours the views without opening the map, and stops when one is touched', () => {
    renderWith({ reducedMotion: false });
    const seen = [openView()];
    for (let i = 0; i < 4; i++) {
      play(4100);
      seen.push(openView());
    }
    expect(seen).toEqual(['Hierarchy', 'Chart', 'Timeline', 'People', 'Hierarchy']);

    fireEvent.click(viewsPart().getByRole('button', { name: 'Play again' }));
    play(4100);
    expect(openView()).toBe('Chart');
    fireEvent.pointerDown(views().getByRole('button', { name: 'Chart' }));
    fireEvent.pointerUp(views().getByRole('button', { name: 'Chart' }));
    play(10_000);
    expect(openView()).toBe('Chart');
  });

  it('plays a whole round again, from wherever the visitor left it', () => {
    renderWith({ reducedMotion: false });
    fireEvent.pointerUp(views().getByRole('button', { name: 'People' }));
    fireEvent.click(views().getByRole('button', { name: 'People' }));
    fireEvent.click(viewsPart().getByRole('button', { name: 'Play again' }));
    play(4100);
    expect(openView()).toBe('Hierarchy');
    play(4100);
    expect(openView()).toBe('Chart');
    fireEvent.click(viewsPart().getByRole('button', { name: 'Pause' }));
    play(10_000);
    expect(openView()).toBe('Chart');
  });

  it('waits under the mouse, and a finger that only scrolls past does not stop it', () => {
    renderWith({ reducedMotion: false });
    const part = screen.getByTestId('live-views').parentElement!;
    fireEvent.pointerEnter(part, { pointerType: 'mouse' });
    play(10_000);
    expect(openView()).toBe('Hierarchy');
    fireEvent.pointerLeave(part);
    play(4100);
    expect(openView()).toBe('Chart');

    fireEvent.pointerDown(part, { pointerType: 'touch' });
    fireEvent.pointerCancel(part, { pointerType: 'touch' });
    fireEvent.pointerLeave(part, { pointerType: 'touch' });
    play(4100);
    expect(openView()).toBe('Timeline');
  });

  it('stays still, with no playback buttons, when the device asks for reduced motion', () => {
    renderWith({ reducedMotion: true });
    play(20_000);
    expect(query()).toBe('shrimp');
    expect(openView()).toBe('Hierarchy');
    expect(screen.queryByRole('button', { name: /pause|play again/i })).not.toBeInTheDocument();
  });
});
