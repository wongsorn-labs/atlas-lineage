import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { KnowledgeGroup, TimelinePerson } from '@wongsorn-labs/atlas-lineage-shared';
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

const COWORKERS: KnowledgeGroup = { id: 5, name: 'Coworkers', sortOrder: 0, parentId: null };

const setup = (props: { readOnly?: boolean } = {}, groups = [COWORKERS]) => {
  vi.spyOn(api.timeline, 'people').mockResolvedValue(people);
  vi.spyOn(api.groups, 'list').mockResolvedValue(groups);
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
  await userEvent.selectOptions(screen.getByTestId('period-group-select'), 'Coworkers');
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
    await userEvent.selectOptions(screen.getByTestId('period-group-select'), '+ Add a new group');
    await userEvent.type(screen.getByTestId('period-group'), 'Club');
    await userEvent.click(screen.getByRole('button', { name: /^Beam · Coworkers.*2012.*Edit$/ }));
    await userEvent.click(within(screen.getByTestId('edit-period-dialog')).getByRole('button', { name: 'Delete period' }));
    expect(remove).toHaveBeenCalledWith(2);
    await waitFor(() => expect(screen.queryByTestId('edit-period-dialog')).not.toBeInTheDocument());
    expect(await screen.findByRole('button', { name: 'Save period' })).toBeInTheDocument();
    expect(screen.getByTestId('period-group')).toHaveValue('Club');
  });

  it('creates a subgroup with the people picked from the group', async () => {
    const create = vi.spyOn(api.groups, 'createSubgroup').mockResolvedValue({} as never);
    setup();
    await userEvent.click(await screen.findByRole('button', { name: 'More options for group Coworkers' }));
    await screen.findByRole('menuitem', { name: 'Add subgroup' });
    expect(screen.queryByRole('menuitem', { name: 'Move into another group' })).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Add subgroup' }));
    await userEvent.type(screen.getByTestId('subgroup-name'), ' coworkers');
    await userEvent.click(screen.getByRole('button', { name: 'Create subgroup' }));
    expect(screen.getByRole('alert')).toHaveTextContent('already have a group');
    await userEvent.clear(screen.getByTestId('subgroup-name'));
    await userEvent.type(screen.getByTestId('subgroup-name'), 'Echo');
    await userEvent.click(screen.getByRole('checkbox', { name: /Beam/ }));
    await userEvent.click(screen.getByRole('checkbox', { name: /Win/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Create subgroup' }));
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith({ name: 'Echo', parentId: 5, periodIds: [2, 3] });
    await waitFor(() => expect(screen.queryByTestId('subgroup-dialog')).not.toBeInTheDocument());
  });

  it('shows a subgroup inside its group, and moves groups in and out', async () => {
    const update = vi.spyOn(api.groups, 'update').mockResolvedValue({ merged: false } as never);
    setup({}, [
      COWORKERS,
      { id: 6, name: 'Echo', sortOrder: 1, parentId: 5 },
      { id: 7, name: 'School', sortOrder: 2, parentId: null },
    ]);
    const lane = await screen.findByRole('region', { name: 'Coworkers' });
    expect(within(lane).getByRole('region', { name: 'Echo' })).toBeInTheDocument();
    expect(within(lane).queryByRole('region', { name: 'School' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'More options for group Echo' }));
    await screen.findByRole('menuitem', { name: 'Make it its own group' });
    expect(screen.queryByRole('menuitem', { name: 'Add subgroup' })).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Make it its own group' }));
    expect(update).toHaveBeenLastCalledWith(6, { parentId: null });

    await userEvent.click(screen.getByRole('button', { name: 'More options for group School' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Move into another group' }));
    await userEvent.click(within(screen.getByTestId('move-group-dialog')).getByRole('button', { name: 'Coworkers' }));
    expect(update).toHaveBeenLastCalledWith(7, { parentId: 5 });
  });

  it('lists main groups to pick from, then the subgroups of the one picked', async () => {
    const create = vi.spyOn(api.periods, 'create').mockResolvedValue({} as never);
    setup({}, [COWORKERS, { id: 6, name: 'Echo', sortOrder: 1, parentId: 5 }, { id: 7, name: 'School', sortOrder: 2, parentId: null }]);
    await userEvent.click(await screen.findByRole('button', { name: 'Add period' }));
    await userEvent.click(within(screen.getByTestId('period-person-results')).getByRole('button', { name: /Beam/ }));
    const select = screen.getByLabelText('Group');
    expect(within(select).getAllByRole('option').map((o) => o.textContent)).toEqual(
      ['Choose a group', 'Coworkers', 'School', '+ Add a new group'],
    );
    expect(screen.queryByTestId('period-group')).not.toBeInTheDocument();
    await userEvent.type(screen.getByTestId('period-from'), '2019');
    await userEvent.click(screen.getByRole('button', { name: 'Save period' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Choose a person, a group');

    expect(screen.queryByLabelText('Subgroup')).not.toBeInTheDocument();
    await userEvent.selectOptions(select, 'School');
    expect(screen.queryByLabelText('Subgroup')).not.toBeInTheDocument();
    await userEvent.selectOptions(select, 'Coworkers');
    expect(screen.getByLabelText('Subgroup')).toHaveDisplayValue('Not in a subgroup');
    await userEvent.selectOptions(screen.getByLabelText('Subgroup'), 'Echo');
    expect(select).toHaveDisplayValue('Coworkers');
    await userEvent.click(screen.getByRole('button', { name: 'Save period' }));
    expect(create).toHaveBeenLastCalledWith({ personId: 2, groupName: 'Echo', fromYear: 2019, toYear: null });
  });

  it('offers no change when read-only', async () => {
    setup({ readOnly: true });
    await screen.findByRole('region', { name: 'Coworkers' });
    for (const name of ['Add period', 'Rename']) expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
  });
});
