import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Person, Relationship } from '@wongsorn-labs/atlas-lineage-shared';
import { api, ApiError } from '../api/client';
import { PersonCard } from './PersonCard';

const state = vi.hoisted(() => ({
  trees: [{ id: 1, name: 'Jaidee family', role: 'owner' }] as { id: number; name: string; role: string }[],
  setCurrentTreeId: vi.fn(),
}));
vi.mock('../contexts/TreeContext', () => ({ useTree: () => ({ currentTreeId: 1, trees: state.trees, setCurrentTreeId: state.setCurrentTreeId }) }));
vi.mock('../contexts/AuthContext', () => ({ useAuth: () => ({ user: { contactsTreeId: 70 } }) }));

const person = (id: number, nickname: string) => ({ id, nickname, name: nickname, treeId: 1, gender: null, photo: null, attributes: {} }) as unknown as Person;
const ball = person(1, 'Ball');
const nueng = person(2, 'Nueng');

const NUENG_IS_PARENT: Relationship[] = [
  { id: 7, treeId: 1, personId: 2, relatedPersonId: 1, type: 'parent', side: null, createdAt: '' },
];

const setup = ({ relationships = NUENG_IS_PARENT, ...props }: { person?: Person; readOnly?: boolean; relationships?: Relationship[] } = {}) => {
  vi.spyOn(api.persons, 'list').mockResolvedValue([ball, nueng]);
  vi.spyOn(api.relationships, 'byPerson').mockResolvedValue(relationships);
  const onSelect = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PersonCard person={ball} onSelect={onSelect} {...props} />
    </QueryClientProvider>,
  );
  return onSelect;
};

afterEach(() => vi.restoreAllMocks());

describe('PersonCard', () => {
  it('opens a relative from their row, and closes from the header', async () => {
    const onSelect = setup();
    await userEvent.click(await screen.findByRole('button', { name: /Nueng Parent/ }));
    expect(onSelect).toHaveBeenLastCalledWith(nueng);
    await userEvent.click(screen.getByRole('button', { name: 'Close card' }));
    expect(onSelect).toHaveBeenLastCalledWith(null);
  });

  it('links the contacts that can be opened and shows the job title and age', async () => {
    const year = new Date().getFullYear() - 30;
    setup({
      person: {
        ...ball, birthYear: year, jobTitle: 'Accountant',
        contactChannels: [
          { type: 'phone', value: '081 234 5678', label: 'work' },
          { type: 'facebook', value: 'https://www.facebook.com/ball.j', label: null },
          { type: 'website', value: 'javascript:alert(1)', label: null },
        ],
      } as Person,
    });
    expect(await screen.findByTestId('person-job-title')).toHaveTextContent('Accountant');
    expect(screen.getByRole('link', { name: '081 234 5678' })).toHaveAttribute('href', 'tel:0812345678');
    // Icons replace the words on screen, but not for a screen reader.
    expect(screen.getByText('Phone')).toHaveClass('sr-only');
    const profile = screen.getByRole('link', { name: 'Facebook, facebook.com/ball.j' });
    expect(profile).toHaveAttribute('href', 'https://www.facebook.com/ball.j');
    expect(profile).toHaveTextContent('');
    expect(screen.getByText('javascript:alert(1)').closest('a')).toBeNull();
    expect(screen.getByTestId('person-age')).toHaveTextContent('(about 30 years old)');
  });

  it('keeps every delete action behind the more menu', async () => {
    setup();
    await screen.findByTestId('relationship-badge');
    expect(screen.queryByTestId('delete-person-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('delete-relationship-button')).not.toBeInTheDocument();

    await userEvent.click(screen.getByTestId('person-more-button'));
    await userEvent.click(await screen.findByTestId('remove-relationships-item'));
    await userEvent.click(await screen.findByTestId('delete-relationship-button'));
    expect(await screen.findByText('Remove this relationship?')).toBeInTheDocument();
  });

  it('asks before deleting the person', async () => {
    const remove = vi.spyOn(api.persons, 'delete').mockResolvedValue(undefined as never);
    setup();
    await userEvent.click(screen.getByTestId('person-more-button'));
    await userEvent.click(await screen.findByTestId('delete-person-button'));
    expect(remove).not.toHaveBeenCalled();
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(remove).toHaveBeenCalledWith(1, 1));
  });

  it('adds a group the person is known through from the card', async () => {
    const create = vi.spyOn(api.periods, 'create').mockResolvedValue({} as never);
    setup();
    await userEvent.click(screen.getByTestId('add-known-button'));
    expect(screen.getByRole('heading', { name: 'How do you know Ball?' })).toBeInTheDocument();
    expect(screen.queryByTestId('period-person')).not.toBeInTheDocument();
    await userEvent.type(screen.getByTestId('period-group'), 'Running club');
    await userEvent.type(screen.getByTestId('period-from'), '2018');
    await userEvent.click(screen.getByRole('button', { name: 'Save period' }));
    await waitFor(() => expect(create).toHaveBeenCalledWith({ personId: 1, groupName: 'Running club', fromYear: 2018, toYear: null }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('changes the years of a saved period, and closes an ongoing one', async () => {
    vi.spyOn(api.periods, 'list').mockResolvedValue([
      { id: 3, personId: 1, groupId: 5, groupName: 'Running club', fromYear: 2018, toYear: null, createdAt: '' },
    ]);
    const update = vi.spyOn(api.periods, 'update').mockResolvedValue({ id: 3 });
    setup();
    await userEvent.click(await screen.findByTestId('edit-period-button'));
    const from = screen.getByTestId('period-from');
    const save = screen.getByRole('button', { name: 'Save changes' });
    expect(screen.getByLabelText('Group')).toHaveDisplayValue('Running club');
    expect(from).toHaveValue(2018);
    await userEvent.clear(from);
    await userEvent.type(from, '2016');
    await userEvent.click(screen.getByRole('checkbox', { name: 'Still in touch' }));

    await userEvent.click(save);
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a to year');
    await userEvent.type(screen.getByTestId('period-to'), '2015');
    await userEvent.click(save);
    expect(screen.getByRole('alert')).toHaveTextContent('cannot be before');
    expect(update).not.toHaveBeenCalled();

    await userEvent.clear(screen.getByTestId('period-to'));
    await userEvent.type(screen.getByTestId('period-to'), '2020');
    await userEvent.click(save);
    await waitFor(() => expect(update).toHaveBeenCalledWith(3, { groupName: 'Running club', fromYear: 2016, toYear: 2020 }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  describe('for someone who is not in the open family', () => {
    const win = { ...person(9, 'Win'), name: 'Winai Srisuk', treeId: 70 };
    const show = (extra: object) => {
      vi.spyOn(api.persons, 'list').mockResolvedValue([ball]);
      vi.spyOn(api.relationships, 'byPerson').mockResolvedValue([]);
      vi.spyOn(api.timeline, 'people').mockResolvedValue([{ ...win, viaTreeId: 70, familyName: null, isContact: true, ...extra }]);
      const onSelect = vi.fn();
      render(
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <PersonCard person={win} onSelect={onSelect} />
        </QueryClientProvider>,
      );
    };

    it('says a contact is one, offers no relationship, and moves them to a family of their surname', async () => {
      const move = vi.spyOn(api.persons, 'moveToFamily').mockResolvedValue(win);
      show({});
      expect(await screen.findByTestId('person-origin')).toHaveTextContent('Contact');
      expect(screen.queryByTestId('add-relationship-button')).not.toBeInTheDocument();
      expect(screen.getByTestId('edit-person-button')).toBeInTheDocument();

      await userEvent.click(screen.getByTestId('person-more-button'));
      await userEvent.click(await screen.findByTestId('move-person-button'));
      expect(await screen.findByTestId('move-new-name')).toHaveValue('Srisuk family');
      await userEvent.click(screen.getByTestId('move-submit'));
      await waitFor(() => expect(move).toHaveBeenCalledWith(9, 70, { newFamilyName: 'Srisuk family' }));
      await waitFor(() => expect(screen.queryByTestId('move-submit')).not.toBeInTheDocument());
    });

    it('names another family, opens it on request, and keeps a viewer from editing', async () => {
      state.trees = [{ id: 1, name: 'Jaidee family', role: 'owner' }, { id: 70, name: 'Srisuk family', role: 'viewer' }];
      show({ familyName: 'Srisuk family', isContact: false });
      expect(await screen.findByTestId('person-origin')).toHaveTextContent('Srisuk family');
      await waitFor(() => expect(screen.queryByTestId('edit-person-button')).not.toBeInTheDocument());
      expect(screen.queryByTestId('person-more-button')).not.toBeInTheDocument();
      // The timeline is the viewer's own.
      expect(screen.getByTestId('add-known-button')).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Open this tree' }));
      expect(state.setCurrentTreeId).toHaveBeenCalledWith(70);
      state.trees = [{ id: 1, name: 'Jaidee family', role: 'owner' }];
    });
  });

  it('moves someone without relationships to contacts, and says why when it cannot', async () => {
    setup({ relationships: [] });
    const move = vi.spyOn(api.persons, 'moveToContacts').mockRejectedValue(new ApiError('linked', 409));
    await userEvent.click(screen.getByTestId('person-more-button'));
    await userEvent.click(await screen.findByTestId('move-person-button'));
    await userEvent.click(await screen.findByTestId('move-submit'));
    expect(move).toHaveBeenCalledWith(1, 1);
    expect(await screen.findByRole('alert')).toHaveTextContent(/still have relationships, or are linked/);
  });

  it('does not offer to move someone who has relationships', async () => {
    setup();
    await screen.findByTestId('relationship-badge');
    await userEvent.click(screen.getByTestId('person-more-button'));
    await screen.findByTestId('delete-person-button');
    expect(screen.queryByTestId('move-person-button')).not.toBeInTheDocument();
  });

  it('shows no editing actions when read-only', async () => {
    setup({ readOnly: true });
    await screen.findByTestId('relationship-badge');
    for (const id of ['person-more-button', 'edit-person-button', 'add-relationship-button', 'add-known-button']) {
      expect(screen.queryByTestId(id)).not.toBeInTheDocument();
    }
  });

  it('saves the chosen person as the parent, not the person on the card', async () => {
    const create = vi.spyOn(api.relationships, 'create').mockResolvedValue({} as never);
    setup();
    await userEvent.click(screen.getByTestId('add-relationship-button'));
    await userEvent.click(await screen.findByRole('option', { name: 'Nueng' }));
    await userEvent.click(screen.getByRole('option', { name: 'Parent' }));
    await userEvent.click(screen.getByRole('button', { name: /^add relationship$/i }));
    // A row's type is personId's role toward relatedPersonId.
    await waitFor(() => expect(create).toHaveBeenCalledWith({ personId: 2, relatedPersonId: 1, type: 'parent', side: null }, 1));
  });
});
