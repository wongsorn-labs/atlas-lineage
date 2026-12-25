import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { TreesService } from './trees.service';
import { InvitationMailerService } from './invitation-mailer.service';

const mockTree = {
  id: 1, name: 'Family Tree', description: null, ownerId: 'user-1', deletedAt: null,
  createdAt: '2024-01-01T00:00:00.000Z', updatedAt: '2024-01-01T00:00:00.000Z',
};

jest.mock('@wongsorn-labs/atlas-lineage-db', () => ({
  findTreesByUser: jest.fn(() => []),
  findTreeById: jest.fn((id: number) => (id === 1 ? mockTree : null)),
  createTree: jest.fn((input: unknown) => ({ ...mockTree, ...(input as object) })),
  updateTree: jest.fn((id: number, input: unknown) => (id === 1 ? { ...mockTree, ...(input as object) } : null)),
  addTreeMember: jest.fn(),
  findMemberRole: jest.fn(),
  softDeleteTree: jest.fn((treeId: number) => (treeId === 1 ? { ...mockTree, deletedAt: '2024-06-01T00:00:00.000Z' } : null)),
  restoreTree: jest.fn((treeId: number) => (treeId === 1 ? mockTree : null)),
  purgeTree: jest.fn((treeId: number) => treeId === 1),
  findTrashedTreesByOwner: jest.fn(() => [{ ...mockTree, deletedAt: '2024-06-01T00:00:00.000Z' }]),
  requestPersonLink: jest.fn(),
  findPersonTreeLinkById: jest.fn(),
  getPersonOriginTreeId: jest.fn(),
  findLinkByPersonAndTree: jest.fn(),
  approvePersonLink: jest.fn(),
  rejectPersonLink: jest.fn(),
  unlinkPersonTree: jest.fn(),
  findPendingLinkRequestsForOriginOwner: jest.fn(() => []),
  findTreeKind: jest.fn(() => 'family'),
  findTreeMembers: jest.fn(() => []),
  findTreeMember: jest.fn(),
  findTreeInvitations: jest.fn(() => []),
  findProfileByEmail: jest.fn(),
  upsertTreeInvitation: jest.fn(),
  deleteTreeInvitation: jest.fn(),
  updateTreeMemberRole: jest.fn(),
  removeTreeMember: jest.fn(),
}));

const mailer = { sendInvite: jest.fn() };

const db = jest.requireMock('@wongsorn-labs/atlas-lineage-db') as Record<string, jest.Mock>;

describe('TreesService', () => {
  let service: TreesService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [TreesService, { provide: InvitationMailerService, useValue: mailer }],
    }).compile();
    service = module.get<TreesService>(TreesService);
  });

  it('updateTree returns updated tree', async () => {
    const input = { name: 'Renamed Tree' };
    await expect(service.updateTree(1, input)).resolves.toMatchObject({ id: 1, name: 'Renamed Tree' });
  });

  it('updateTree throws NotFoundException when not found', async () => {
    await expect(service.updateTree(99, { name: 'X' })).rejects.toThrow(NotFoundException);
  });

  it('refuses Family actions on a contacts space, changing nothing', async () => {
    db.findTreeKind.mockResolvedValue('contacts');
    const attempts = [
      service.updateTree(1, { name: 'X' }),
      service.deleteTree(1, 'user-1'),
      service.addMember(1, { userId: 'user-2', role: 'viewer' }),
      service.inviteMember(1, { email: 'a@b.co', role: 'viewer' }, 'user-1'),
      service.requestPersonLink(1, { personId: 5, treeId: 1 }, 'user-1'),
    ];
    for (const attempt of attempts) await expect(attempt).rejects.toThrow(BadRequestException);
    for (const write of ['updateTree', 'softDeleteTree', 'addTreeMember', 'upsertTreeInvitation', 'requestPersonLink']) {
      expect(db[write]).not.toHaveBeenCalled();
    }
    db.findTreeKind.mockResolvedValue('family');
  });

  describe('deleteTree / restoreTree / purgeTree', () => {
    it('deleteTree returns the soft-deleted tree', async () => {
      await expect(service.deleteTree(1, 'user-1')).resolves.toMatchObject({ deletedAt: '2024-06-01T00:00:00.000Z' });
    });

    it('deleteTree throws NotFoundException when softDeleteTree resolves null', async () => {
      await expect(service.deleteTree(99, 'user-1')).rejects.toThrow(NotFoundException);
    });

    it('restoreTree throws NotFoundException when restoreTree resolves null', async () => {
      await expect(service.restoreTree(99, 'user-2')).rejects.toThrow(NotFoundException);
    });

    it('purgeTree returns deleted:true on success', async () => {
      await expect(service.purgeTree(1, 'user-1')).resolves.toEqual({ deleted: true });
    });

    it('purgeTree throws NotFoundException on failure', async () => {
      await expect(service.purgeTree(99, 'user-2')).rejects.toThrow(NotFoundException);
    });

    it('getTrash delegates to findTrashedTreesByOwner', () => {
      expect(service.getTrash('user-1')).toHaveLength(1);
    });
  });

  describe('requestPersonLink', () => {
    it('returns the created link on success', async () => {
      db.requestPersonLink.mockResolvedValue({ ok: true, link: { id: 10, personId: 5, treeId: 2, status: 'pending' } });
      await expect(service.requestPersonLink(2, { personId: 5, treeId: 2 }, 'user-2'))
        .resolves.toMatchObject({ status: 'pending' });
    });

    it('throws NotFoundException when the person does not exist', async () => {
      db.requestPersonLink.mockResolvedValue({ ok: false, reason: 'person_not_found' });
      await expect(service.requestPersonLink(2, { personId: 999, treeId: 2 }, 'user-2')).rejects.toThrow(NotFoundException);
    });

    it('throws ForbiddenException for a duplicate or self-link request', async () => {
      db.requestPersonLink.mockResolvedValue({ ok: false, reason: 'link_already_exists' });
      await expect(service.requestPersonLink(2, { personId: 5, treeId: 2 }, 'user-2')).rejects.toThrow(ForbiddenException);
    });
  });

  describe('decidePersonLink', () => {
    const pendingLink = { id: 10, personId: 5, treeId: 2, status: 'pending', requestedBy: 'user-2', createdAt: '', decidedAt: null };

    it('throws NotFoundException when the link is not pending', async () => {
      db.findPersonTreeLinkById.mockResolvedValue({ ...pendingLink, status: 'approved' });
      await expect(service.decidePersonLink(10, 'approve', 'user-1')).rejects.toThrow(NotFoundException);
    });

    it('throws ForbiddenException when the caller does not own the origin tree', async () => {
      db.findPersonTreeLinkById.mockResolvedValue(pendingLink);
      db.getPersonOriginTreeId.mockResolvedValue(1);
      db.findMemberRole.mockResolvedValue('editor');
      await expect(service.decidePersonLink(10, 'approve', 'user-3')).rejects.toThrow(ForbiddenException);
    });

    it('approves when the caller owns the origin tree', async () => {
      db.findPersonTreeLinkById.mockResolvedValue(pendingLink);
      db.getPersonOriginTreeId.mockResolvedValue(1);
      db.findMemberRole.mockResolvedValue('owner');
      db.approvePersonLink.mockResolvedValue({ ...pendingLink, status: 'approved' });
      await expect(service.decidePersonLink(10, 'approve', 'user-1')).resolves.toMatchObject({ status: 'approved' });
    });

    it('rejects when the caller owns the origin tree', async () => {
      db.findPersonTreeLinkById.mockResolvedValue(pendingLink);
      db.getPersonOriginTreeId.mockResolvedValue(1);
      db.findMemberRole.mockResolvedValue('owner');
      await expect(service.decidePersonLink(10, 'reject', 'user-1')).resolves.toEqual({ deleted: true });
      expect(db.rejectPersonLink).toHaveBeenCalledWith(10);
    });
  });

  describe('unlinkPersonTree', () => {
    const link = { id: 10, personId: 5, treeId: 2, status: 'approved', requestedBy: 'user-2', createdAt: '', decidedAt: '' };

    it('allows the destination tree owner to unlink', async () => {
      db.findPersonTreeLinkById.mockResolvedValue(link);
      db.getPersonOriginTreeId.mockResolvedValue(1);
      db.findMemberRole.mockImplementation((treeId: number, userId: string) =>
        (treeId === 2 && userId === 'user-2' ? 'owner' : null));
      db.unlinkPersonTree.mockResolvedValue(true);
      await expect(service.unlinkPersonTree(10, 'user-2')).resolves.toEqual({ deleted: true });
    });

    it('allows the origin tree owner to unlink', async () => {
      db.findPersonTreeLinkById.mockResolvedValue(link);
      db.getPersonOriginTreeId.mockResolvedValue(1);
      db.findMemberRole.mockImplementation((treeId: number, userId: string) =>
        (treeId === 1 && userId === 'user-1' ? 'owner' : null));
      db.unlinkPersonTree.mockResolvedValue(true);
      await expect(service.unlinkPersonTree(10, 'user-1')).resolves.toEqual({ deleted: true });
    });

    it('throws ForbiddenException for a caller who owns neither side', async () => {
      db.findPersonTreeLinkById.mockResolvedValue(link);
      db.getPersonOriginTreeId.mockResolvedValue(1);
      db.findMemberRole.mockResolvedValue(null);
      await expect(service.unlinkPersonTree(10, 'user-9')).rejects.toThrow(ForbiddenException);
    });
  });

  describe('members and invitations', () => {
    const member = (userId: string, extra: object = {}) => ({
      id: 7, treeId: 1, userId, role: 'viewer', createdAt: '', email: `${userId}@example.com`,
      displayName: null, avatarUrl: null, isCreator: false, ...extra,
    });

    it('listMembers shows invitations to owners only', async () => {
      db.findTreeMembers.mockResolvedValue([member('user-2')]);
      db.findTreeInvitations.mockResolvedValue([{ id: 3, email: 'new@example.com' }]);

      await expect(service.listMembers(1, 'owner')).resolves.toEqual({
        members: [member('user-2')], invitations: [{ id: 3, email: 'new@example.com' }],
      });
      await expect(service.listMembers(1, 'viewer')).resolves.toEqual({ members: [member('user-2')], invitations: [] });
      expect(db.findTreeInvitations).toHaveBeenCalledTimes(1);
    });

    it('inviteMember adds an existing account straight away', async () => {
      db.findProfileByEmail.mockResolvedValue({ id: 'user-2' });
      db.findMemberRole.mockResolvedValue(null);
      db.findTreeMember.mockResolvedValue(member('user-2', { role: 'editor' }));

      const result = await service.inviteMember(1, { email: ' Aunt@Example.com ', role: 'editor' }, 'user-1');

      expect(db.findProfileByEmail).toHaveBeenCalledWith('aunt@example.com');
      expect(db.addTreeMember).toHaveBeenCalledWith(1, { userId: 'user-2', role: 'editor' });
      expect(result).toEqual({ status: 'added', member: member('user-2', { role: 'editor' }) });
      expect(mailer.sendInvite).not.toHaveBeenCalled();
    });

    it('inviteMember refuses someone who is already a member', async () => {
      db.findProfileByEmail.mockResolvedValue({ id: 'user-2' });
      db.findMemberRole.mockResolvedValue('viewer');
      await expect(service.inviteMember(1, { email: 'a@example.com', role: 'viewer' }, 'user-1'))
        .rejects.toThrow(ConflictException);
      expect(db.addTreeMember).not.toHaveBeenCalled();
    });

    it('inviteMember keeps an invitation and emails an unknown address', async () => {
      db.findProfileByEmail.mockResolvedValue(null);
      const invitation = { id: 3, treeId: 1, email: 'new@example.com', role: 'viewer', invitedBy: 'user-1', createdAt: '' };
      db.upsertTreeInvitation.mockResolvedValue(invitation);
      mailer.sendInvite.mockResolvedValue(true);

      const result = await service.inviteMember(1, { email: 'New@example.com', role: 'viewer' }, 'user-1', 'https://app.test/auth/callback');

      expect(db.upsertTreeInvitation).toHaveBeenCalledWith(1, 'new@example.com', 'viewer', 'user-1');
      expect(mailer.sendInvite).toHaveBeenCalledWith('new@example.com', 'https://app.test/auth/callback');
      expect(result).toEqual({ status: 'invited', invitation, emailSent: true });
    });

    it('inviteMember still keeps the invitation when the email fails', async () => {
      db.findProfileByEmail.mockResolvedValue(null);
      db.upsertTreeInvitation.mockResolvedValue({ id: 3 });
      mailer.sendInvite.mockResolvedValue(false);
      await expect(service.inviteMember(1, { email: 'x@example.com', role: 'viewer' }, 'user-1'))
        .resolves.toMatchObject({ status: 'invited', emailSent: false });
    });

    it('cancelInvitation throws NotFoundException for an unknown invitation', async () => {
      db.deleteTreeInvitation.mockResolvedValue(false);
      await expect(service.cancelInvitation(1, 99)).rejects.toThrow(NotFoundException);
      db.deleteTreeInvitation.mockResolvedValue(true);
      await expect(service.cancelInvitation(1, 3)).resolves.toEqual({ deleted: true });
    });

    it('changeMemberRole updates another member', async () => {
      db.findTreeMember.mockResolvedValue(member('user-2'));
      await service.changeMemberRole(1, 'user-2', 'editor', 'user-1');
      expect(db.updateTreeMemberRole).toHaveBeenCalledWith(1, 'user-2', 'editor');
    });

    it("changeMemberRole and removeMember refuse the tree's creator", async () => {
      db.findTreeMember.mockResolvedValue(member('user-9', { isCreator: true, role: 'owner' }));
      await expect(service.changeMemberRole(1, 'user-9', 'viewer', 'user-1')).rejects.toThrow(ForbiddenException);
      await expect(service.removeMember(1, 'user-9', 'user-1')).rejects.toThrow(ForbiddenException);
      expect(db.updateTreeMemberRole).not.toHaveBeenCalled();
      expect(db.removeTreeMember).not.toHaveBeenCalled();
    });

    it('changeMemberRole and removeMember refuse the caller themselves', async () => {
      db.findTreeMember.mockResolvedValue(member('user-1', { role: 'owner' }));
      await expect(service.changeMemberRole(1, 'user-1', 'viewer', 'user-1')).rejects.toThrow(ForbiddenException);
      await expect(service.removeMember(1, 'user-1', 'user-1')).rejects.toThrow(ForbiddenException);
    });

    it('removeMember throws NotFoundException for someone not in the tree', async () => {
      db.findTreeMember.mockResolvedValue(null);
      await expect(service.removeMember(1, 'user-2', 'user-1')).rejects.toThrow(NotFoundException);
    });

    it('removeMember removes another member', async () => {
      db.findTreeMember.mockResolvedValue(member('user-2'));
      db.removeTreeMember.mockResolvedValue(true);
      await expect(service.removeMember(1, 'user-2', 'user-1')).resolves.toEqual({ deleted: true });
    });

    it("addMember refuses to change the tree's creator", async () => {
      db.findTreeMember.mockResolvedValue(member('user-9', { isCreator: true }));
      await expect(service.addMember(1, { userId: 'user-9', role: 'viewer' })).rejects.toThrow(ForbiddenException);
      expect(db.addTreeMember).not.toHaveBeenCalled();
    });
  });
});
