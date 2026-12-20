import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { FamilyTreeMembership, TreeMemberDetail, TreeMembersOverview } from '@wongsorn-labs/atlas-lineage-shared';
import { MembersDialog } from './MembersDialog';
import { ApiError } from '../api/client';
import {
  useTreeMembers, useInviteMember, useCancelInvitation, useUpdateMemberRole, useRemoveMember,
} from '@/hooks/useTrees';

vi.mock('@/hooks/useTrees');
const { useAuth } = vi.hoisted(() => ({ useAuth: vi.fn() }));
vi.mock('../contexts/AuthContext', () => ({ useAuth }));

const ownerTree: FamilyTreeMembership = {
  id: 1, name: 'Wongsorn family', description: null, ownerId: 'user-1', deletedAt: null,
  createdAt: '', updatedAt: '', role: 'owner',
};
const viewerTree: FamilyTreeMembership = { ...ownerTree, role: 'viewer' };

const member = (userId: string, extra: Partial<TreeMemberDetail> = {}): TreeMemberDetail => ({
  id: 1, treeId: 1, userId, role: 'viewer', createdAt: '', email: `${userId}@example.com`,
  displayName: null, avatarUrl: null, isCreator: false, ...extra,
});

const overview: TreeMembersOverview = {
  members: [
    member('user-1', { role: 'owner', isCreator: true }),
    member('user-2', { role: 'editor', displayName: 'Aunt Mai' }),
  ],
  invitations: [{ id: 9, treeId: 1, email: 'cousin@example.com', role: 'viewer', invitedBy: 'user-1', createdAt: '' }],
};

const invite = vi.fn();
const cancel = vi.fn();
const updateRole = vi.fn();
const remove = vi.fn();

function mutation(fn: ReturnType<typeof vi.fn>) {
  return { mutate: fn, mutateAsync: fn, isPending: false } as never;
}

beforeEach(() => {
  vi.clearAllMocks();
  useAuth.mockReturnValue({ user: { id: 'user-1', email: 'user-1@example.com' } });
  vi.mocked(useTreeMembers).mockReturnValue({ data: overview, isError: false } as never);
  vi.mocked(useInviteMember).mockReturnValue(mutation(invite));
  vi.mocked(useCancelInvitation).mockReturnValue(mutation(cancel));
  vi.mocked(useUpdateMemberRole).mockReturnValue(mutation(updateRole));
  vi.mocked(useRemoveMember).mockReturnValue(mutation(remove));
});

async function openDialog(tree = ownerTree) {
  const user = userEvent.setup();
  render(<MembersDialog tree={tree} />);
  await user.click(screen.getByTestId('members-button'));
  return user;
}

describe('MembersDialog', () => {
  it('lists members, marks the creator and the caller, and shows pending invitations', async () => {
    await openDialog();

    const rows = screen.getAllByTestId('member-row');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('user-1@example.com');
    expect(rows[0]).toHaveTextContent('(you)');
    expect(rows[0]).toHaveTextContent('Created this group');
    expect(rows[1]).toHaveTextContent('Aunt Mai');
    expect(screen.getByTestId('invitation-row')).toHaveTextContent('cousin@example.com');
  });

  it('lets an owner remove other members but not the creator or themselves', async () => {
    const user = await openDialog();

    const rows = screen.getAllByTestId('member-row');
    expect(within(rows[0]).queryByTestId('remove-member-button')).not.toBeInTheDocument();
    await user.click(within(rows[1]).getByTestId('remove-member-button'));
    await user.click(screen.getByRole('button', { name: 'Remove' }));

    expect(remove).toHaveBeenCalledWith('user-2');
  });

  it('invites by email and reports a new invitation', async () => {
    invite.mockResolvedValue({ status: 'invited', invitation: { id: 10 }, emailSent: true });
    const user = await openDialog();

    await user.type(screen.getByTestId('invite-email-input'), ' New@Example.com ');
    await user.click(screen.getByTestId('invite-submit'));

    await waitFor(() => {
      expect(invite).toHaveBeenCalledWith({ email: 'new@example.com', role: 'viewer' });
      expect(screen.getByTestId('invite-outcome')).toHaveTextContent('Invitation sent to new@example.com');
    });
  });

  it('says so when the invited person already has an account', async () => {
    invite.mockResolvedValue({ status: 'added', member: member('user-3') });
    const user = await openDialog();

    await user.type(screen.getByTestId('invite-email-input'), 'user-3@example.com');
    await user.click(screen.getByTestId('invite-submit'));

    await waitFor(() => expect(screen.getByTestId('invite-outcome')).toHaveTextContent('user-3@example.com is now a member.'));
  });

  it('explains a duplicate invite', async () => {
    invite.mockRejectedValue(new ApiError('already a member', 409));
    const user = await openDialog();

    await user.type(screen.getByTestId('invite-email-input'), 'user-2@example.com');
    await user.click(screen.getByTestId('invite-submit'));

    await waitFor(() => expect(screen.getByTestId('invite-outcome')).toHaveTextContent('already a member'));
  });

  it('does not submit an invalid email', async () => {
    const user = await openDialog();

    await user.type(screen.getByTestId('invite-email-input'), 'not-an-email');
    await user.click(screen.getByTestId('invite-submit'));

    await waitFor(() => expect(screen.getByText('Enter a valid email address')).toBeInTheDocument());
    expect(invite).not.toHaveBeenCalled();
  });

  it('cancels a pending invitation', async () => {
    const user = await openDialog();
    await user.click(screen.getByTestId('cancel-invitation-button'));
    expect(cancel).toHaveBeenCalledWith(9);
  });

  it('shows a read-only list to viewers', async () => {
    vi.mocked(useTreeMembers).mockReturnValue({ data: { ...overview, invitations: [] }, isError: false } as never);
    await openDialog(viewerTree);

    expect(screen.queryByTestId('invite-form')).not.toBeInTheDocument();
    expect(screen.queryByTestId('remove-member-button')).not.toBeInTheDocument();
    expect(screen.getAllByTestId('member-row')).toHaveLength(2);
  });
});
