import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { UpdateNotice } from './UpdateNotice';
import { watchForUpdates } from '@/pwa/appUpdate';

describe('UpdateNotice', () => {
  it('ignores the first worker, tells about a newer one, and can be put off', async () => {
    const update = vi.fn().mockResolvedValue(undefined);
    const serviceWorker = Object.assign(new EventTarget(), {
      controller: null,
      register: vi.fn().mockResolvedValue({ update }),
    });
    Object.defineProperty(navigator, 'serviceWorker', { value: serviceWorker, configurable: true });
    await watchForUpdates();
    render(<UpdateNotice />);
    const takeOver = () => act(() => void serviceWorker.dispatchEvent(new Event('controllerchange')));

    takeOver();
    expect(screen.queryByTestId('update-notice')).not.toBeInTheDocument();

    document.dispatchEvent(new Event('visibilitychange'));
    expect(update).toHaveBeenCalled();
    takeOver();
    expect(screen.getByRole('status')).toHaveTextContent('A new version is ready');

    await userEvent.click(screen.getByRole('button', { name: 'Later' }));
    expect(screen.queryByTestId('update-notice')).not.toBeInTheDocument();
  });
});
