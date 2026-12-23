import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from 'i18next';
import th from '../i18n/locales/th.json';
import { LandingPage } from './LandingPage';

const auth = vi.hoisted(() => ({ signIn: vi.fn(), signInWithGoogle: vi.fn() }));
vi.mock('../contexts/AuthContext', () => ({ useAuth: () => ({ user: null, isLoading: false, ...auth }) }));
vi.mock('../contexts/ThemeContext', () => ({ useTheme: () => ({ theme: 'light', toggleTheme: vi.fn() }) }));

const clueSearch = () => within(screen.getByTestId('clue-search'));
const liveViews = () => within(screen.getByTestId('live-views'));

beforeAll(() => {
  i18n.addResourceBundle('th', 'translation', th);
});
beforeEach(() => {
  auth.signIn.mockReset().mockResolvedValue(undefined);
  auth.signInWithGoogle.mockReset().mockResolvedValue(undefined);
});
afterEach(async () => {
  await act(() => i18n.changeLanguage('en'));
});

describe('LandingPage', () => {
  it('finds sample people from a clue and says what matched', async () => {
    render(<LandingPage />);

    expect(clueSearch().getByText('Ball')).toBeInTheDocument();
    expect(clueSearch().getByText('Food allergy: Shrimp')).toBeInTheDocument();

    await userEvent.click(clueSearch().getByRole('button', { name: 'From university' }));
    expect(clueSearch().getByText('Jay')).toBeInTheDocument();
    expect(clueSearch().getByText('Mint')).toBeInTheDocument();
    expect(clueSearch().queryByText('Ball')).not.toBeInTheDocument();
  });

  it('has at least one match for every clue, in both languages', async () => {
    render(<LandingPage />);
    for (const language of ['en', 'th']) {
      await act(() => i18n.changeLanguage(language));
      for (const clue of clueSearch().getAllByRole('button')) {
        await userEvent.click(clue);
        expect(clueSearch().getAllByRole('listitem').length).toBeGreaterThan(0);
      }
    }
  });

  it('searches for what the visitor types', async () => {
    render(<LandingPage />);
    const box = clueSearch().getByRole('searchbox');

    await userEvent.clear(box);
    await userEvent.type(box, 'nobody at all');
    expect(clueSearch().getByText('No people found')).toBeInTheDocument();

    await userEvent.clear(box);
    await userEvent.type(box, 'bicycle');
    expect(clueSearch().getByText('Work: Bicycle shop')).toBeInTheDocument();
  });

  it('runs the real views on the sample without calling the API', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    render(<LandingPage />);

    expect(liveViews().getByRole('button', { name: 'ปู่: Chai' })).toBeInTheDocument();
    await userEvent.click(liveViews().getByRole('button', { name: 'แม่: Nid' }));
    expect(liveViews().getByRole('button', { name: 'ตัวเอง: Nid' })).toBeInTheDocument();
    expect(liveViews().getByRole('button', { name: 'ลูกชาย: Ton' })).toBeInTheDocument();

    // Choosing someone opens their card, without the actions that change data.
    const card = within(liveViews().getByTestId('person-card'));
    expect(card.getByText('Community hospital')).toBeInTheDocument();
    expect(card.queryByTestId('edit-person-button')).not.toBeInTheDocument();
    expect(card.queryByTestId('delete-person-button')).not.toBeInTheDocument();
    expect(card.queryByTestId('delete-relationship-button')).not.toBeInTheDocument();
    await userEvent.click(liveViews().getByRole('button', { name: 'Close menu' }));
    expect(liveViews().queryByTestId('person-card')).not.toBeInTheDocument();

    await userEvent.click(liveViews().getByRole('button', { name: 'Chart' }));
    expect(liveViews().getByRole('button', { name: 'Thana Jaidee' })).toBeInTheDocument();

    await userEvent.click(liveViews().getByRole('button', { name: 'Timeline' }));
    expect(liveViews().getByText('Running club')).toBeInTheDocument();
    expect(liveViews().queryByRole('button', { name: 'Add period' })).not.toBeInTheDocument();

    await userEvent.click(liveViews().getByRole('button', { name: 'People' }));
    expect(liveViews().getByTestId('people-count')).toHaveTextContent('12 people');

    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it('switches the whole page, sample included, to Thai', async () => {
    render(<LandingPage />);
    await userEvent.click(screen.getByRole('button', { name: 'ไทย' }));

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('นึกชื่อไม่ออก ก็ยังหาเจอ');
    expect(clueSearch().getByText('บอล')).toBeInTheDocument();
    expect(screen.getByTestId('landing-page')).toHaveAttribute('lang', 'th');
  });

  it('signs in with Google and shows an error when that fails', async () => {
    auth.signInWithGoogle.mockRejectedValueOnce(new Error('Provider is not enabled'));
    render(<LandingPage />);

    await userEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
    expect(auth.signInWithGoogle).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('alert')).toHaveTextContent('Provider is not enabled');
  });

  it('signs in with email and password', async () => {
    render(<LandingPage />);
    await userEvent.type(screen.getByLabelText('Email'), 'someone@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'secret-word');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(auth.signIn).toHaveBeenCalledWith('someone@example.com', 'secret-word');
  });
});
