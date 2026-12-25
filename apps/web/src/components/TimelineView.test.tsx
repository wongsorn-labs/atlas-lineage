import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { TimelinePerson } from '@wongsorn-labs/atlas-lineage-shared';
import { api } from '../api/client';
import { TimelineView } from './TimelineView';

vi.mock('../contexts/AuthContext', () => ({ useAuth: () => ({ user: { contactsTreeId: 70 } }) }));

const person = (id: number, nickname: string, familyName: string | null): TimelinePerson =>
  ({
    id, nickname, name: nickname, treeId: familyName ? id : 70, viaTreeId: familyName ? id : 70,
    familyName, isContact: familyName === null, photo: null, attributes: {}, birthPlace: null,
  }) as unknown as TimelinePerson;
const people = [person(1, 'Ada', 'Jaidee family'), person(2, 'Beam', 'Srisuk family'), person(3, 'Win', null)];
const period = (id: number, personId: number) =>
  ({ id, personId, groupId: 5, groupName: 'Coworkers', fromYear: 2010 + id, toYear: null, createdAt: '' });

const setup = (props: { readOnly?: boolean } = {}) => {
  vi.spyOn(api.timeline, 'people').mockResolvedValue(people);
  vi.spyOn(api.groups, 'list').mockResolvedValue([{ id: 5, name: 'Coworkers', sortOrder: 0 }]);
  vi.spyOn(api.periods, 'list').mockResolvedValue([period(1, 1), period(2, 2), period(3, 3)]);
  const onSelect = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TimelineView onSelectPerson={onSelect} {...props} />
    </QueryClientProvider>,
  );
  return onSelect;
};

const fillAndSave = async () => {
  await userEvent.type(screen.getByTestId('period-group'), 'Coworkers');
  await userEvent.type(screen.getByTestId('period-from'), '2019');
  await userEvent.click(screen.getByRole('button', { name: 'Save period' }));
};

afterEach(() => vi.restoreAllMocks());

describe('TimelineView', () => {
  it('puts people of several families and contacts in one group, each with where they are from', async () => {
    const onSelect = setup();
    const lane = await screen.findByRole('region', { name: 'Coworkers' });
    for (const label of [/^Ada, .*Jaidee family$/, /^Beam, .*Srisuk family$/, /^Win, .*Contact$/]) {
      expect(within(lane).getByRole('button', { name: label })).toBeInTheDocument();
    }
    await userEvent.click(within(lane).getByRole('button', { name: /^Beam, / }));
    expect(onSelect).toHaveBeenCalledWith(people[1]);
  });

  it('adds a period for someone found by name in another family', async () => {
    const create = vi.spyOn(api.periods, 'create').mockResolvedValue({} as never);
    setup();
    await userEvent.click(await screen.findByRole('button', { name: 'Add period' }));
    await userEvent.type(screen.getByTestId('period-person'), 'bea');
    const results = within(screen.getByTestId('period-person-results'));
    expect(results.queryByText('Ada')).not.toBeInTheDocument();
    await userEvent.click(results.getByRole('button', { name: /Beam.*Srisuk family/ }));
    await fillAndSave();
    expect(create).toHaveBeenCalledWith({ personId: 2, groupName: 'Coworkers', fromYear: 2019, toYear: null });
  });

  it('adds someone new as a contact, once, even when saving the period fails first', async () => {
    const createPerson = vi.spyOn(api.persons, 'create').mockResolvedValue({ id: 40 } as never);
    const create = vi.spyOn(api.periods, 'create').mockRejectedValueOnce(new Error('offline')).mockResolvedValue({} as never);
    setup();
    await userEvent.click(await screen.findByRole('button', { name: 'Add period' }));
    await userEvent.type(screen.getByTestId('period-person'), 'Somying');
    await userEvent.click(screen.getByRole('button', { name: /Add “Somying” as a contact/ }));
    expect(createPerson).not.toHaveBeenCalled();
    await fillAndSave();
    expect(await screen.findByRole('alert')).toHaveTextContent('offline');
    await userEvent.click(screen.getByRole('button', { name: 'Save period' }));
    await waitFor(() => expect(screen.queryByTestId('period-person-chosen')).not.toBeInTheDocument());
    expect(createPerson).toHaveBeenCalledTimes(1);
    expect(createPerson).toHaveBeenCalledWith({ nickname: 'Somying' }, 70);
    expect(create).toHaveBeenLastCalledWith({ personId: 40, groupName: 'Coworkers', fromYear: 2019, toYear: null });
  });

  it('deletes a period from the list in the add dialog, which comes back with what was typed', async () => {
    const remove = vi.spyOn(api.periods, 'delete').mockResolvedValue(undefined as never);
    setup();
    await userEvent.click(await screen.findByRole('button', { name: 'Add period' }));
    await userEvent.type(screen.getByTestId('period-group'), 'Club');
    await userEvent.click(screen.getByRole('button', { name: /^Beam · Coworkers.*2012.*Edit$/ }));
    await userEvent.click(within(screen.getByTestId('edit-period-dialog')).getByRole('button', { name: 'Delete period' }));
    expect(remove).toHaveBeenCalledWith(2);
    await waitFor(() => expect(screen.queryByTestId('edit-period-dialog')).not.toBeInTheDocument());
    expect(await screen.findByRole('button', { name: 'Save period' })).toBeInTheDocument();
    expect(screen.getByTestId('period-group')).toHaveValue('Club');
  });

  it('offers no change when read-only', async () => {
    setup({ readOnly: true });
    await screen.findByRole('region', { name: 'Coworkers' });
    for (const name of ['Add period', 'Rename']) expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
  });
});
