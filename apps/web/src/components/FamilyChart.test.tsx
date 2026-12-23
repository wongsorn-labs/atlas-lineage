import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Person, Relationship } from '@wongsorn-labs/atlas-lineage-shared';
import { FamilyChart } from './FamilyChart';

const person = (id: number, nickname: string) => ({ id, nickname, name: nickname, birthYear: null, deathYear: null }) as Person;
const persons = [person(1, 'Mom'), person(2, 'Kid'), person(3, 'Friend')];
const relationships = [{ id: 1, treeId: 1, personId: 1, relatedPersonId: 2, type: 'parent', createdAt: '' }] as Relationship[];

const setup = (rels: Relationship[]) => {
  const onSelectPerson = vi.fn();
  render(<FamilyChart persons={persons} relationships={rels} selectedPerson={null} onSelectPerson={onSelectPerson} />);
  return onSelectPerson;
};

describe('FamilyChart', () => {
  it('lists people with no relationship below the chart instead of in the first generation', async () => {
    const onSelectPerson = setup(relationships);
    const strip = screen.getByRole('region', { name: '1 person not linked to anyone yet' });
    expect(within(screen.getByTestId('chart-svg')).queryByText('Friend')).not.toBeInTheDocument();
    await userEvent.click(within(strip).getByRole('button', { name: 'Friend' }));
    expect(onSelectPerson).toHaveBeenCalledWith(persons[2]);
  });

  it('says how to start a chart when no one is linked', () => {
    setup([]);
    expect(screen.getByText(/No one is linked yet/)).toBeInTheDocument();
    expect(screen.queryByTestId('chart-svg')).not.toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
  });
});
