import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from 'i18next';
import { PersonForm } from './PersonForm';
import type { Person } from '@wongsorn-labs/atlas-lineage-shared';

const noop = () => {};

const RUNNING = { id: 1, name: 'Running club', sortOrder: 0, parentId: null };

describe('PersonForm', () => {
  afterEach(() => i18n.changeLanguage('en'));

  it('renders all fields, with death year hidden until checked', () => {
    render(<PersonForm onSubmit={noop} onCancel={noop} />);
    expect(screen.getByTestId('name-input')).toBeInTheDocument();
    expect(screen.getByTestId('birth-year-input')).toBeInTheDocument();
    expect(screen.getByTestId('has-death-year-checkbox')).toBeInTheDocument();
    expect(screen.queryByTestId('death-year-input')).not.toBeInTheDocument();
    expect(screen.getByTestId('birth-lat-input')).toBeInTheDocument();
    expect(screen.getByTestId('birth-lng-input')).toBeInTheDocument();
    expect(screen.getByTestId('birth-province-select')).toBeInTheDocument();
    expect(screen.getByTestId('notes-input')).toBeInTheDocument();
  });

  it('reveals the death year input once the checkbox is checked', async () => {
    const user = userEvent.setup();
    render(<PersonForm onSubmit={noop} onCancel={noop} />);
    expect(screen.queryByTestId('death-year-input')).not.toBeInTheDocument();
    await user.click(screen.getByTestId('has-death-year-checkbox'));
    expect(screen.getByTestId('death-year-input')).toBeInTheDocument();
    await user.click(screen.getByTestId('has-death-year-checkbox'));
    expect(screen.queryByTestId('death-year-input')).not.toBeInTheDocument();
  });

  it('shows "Nickname is required" error on empty submit', async () => {
    const user = userEvent.setup();
    render(<PersonForm onSubmit={noop} onCancel={noop} />);
    await user.click(screen.getByRole('button', { name: /add person/i }));
    await waitFor(() => {
      expect(screen.getByText('Nickname is required')).toBeInTheDocument();
    });
  });

  it('submits with only a nickname (birth year optional)', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<PersonForm onSubmit={onSubmit} onCancel={noop} />);
    await user.type(screen.getByTestId('nickname-input'), 'ต้น');
    await user.click(screen.getByRole('button', { name: /add person/i }));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ nickname: 'ต้น' }), null);
    });
  });

  it('renders dynamic fields from the tree definitions and submits their values', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(
      <PersonForm
        onSubmit={onSubmit}
        onCancel={noop}
        fieldDefinitions={[
          { id: 1, treeId: 1, key: 'school', label: 'โรงเรียน', category: 'education', valueType: 'text', visibility: 'members', createdBy: null, createdAt: '' },
        ]}
      />,
    );
    await user.type(screen.getByTestId('nickname-input'), 'ต้น');
    await user.type(screen.getByLabelText(/โรงเรียน/), 'ม.4');
    await user.click(screen.getByRole('button', { name: /add person/i }));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ attributes: { school: 'ม.4' } }), null);
    });
  });

  it('calls onSubmit with values on valid submit', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<PersonForm onSubmit={onSubmit} onCancel={noop} />);
    await user.type(screen.getByTestId('nickname-input'), 'Ada');
    await user.type(screen.getByTestId('birth-year-input'), '1815');
    await user.click(screen.getByRole('button', { name: /add person/i }));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ nickname: 'Ada', birthYear: 1815 }),
        null,
      );
    });
  });

  it('calls onCancel when Cancel clicked', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    render(<PersonForm onSubmit={noop} onCancel={onCancel} />);
    await user.click(screen.getByRole('button', { name: /cancel/i }));
    expect(onCancel).toHaveBeenCalled();
  });

  it('converts Buddhist Era input to Gregorian on submit when language is th', async () => {
    await i18n.changeLanguage('th');
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<PersonForm onSubmit={onSubmit} onCancel={noop} />);
    await user.type(screen.getByTestId('nickname-input'), 'Somchai');
    await user.type(screen.getByTestId('birth-year-input'), '2533');
    await user.click(screen.getByRole('button', { name: 'เพิ่มบุคคล' }));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ birthYear: 1990 }), null);
    });
    await i18n.changeLanguage('en');
  });

  it('displays a Gregorian birth year as Buddhist Era when editing under language th', async () => {
    await i18n.changeLanguage('th');
    const initial = {
      id: 1, name: 'Somchai', gender: null,
      birthYear: 1990, birthMonth: null, birthDay: null, birthTime: null,
      deathYear: null, deathMonth: null, deathDay: null, deathTime: null,
      birthLat: null, birthLng: null, birthPlace: null, notes: null,
      createdAt: '', updatedAt: '',
    };
    render(<PersonForm initial={initial} onSubmit={noop} onCancel={noop} />);
    expect((screen.getByTestId('birth-year-input') as HTMLInputElement).value).toBe('2533');
    await i18n.changeLanguage('en');
  });

  it('pre-fills values when initial prop provided and shows Update button', () => {
    const initial = {
      id: 1, name: 'Grace Hopper', gender: null,
      birthYear: 1906, birthMonth: null, birthDay: null, birthTime: null,
      deathYear: 1992, deathMonth: null, deathDay: null, deathTime: null,
      birthLat: null, birthLng: null, birthPlace: 'New York', notes: 'Pioneer',
      createdAt: '', updatedAt: '',
    };
    render(<PersonForm initial={initial} onSubmit={noop} onCancel={noop} />);
    expect((screen.getByTestId('name-input') as HTMLInputElement).value).toBe('Grace Hopper');
    expect((screen.getByTestId('death-year-input') as HTMLInputElement).value).toBe('1992');
    expect(screen.getByRole('button', { name: /update/i })).toBeInTheDocument();
  });

  it('shows the nickname error in the language of the app', async () => {
    await i18n.changeLanguage('th');
    render(<PersonForm onSubmit={noop} onCancel={noop} />);
    await userEvent.click(screen.getByRole('button', { name: 'เพิ่มบุคคล' }));
    expect(await screen.findByText('กรุณาใส่ชื่อที่เรียก')).toBeInTheDocument();
  });

  const optionsOf = (testId: string) =>
    within(screen.getByTestId(testId)).getAllByRole('option').map((o) => o.textContent);

  it('narrows the birthplace from province to district to subdistrict, moving the pin each time', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<PersonForm onSubmit={onSubmit} onCancel={noop} />);
    await user.type(screen.getByTestId('nickname-input'), 'Ada');
    await user.click(screen.getByRole('button', { name: /birth and death/i }));
    const district = screen.getByTestId('birth-district-select');
    const subdistrict = screen.getByTestId('birth-subdistrict-select');
    expect(district).toBeDisabled();

    await user.selectOptions(screen.getByTestId('birth-province-select'), 'Chiang Rai');
    expect(screen.getByTestId('place-status')).toHaveTextContent('Chiang Rai is pinned');
    expect(screen.getByTestId('birth-lat-input')).toHaveValue(19.9105);
    await waitFor(() => expect(district).toBeEnabled());
    expect(optionsOf('birth-district-select')).toHaveLength(19);
    expect(subdistrict).toBeDisabled();

    await user.selectOptions(district, 'Wiang Kaen');
    expect(screen.getByTestId('place-status')).toHaveTextContent('Wiang Kaen is pinned');
    expect(optionsOf('birth-subdistrict-select')).toEqual(['Subdistrict', 'Lai Ngao', 'Muang Yai', 'Po', 'Tha Kham']);

    await user.selectOptions(subdistrict, 'Muang Yai');
    expect(screen.getByTestId('place-status')).toHaveTextContent('Muang Yai is pinned');
    await user.click(screen.getByRole('button', { name: /add person/i }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      birthPlace: 'Muang Yai, Wiang Kaen, Chiang Rai', birthLat: 20.1132, birthLng: 100.5407,
    }), null));

    await user.selectOptions(screen.getByTestId('birth-province-select'), 'Lampang');
    expect(subdistrict).toHaveValue('');
    await user.selectOptions(screen.getByTestId('birth-province-select'), 'Province');
    expect(screen.getByTestId('birth-lat-input')).toHaveValue(null);
  });

  it('opens a saved place in the lists and pins it when it had no pin', async () => {
    await i18n.changeLanguage('th');
    const initial = {
      id: 1, name: 'Ada', nickname: 'Ada', birthLat: null, birthLng: null, birthPlace: 'ม่วงยาย, เวียงแก่น, เชียงราย',
    } as Person;
    render(<PersonForm initial={initial} onSubmit={noop} onCancel={noop} />);
    await waitFor(() => expect(screen.getByTestId('birth-subdistrict-select')).toHaveValue('ม่วงยาย'));
    expect(screen.getByTestId('birth-district-select')).toHaveValue('เวียงแก่น');
    expect(screen.getByTestId('birth-lat-input')).toHaveValue(20.1132);
  });

  it('keeps saved text the lists cannot hold, and its coordinates', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const initial = {
      id: 1, name: 'Ada', nickname: 'Ada', birthLat: 18.28, birthLng: 99.5, birthPlace: 'City Hospital, Lampang',
    } as Person;
    render(<PersonForm initial={initial} onSubmit={onSubmit} onCancel={noop} />);
    expect(await screen.findByTestId('birth-place-input')).toHaveValue('City Hospital, Lampang');
    await user.click(screen.getByRole('button', { name: /update/i }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      birthPlace: 'City Hospital, Lampang', birthLat: 18.28, birthLng: 99.5,
    }), null));
  });

  it('takes any place as text, and keeps coordinates the user entered for it', async () => {
    const user = userEvent.setup();
    render(<PersonForm onSubmit={noop} onCancel={noop} />);
    await user.selectOptions(screen.getByTestId('birth-province-select'), 'other');
    const place = screen.getByTestId('birth-place-input');
    await user.type(place, 'Lampang');
    await waitFor(() => expect(screen.getByTestId('birth-lat-input')).toHaveValue(18.2888));
    await user.type(place, ' hospital');
    await waitFor(() => expect(screen.getByTestId('birth-lat-input')).toHaveValue(null));
    await user.type(screen.getByTestId('birth-lat-input'), '48.85');
    await user.type(screen.getByTestId('birth-lng-input'), '2.35');
    await user.clear(place);
    await user.type(place, 'Paris');
    expect(screen.getByTestId('birth-lat-input')).toHaveValue(48.85);
  });

  it('sends null for a cleared field so an update removes the old value', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const initial = {
      id: 1, name: 'Ada', nickname: 'Ada', gender: null, birthYear: 1815, birthLat: 18.2888, birthLng: 99.4909, birthPlace: 'Lampang', notes: null, createdAt: '', updatedAt: '',
    } as Person;
    render(<PersonForm initial={initial} onSubmit={onSubmit} onCancel={noop} />);
    await user.clear(screen.getByTestId('birth-year-input'));
    await user.selectOptions(screen.getByTestId('birth-province-select'), 'Province');
    await user.click(screen.getByRole('button', { name: /update/i }));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ birthYear: null, birthLat: null, birthLng: null }), null);
    });
  });

  it('takes several phones, emails and accounts, and leaves out empty rows', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<PersonForm onSubmit={onSubmit} onCancel={noop} />);
    await user.type(screen.getByTestId('nickname-input'), 'Ada');
    await user.click(screen.getByRole('button', { name: /work and contact/i }));
    await user.type(screen.getByTestId('job-title-input'), 'Analyst');
    for (const name of ['Phone', 'Phone', 'Email', 'Social media']) await user.click(screen.getByRole('button', { name }));
    const [work, home, , social] = screen.getAllByTestId('contact-channel-row');
    await user.type(within(work).getByLabelText('Phone'), ' 02 000 0000 ');
    await user.type(within(work).getByLabelText('Label'), 'work');
    await user.type(within(home).getByLabelText('Phone'), '081 234 5678');
    await user.selectOptions(within(social).getByLabelText('Type'), 'instagram');
    const account = within(social).getByLabelText('Instagram');
    await user.type(account, 'ada.l');
    await user.click(screen.getByRole('button', { name: /add person/i }));
    expect(await screen.findByText('Paste the link to the Instagram profile')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
    await user.clear(account);
    await user.type(account, 'https://www.instagram.com/ada.l');
    await user.click(screen.getByRole('button', { name: /add person/i }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      jobTitle: 'Analyst',
      contactChannels: [
        { type: 'phone', value: '02 000 0000', label: 'work' },
        { type: 'phone', value: '081 234 5678', label: null },
        { type: 'instagram', value: 'https://www.instagram.com/ada.l', label: null },
      ],
    }), null));
  });

  it('removes one contact and keeps the others', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const initial = {
      id: 1, name: 'Ada', nickname: 'Ada', attributes: {}, jobTitle: 'Analyst',
      contactChannels: [{ type: 'phone', value: '1111', label: null }, { type: 'email', value: 'ada@example.com', label: 'work' }],
    } as unknown as Person;
    render(<PersonForm initial={initial} onSubmit={onSubmit} onCancel={noop} />);
    await user.click(screen.getByRole('button', { name: 'Remove Phone' }));
    await user.clear(screen.getByTestId('job-title-input'));
    await user.click(screen.getByRole('button', { name: /update/i }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      jobTitle: '', contactChannels: [{ type: 'email', value: 'ada@example.com', label: 'work' }],
    }), null));
  });

  it('opens the section that holds an invalid value', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<PersonForm onSubmit={onSubmit} onCancel={noop} />);
    const section = screen.getByRole('button', { name: /birth and death/i });
    expect(section).toHaveAttribute('aria-expanded', 'false');
    await user.type(screen.getByTestId('nickname-input'), 'Ada');
    await user.type(screen.getByTestId('birth-day-input'), '45');
    await user.click(screen.getByRole('button', { name: /add person/i }));
    expect(await screen.findByText('Check the day and year')).toBeInTheDocument();
    expect(section).toHaveAttribute('aria-expanded', 'true');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('asks for a year with the chosen group and submits both', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<PersonForm groups={[RUNNING]} onSubmit={onSubmit} onCancel={noop} />);
    await user.type(screen.getByTestId('nickname-input'), 'Ball');
    await user.click(screen.getByRole('button', { name: 'Running club' }));
    await user.click(screen.getByRole('button', { name: /add person/i }));
    expect(await screen.findByText(/a year between/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
    await user.type(screen.getByTestId('known-year-input'), '2018');
    await user.click(screen.getByRole('button', { name: /add person/i }));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(expect.anything(), { groupName: 'Running club', fromYear: 2018 });
    });
  });

  it('offers the subgroups of a group once it is chosen', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<PersonForm groups={[RUNNING, { id: 2, name: 'Sunday team', sortOrder: 1, parentId: 1 }]} onSubmit={onSubmit} onCancel={noop} />);
    await user.type(screen.getByTestId('nickname-input'), 'Ball');
    expect(screen.queryByRole('button', { name: 'Sunday team' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Running club' }));
    await user.click(screen.getByRole('button', { name: 'Sunday team' }));
    expect(screen.getByRole('button', { name: 'Running club' })).toHaveAttribute('aria-pressed', 'true');
    await user.type(screen.getByTestId('known-year-input'), '2018');
    await user.click(screen.getByRole('button', { name: /add person/i }));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(expect.anything(), { groupName: 'Sunday team', fromYear: 2018 });
    });
  });

  it('stays open with a message when saving fails', async () => {
    const user = userEvent.setup();
    render(<PersonForm onSubmit={() => Promise.reject(new Error('500'))} onCancel={noop} />);
    await user.type(screen.getByTestId('nickname-input'), 'Ada');
    await user.click(screen.getByRole('button', { name: /add person/i }));
    expect(await screen.findByText(/could not save/i)).toBeInTheDocument();
  });
});
