import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Gender, Person } from '@wongsorn-labs/atlas-lineage-shared';
import { RelationshipForm } from './RelationshipForm';

const person = (id: number, nickname: string, name: string, gender: Gender) => ({ id, nickname, name, gender, photo: null, attributes: {} }) as unknown as Person;
const ton = person(1, 'Ton', 'Thana', 'male');
const pom = person(2, 'Pom', 'Wira', 'male');
const nid = person(3, 'Nid', 'Nida', 'female');
const searchContext = { fieldDefinitions: [], groupsByPerson: new Map() };

const setup = (onSubmit = vi.fn(), currentPerson = ton) => {
  render(<RelationshipForm currentPerson={currentPerson} allPersons={[ton, pom, nid]} searchContext={searchContext} onSubmit={onSubmit} onCancel={vi.fn()} />);
  return onSubmit;
};

describe('RelationshipForm', () => {
  it('asks what the other person is to this one, and submits that', async () => {
    const onSubmit = setup();
    await userEvent.click(screen.getByRole('option', { name: 'Pom' }));
    expect(screen.getByText('What is Pom to Ton?')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('option', { name: 'Parent' }));
    expect(screen.getByTestId('relationship-summary')).toHaveTextContent('Pom is a parent of Ton');
    await userEvent.click(screen.getByRole('button', { name: /add relationship/i }));
    expect(onSubmit).toHaveBeenCalledWith({ otherPersonId: 2, type: 'parent', side: 'paternal' });
  });

  it('takes the side from whoever is the parent, and lets the user change it', async () => {
    const onSubmit = setup(vi.fn(), nid);
    await userEvent.click(screen.getByRole('option', { name: 'Ton' }));
    await userEvent.click(screen.getByRole('option', { name: 'Child' }));
    expect(screen.getByTestId('relationship-side-select')).toHaveValue('maternal');
    await userEvent.selectOptions(screen.getByTestId('relationship-side-select'), '');
    await userEvent.click(screen.getByRole('button', { name: /add relationship/i }));
    expect(onSubmit).toHaveBeenCalledWith({ otherPersonId: 1, type: 'child', side: null });
  });

  it('sends no side for a relationship that has none', async () => {
    const onSubmit = setup();
    await userEvent.click(screen.getByRole('option', { name: 'Nid' }));
    await userEvent.click(screen.getByRole('option', { name: 'Parent' }));
    await userEvent.click(screen.getByRole('option', { name: 'Sibling' }));
    await userEvent.click(screen.getByRole('button', { name: /add relationship/i }));
    expect(onSubmit).toHaveBeenCalledWith({ otherPersonId: 3, type: 'sibling', side: null });
  });

  it('finds a person by full name and leaves out the current person', async () => {
    setup();
    expect(screen.queryByRole('option', { name: 'Ton' })).not.toBeInTheDocument();
    await userEvent.type(screen.getByTestId('related-person-search'), 'nida');
    expect(screen.getByRole('option', { name: 'Nid' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Pom' })).not.toBeInTheDocument();
  });

  it('explains what is missing, and what went wrong', async () => {
    const onSubmit = setup(vi.fn().mockRejectedValue(new Error('500')));
    await userEvent.click(screen.getByRole('button', { name: /add relationship/i }));
    expect(screen.getByRole('alert')).toHaveTextContent('Choose a person and how they are related');
    expect(onSubmit).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('option', { name: 'Pom' }));
    await userEvent.click(screen.getByRole('option', { name: 'Sibling' }));
    await userEvent.click(screen.getByRole('button', { name: /add relationship/i }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/could not save/i));
  });
});
