import { expectedShape, findMissing } from './check-schema';

describe('check-schema', () => {
  it('reads tables, columns and enums from schema.ts', () => {
    const shape = expectedShape();
    expect(shape.tables.persons).toEqual(expect.arrayContaining(['id', 'tree_id', 'birth_place']));
    expect(shape.tables.tree_invitations).toContain('invited_by');
    expect(shape.enums.tree_role).toEqual(['owner', 'editor', 'viewer']);
  });

  it('finds nothing missing when the database has more than the code needs', () => {
    const actual = expectedShape();
    actual.tables.persons.push('left_over');
    actual.tables.other = ['id'];
    expect(findMissing(expectedShape(), actual)).toEqual([]);
  });

  it('names each missing table, column, enum and enum value', () => {
    const actual = expectedShape();
    delete actual.tables.tree_invitations;
    actual.tables.persons = actual.tables.persons.filter((column) => column !== 'photo');
    delete actual.enums.gender;
    actual.enums.tree_role = ['owner', 'editor'];
    expect(findMissing(expectedShape(), actual)).toEqual([
      'table tree_invitations',
      'column persons.photo',
      'enum value tree_role.viewer',
      'enum gender',
    ]);
  });
});
