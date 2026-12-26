import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WhatsNewDialog } from './WhatsNew';

vi.mock('../releaseNotes.json', () => ({
  default: { unreleased: [], releases: [{ version: '0.2.0', date: '2026-12-26', notes: [{ en: 'A new thing', th: 'ของใหม่' }] }] },
}));

describe('WhatsNewDialog', () => {
  beforeEach(() => localStorage.clear());

  it('opens after an update, and not again once closed', async () => {
    localStorage.setItem('seenVersion', '0.1.0');
    const { unmount } = render(<WhatsNewDialog />);
    expect(screen.getByRole('dialog')).toHaveTextContent('A new thing');
    await userEvent.click(screen.getByRole('button', { name: 'Got it' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    unmount();
    render(<WhatsNewDialog />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('stays closed for a new user', () => {
    render(<WhatsNewDialog />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
