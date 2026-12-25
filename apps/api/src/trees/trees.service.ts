import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import {
  findTreesByUser, findTreeById, createTree, updateTree, addTreeMember, findMemberRole,
  softDeleteTree, restoreTree, purgeTree, findTrashedTreesByOwner,
  requestPersonLink, findPersonTreeLinkById, getPersonOriginTreeId, findLinkByPersonAndTree,
  approvePersonLink, rejectPersonLink, unlinkPersonTree, findPendingLinkRequestsForOriginOwner,
  findTreeKind, findTreeMembers, findTreeMember, findTreeInvitations, findProfileByEmail, upsertTreeInvitation,
  deleteTreeInvitation, updateTreeMemberRole, removeTreeMember,
} from '@wongsorn-labs/atlas-lineage-db';
import { normalizeEmail } from '@wongsorn-labs/atlas-lineage-shared';
import type {
  CreateTreeInput, UpdateTreeInput, AddTreeMemberInput, RequestPersonLinkInput, TreeRole,
  InviteTreeMemberInput, InviteTreeMemberResult, TreeMembersOverview,
} from '@wongsorn-labs/atlas-lineage-shared';
import { InvitationMailerService } from './invitation-mailer.service';

@Injectable()
export class TreesService {
  constructor(private readonly mailer: InvitationMailerService) {}

  /** A contacts space is private to one user and is not a Family, so it has no members, links or lifecycle. */
  private async assertFamily(treeId: number) {
    if ((await findTreeKind(treeId)) === 'contacts') {
      throw new BadRequestException('This is a private contacts space, not a Family');
    }
  }

  getTreesForUser(userId: string) {
    return findTreesByUser(userId);
  }

  createTree(input: CreateTreeInput, ownerId: string) {
    return createTree(input, ownerId);
  }

  getTree(treeId: number) {
    return findTreeById(treeId);
  }

  async updateTree(treeId: number, input: UpdateTreeInput) {
    await this.assertFamily(treeId);
    const tree = await updateTree(treeId, input);
    if (!tree) throw new NotFoundException(`Tree #${treeId} not found`);
    return tree;
  }

  async addMember(treeId: number, input: AddTreeMemberInput) {
    await this.assertFamily(treeId);
    const existing = await findTreeMember(treeId, input.userId);
    if (existing?.isCreator) throw new ForbiddenException("The tree's creator cannot be changed or removed");
    return addTreeMember(treeId, input);
  }

  /** Members for everyone in the tree; pending invitations only for owners. */
  async listMembers(treeId: number, callerRole: TreeRole): Promise<TreeMembersOverview> {
    const [members, invitations] = await Promise.all([
      findTreeMembers(treeId),
      callerRole === 'owner' ? findTreeInvitations(treeId) : Promise.resolve([]),
    ]);
    return { members, invitations };
  }

  /**
   * Adds the account that owns this email straight away, or keeps an invitation for an
   * email with no account yet and tries to email them a sign-in link.
   */
  async inviteMember(
    treeId: number, input: InviteTreeMemberInput, invitedBy: string, redirectTo?: string,
  ): Promise<InviteTreeMemberResult> {
    await this.assertFamily(treeId);
    const email = normalizeEmail(input.email);
    const profile = await findProfileByEmail(email);
    if (profile) {
      if (await findMemberRole(treeId, profile.id)) {
        throw new ConflictException('This person is already a member of this tree');
      }
      await addTreeMember(treeId, { userId: profile.id, role: input.role });
      const member = await findTreeMember(treeId, profile.id);
      if (!member) throw new NotFoundException('Member not found');
      return { status: 'added', member };
    }

    const invitation = await upsertTreeInvitation(treeId, email, input.role, invitedBy);
    const emailSent = await this.mailer.sendInvite(email, redirectTo);
    return { status: 'invited', invitation, emailSent };
  }

  async cancelInvitation(treeId: number, invitationId: number) {
    const deleted = await deleteTreeInvitation(treeId, invitationId);
    if (!deleted) throw new NotFoundException(`Invitation #${invitationId} not found`);
    return { deleted: true };
  }

  /** The tree's creator keeps the owner role, and owners don't change their own role. */
  private async assertManageable(treeId: number, userId: string, callerId: string) {
    const member = await findTreeMember(treeId, userId);
    if (!member) throw new NotFoundException('Member not found');
    if (member.isCreator) throw new ForbiddenException("The tree's creator cannot be changed or removed");
    if (userId === callerId) throw new ForbiddenException('You cannot change your own membership');
    return member;
  }

  async changeMemberRole(treeId: number, userId: string, role: TreeRole, callerId: string) {
    await this.assertManageable(treeId, userId, callerId);
    await updateTreeMemberRole(treeId, userId, role);
    const member = await findTreeMember(treeId, userId);
    if (!member) throw new NotFoundException('Member not found');
    return member;
  }

  async removeMember(treeId: number, userId: string, callerId: string) {
    await this.assertManageable(treeId, userId, callerId);
    const removed = await removeTreeMember(treeId, userId);
    if (!removed) throw new NotFoundException('Member not found');
    return { deleted: true };
  }

  getMemberRole(treeId: number, userId: string) {
    return findMemberRole(treeId, userId);
  }

  async deleteTree(treeId: number, callerId: string) {
    await this.assertFamily(treeId);
    const tree = await softDeleteTree(treeId, callerId);
    if (!tree) throw new NotFoundException(`Tree #${treeId} not found`);
    return tree;
  }

  async restoreTree(treeId: number, callerId: string) {
    const tree = await restoreTree(treeId, callerId);
    if (!tree) throw new NotFoundException(`Tree #${treeId} not found`);
    return tree;
  }

  async purgeTree(treeId: number, callerId: string) {
    const purged = await purgeTree(treeId, callerId);
    if (!purged) throw new NotFoundException(`Tree #${treeId} not found`);
    return { deleted: true };
  }

  getTrash(ownerId: string) {
    return findTrashedTreesByOwner(ownerId);
  }

  async requestPersonLink(destinationTreeId: number, input: RequestPersonLinkInput, requestedBy: string) {
    await this.assertFamily(destinationTreeId);
    const result = await requestPersonLink(input.personId, destinationTreeId, requestedBy);
    if (!result.ok) {
      if (result.reason === 'person_not_found') throw new NotFoundException(`Person #${input.personId} not found`);
      throw new ForbiddenException('This person cannot be linked to this tree');
    }
    return result.link;
  }

  getPendingLinkRequests(ownerId: string) {
    return findPendingLinkRequestsForOriginOwner(ownerId);
  }

  getLinkForPerson(treeId: number, personId: number) {
    return findLinkByPersonAndTree(personId, treeId);
  }

  async decidePersonLink(linkId: number, decision: 'approve' | 'reject', callerId: string) {
    const link = await findPersonTreeLinkById(linkId);
    if (!link || link.status !== 'pending') throw new NotFoundException(`Link request #${linkId} not found`);

    const originTreeId = await getPersonOriginTreeId(link.personId);
    const role = originTreeId ? await findMemberRole(originTreeId, callerId) : null;
    if (role !== 'owner') throw new ForbiddenException('Only the origin tree owner can decide this request');

    if (decision === 'reject') {
      await rejectPersonLink(linkId);
      return { deleted: true };
    }
    const approved = await approvePersonLink(linkId);
    if (!approved) throw new NotFoundException(`Link request #${linkId} not found`);
    return approved;
  }

  async unlinkPersonTree(linkId: number, callerId: string) {
    const link = await findPersonTreeLinkById(linkId);
    if (!link) throw new NotFoundException(`Link #${linkId} not found`);

    const originTreeId = await getPersonOriginTreeId(link.personId);
    const [originRole, destinationRole] = await Promise.all([
      originTreeId ? findMemberRole(originTreeId, callerId) : Promise.resolve(null),
      findMemberRole(link.treeId, callerId),
    ]);
    if (originRole !== 'owner' && destinationRole !== 'owner') {
      throw new ForbiddenException('Only the origin or destination tree owner can unlink this person');
    }

    const removed = await unlinkPersonTree(linkId);
    if (!removed) throw new NotFoundException(`Link #${linkId} not found`);
    return { deleted: true };
  }
}
