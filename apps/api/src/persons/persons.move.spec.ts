import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { PersonsService } from './persons.service';

const FAMILY = 1;
const CONTACTS = 70;

jest.mock('@wongsorn-labs/atlas-lineage-db', () => ({
  // Person 5 is in the Family, 6 is a contact, 7 is only linked into the Family.
  findPersonById: jest.fn(async (id: number, treeId: number) => {
    const home = { 5: 1, 6: 70 }[id];
    if (id === 7 && treeId === 1) return { id, treeId: 9 };
    return home === treeId ? { id, treeId } : null;
  }),
  findTreeKind: jest.fn(async (id: number) => (id === 70 ? 'contacts' : 'family')),
  findMemberRole: jest.fn(),
  ensureContactsSpace: jest.fn(async () => 70),
  movePerson: jest.fn(),
}));
const db = jest.requireMock('@wongsorn-labs/atlas-lineage-db') as Record<string, jest.Mock>;

const setRoles = (roles: Record<number, string>) =>
  db.findMemberRole.mockImplementation(async (treeId: number) => roles[treeId] ?? null);

describe('PersonsService moves', () => {
  const service = new PersonsService();
  beforeEach(() => {
    jest.clearAllMocks();
    db.movePerson.mockResolvedValue({ ok: true, person: { id: 5 } });
    setRoles({ [FAMILY]: 'owner', [CONTACTS]: 'owner' });
  });

  it("moves a Family's person to the caller's own contacts", async () => {
    await expect(service.moveToContacts(5, FAMILY, 'user-1')).resolves.toEqual({ id: 5 });
    expect(db.ensureContactsSpace).toHaveBeenCalledWith('user-1');
    expect(db.movePerson).toHaveBeenCalledWith(5, FAMILY, { treeId: CONTACTS }, 'user-1');
  });

  it('refuses a person who is only linked into the Family, or already a contact', async () => {
    await expect(service.moveToContacts(7, FAMILY, 'user-1')).rejects.toThrow(ForbiddenException);
    await expect(service.moveToContacts(6, CONTACTS, 'user-1')).rejects.toThrow(BadRequestException);
    expect(db.movePerson).not.toHaveBeenCalled();
  });

  it('refuses to move someone out of a tree the caller cannot edit', async () => {
    setRoles({ [FAMILY]: 'viewer' });
    await expect(service.moveToContacts(5, FAMILY, 'user-1')).rejects.toThrow(ForbiddenException);
    await expect(service.moveToFamily(6, CONTACTS, { newFamilyName: 'Srisuk' }, 'user-1')).rejects.toThrow(NotFoundException);
    expect(db.movePerson).not.toHaveBeenCalled();
  });

  it.each(['has_relationships', 'linked'])('answers 409 when the person is part of a lineage (%s)', async (reason) => {
    db.movePerson.mockResolvedValue({ ok: false, reason });
    await expect(service.moveToContacts(5, FAMILY, 'user-1')).rejects.toThrow(ConflictException);
  });

  it('moves a contact to a new Family', async () => {
    await service.moveToFamily(6, CONTACTS, { newFamilyName: ' Srisuk ' }, 'user-1');
    expect(db.movePerson).toHaveBeenCalledWith(6, CONTACTS, { newFamilyName: 'Srisuk' }, 'user-1');
  });

  it('moves a contact to a Family the caller can edit, and to no other', async () => {
    setRoles({ [CONTACTS]: 'owner', 3: 'editor' });
    await service.moveToFamily(6, CONTACTS, { familyId: 3 }, 'user-1');
    expect(db.movePerson).toHaveBeenCalledWith(6, CONTACTS, { treeId: 3 }, 'user-1');

    db.movePerson.mockClear();
    setRoles({ [CONTACTS]: 'owner', 3: 'viewer' });
    await expect(service.moveToFamily(6, CONTACTS, { familyId: 3 }, 'user-1')).rejects.toThrow(ForbiddenException);
    setRoles({ [CONTACTS]: 'owner' });
    await expect(service.moveToFamily(6, CONTACTS, { familyId: 3 }, 'user-1')).rejects.toThrow(NotFoundException);
    expect(db.movePerson).not.toHaveBeenCalled();
  });

  it('refuses a bad destination, and a person who is not a contact', async () => {
    setRoles({ [FAMILY]: 'owner', [CONTACTS]: 'owner', 3: 'owner' });
    for (const body of [{}, { newFamilyName: '  ' }, { familyId: 3, newFamilyName: 'X' }, { familyId: CONTACTS }]) {
      await expect(service.moveToFamily(6, CONTACTS, body, 'user-1')).rejects.toThrow(BadRequestException);
    }
    await expect(service.moveToFamily(5, FAMILY, { familyId: 3 }, 'user-1')).rejects.toThrow(BadRequestException);
    expect(db.movePerson).not.toHaveBeenCalled();
  });
});
