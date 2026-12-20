import { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { Mail, Trash2, Users, X } from 'lucide-react';
import { inviteTreeMemberSchema } from '@wongsorn-labs/atlas-lineage-shared';
import type { z } from 'zod';
import type {
  FamilyTreeMembership, InviteTreeMemberResult, TreeMemberDetail, TreeRole,
} from '@wongsorn-labs/atlas-lineage-shared';
import { Avatar } from './ui/avatar';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from './ui/dialog';
import { ConfirmDialog } from './ui/confirm-dialog';
import { useAuth } from '../contexts/AuthContext';
import { ApiError } from '../api/client';
import {
  useTreeMembers, useInviteMember, useCancelInvitation, useUpdateMemberRole, useRemoveMember,
} from '@/hooks/useTrees';

const ROLES: TreeRole[] = ['owner', 'editor', 'viewer'];

type FormValues = z.input<typeof inviteTreeMemberSchema>;

type InviteOutcome =
  | { kind: 'added'; email: string }
  | { kind: 'invited'; email: string; emailSent: boolean }
  | { kind: 'already' }
  | { kind: 'error' };

function outcomeOf(result: InviteTreeMemberResult, email: string): InviteOutcome {
  return result.status === 'added'
    ? { kind: 'added', email }
    : { kind: 'invited', email, emailSent: result.emailSent };
}

function RoleSelect({
  value, onChange, disabled, label, testId,
}: { value: TreeRole; onChange: (role: TreeRole) => void; disabled?: boolean; label: string; testId?: string }) {
  const { t } = useTranslation();
  return (
    <Select value={value} onValueChange={(next) => { if (next) onChange(next as TreeRole); }} disabled={disabled}>
      <SelectTrigger aria-label={label} data-testid={testId} className="h-8 w-28 text-xs">
        <SelectValue>{(v: TreeRole | null) => (v ? t(`tree.roles.${v}`) : '')}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {ROLES.map((role) => (
          <SelectItem key={role} value={role}>{t(`tree.roles.${role}`)}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

interface MembersDialogProps {
  tree: FamilyTreeMembership;
}

/**
 * Who is in this group. Everyone sees the members; owners also invite by email, change
 * roles, remove people and cancel invitations that are still waiting for a sign-in.
 */
export function MembersDialog({ tree }: MembersDialogProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [outcome, setOutcome] = useState<InviteOutcome | null>(null);
  const [removeTarget, setRemoveTarget] = useState<TreeMemberDetail | null>(null);
  const isOwner = tree.role === 'owner';

  const membersQuery = useTreeMembers(tree.id, open);
  const invite = useInviteMember(tree.id);
  const cancelInvitation = useCancelInvitation(tree.id);
  const updateRole = useUpdateMemberRole(tree.id);
  const removeMember = useRemoveMember(tree.id);

  const { register, handleSubmit, control, reset, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(inviteTreeMemberSchema),
    defaultValues: { email: '', role: 'viewer' },
  });

  const members = membersQuery.data?.members ?? [];
  const invitations = membersQuery.data?.invitations ?? [];

  const onSubmit = async (values: FormValues) => {
    setOutcome(null);
    const email = values.email.trim().toLowerCase();
    try {
      const result = await invite.mutateAsync({ email, role: values.role });
      setOutcome(outcomeOf(result, email));
      reset({ email: '', role: values.role });
    } catch (err) {
      setOutcome(err instanceof ApiError && err.status === 409 ? { kind: 'already' } : { kind: 'error' });
    }
  };

  const nameOf = (m: TreeMemberDetail) => m.displayName || m.email;

  return (
    <>
      <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (!next) setOutcome(null); }}>
        <DialogTrigger
          render={<button type="button" className="btn-ghost p-1.5" aria-label={t('members.title')} data-testid="members-button" />}
        >
          <Users className="size-4" />
        </DialogTrigger>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display">{t('members.title')}</DialogTitle>
            <p className="text-sm text-(--text-secondary)">{t('members.subtitle', { name: tree.name })}</p>
          </DialogHeader>

          <div className="min-w-0 space-y-4">
            {isOwner && (
              <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-2" data-testid="invite-form">
                <Label htmlFor="invite-email">{t('members.inviteLabel')}</Label>
                <div className="flex gap-2">
                  <Input
                    id="invite-email"
                    type="email"
                    autoComplete="off"
                    data-testid="invite-email-input"
                    placeholder={t('members.emailPlaceholder')}
                    aria-invalid={errors.email ? true : undefined}
                    className="min-w-0 flex-1"
                    {...register('email')}
                  />
                  <Controller
                    name="role"
                    control={control}
                    render={({ field }) => (
                      <RoleSelect value={field.value} onChange={field.onChange} label={t('tree.role')} testId="invite-role-select" />
                    )}
                  />
                </div>
                {errors.email && <p className="text-xs text-(--color-error)">{t('members.emailInvalid')}</p>}
                <p className="text-xs text-(--text-muted)">{t('members.inviteHelp')}</p>
                <Button type="submit" disabled={invite.isPending} className="w-full" data-testid="invite-submit">
                  <Mail className="size-4" aria-hidden="true" />
                  {invite.isPending ? t('saving') : t('members.inviteButton')}
                </Button>
                {outcome && (
                  <p
                    role="status"
                    data-testid="invite-outcome"
                    className={outcome.kind === 'error' || outcome.kind === 'already' ? 'text-xs text-(--color-error)' : 'text-xs text-(--text-secondary)'}
                  >
                    {outcome.kind === 'added' && t('members.added', { email: outcome.email })}
                    {outcome.kind === 'invited' && (outcome.emailSent
                      ? t('members.invitedEmailSent', { email: outcome.email })
                      : t('members.invitedNoEmail', { email: outcome.email }))}
                    {outcome.kind === 'already' && t('members.alreadyMember')}
                    {outcome.kind === 'error' && t('members.inviteError')}
                  </p>
                )}
              </form>
            )}

            <section className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-(--text-muted)">
                {t('members.membersHeading', { count: members.length })}
              </h3>
              {membersQuery.isError && <p className="text-xs text-(--color-error)">{t('members.loadError')}</p>}
              <ul className="space-y-1.5" data-testid="member-list">
                {members.map((m) => {
                  const isSelf = m.userId === user?.id;
                  const canManage = isOwner && !m.isCreator && !isSelf;
                  return (
                    <li
                      key={m.userId}
                      data-testid="member-row"
                      className="flex items-center gap-2 rounded-lg border border-(--border) p-2"
                    >
                      <Avatar name={nameOf(m)} photo={m.avatarUrl} className="h-8 w-8 text-[10px]" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {nameOf(m)}
                          {isSelf && <span className="ml-1.5 text-xs font-normal text-(--text-muted)">{t('members.you')}</span>}
                        </p>
                        <p className="truncate text-xs text-(--text-muted)">
                          {m.displayName ? m.email : null}
                          {m.isCreator && (m.displayName ? ' · ' : '') + t('members.creator')}
                        </p>
                      </div>
                      {canManage ? (
                        <>
                          <RoleSelect
                            value={m.role}
                            onChange={(role) => updateRole.mutate({ userId: m.userId, role })}
                            disabled={updateRole.isPending}
                            label={t('members.roleFor', { name: nameOf(m) })}
                          />
                          <button
                            type="button"
                            className="btn-ghost p-1.5 text-(--color-error)"
                            aria-label={t('members.removeAria', { name: nameOf(m) })}
                            data-testid="remove-member-button"
                            onClick={() => setRemoveTarget(m)}
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </>
                      ) : (
                        <span className="rounded-full bg-(--muted) px-2 py-0.5 text-xs text-(--text-secondary)">
                          {t(`tree.roles.${m.role}`)}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>

            {isOwner && invitations.length > 0 && (
              <section className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-(--text-muted)">
                  {t('members.invitationsHeading')}
                </h3>
                <ul className="space-y-1.5" data-testid="invitation-list">
                  {invitations.map((inv) => (
                    <li
                      key={inv.id}
                      data-testid="invitation-row"
                      className="flex items-center gap-2 rounded-lg border border-dashed border-(--border) p-2"
                    >
                      <Mail className="size-4 flex-shrink-0 text-(--text-muted)" aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm">{inv.email}</p>
                        <p className="text-xs text-(--text-muted)">
                          {t('members.waiting', { role: t(`tree.roles.${inv.role}`) })}
                        </p>
                      </div>
                      <button
                        type="button"
                        className="btn-ghost p-1.5"
                        aria-label={t('members.cancelInviteAria', { email: inv.email })}
                        data-testid="cancel-invitation-button"
                        disabled={cancelInvitation.isPending}
                        onClick={() => cancelInvitation.mutate(inv.id)}
                      >
                        <X className="size-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={removeTarget !== null}
        onOpenChange={(next) => { if (!next) setRemoveTarget(null); }}
        title={removeTarget ? t('members.removeConfirmTitle', { name: nameOf(removeTarget) }) : ''}
        description={t('members.removeConfirmBody')}
        confirmLabel={t('members.removeButton')}
        cancelLabel={t('tree.cancel')}
        isLoading={removeMember.isPending}
        onConfirm={() => {
          if (removeTarget) removeMember.mutate(removeTarget.userId);
        }}
      />
    </>
  );
}
