import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import type { CreateTreeInput, UpdateTreeInput, InviteTreeMemberInput, TreeRole } from '@wongsorn-labs/atlas-lineage-shared';

export function useCreateTree() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateTreeInput) => api.trees.create(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['trees'] }),
  });
}

export function useUpdateTree() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ treeId, data }: { treeId: number; data: UpdateTreeInput }) =>
      api.trees.update(treeId, data),
    onSuccess: () => {
      // The timeline names the Family beside each person.
      void qc.invalidateQueries({ queryKey: ['timeline-people'] });
      return qc.invalidateQueries({ queryKey: ['trees'] });
    },
  });
}

export function useTrashedTrees() {
  return useQuery({
    queryKey: ['trees', 'trash'],
    queryFn: api.trees.trash,
  });
}

export function useDeleteTree() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (treeId: number) => api.trees.delete(treeId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['trees'] });
      // Its people leave or rejoin the timeline.
      qc.invalidateQueries({ queryKey: ['timeline-people'] });
      qc.invalidateQueries({ queryKey: ['periods'] });
    },
  });
}

export function useRestoreTree() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (treeId: number) => api.trees.restore(treeId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['trees'] });
      // Its people leave or rejoin the timeline.
      qc.invalidateQueries({ queryKey: ['timeline-people'] });
      qc.invalidateQueries({ queryKey: ['periods'] });
    },
  });
}

export function usePurgeTree() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (treeId: number) => api.trees.purge(treeId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['trees', 'trash'] }),
  });
}

export function useTreeMembers(treeId: number | null, enabled = true) {
  return useQuery({
    queryKey: ['trees', treeId, 'members'],
    queryFn: () => api.trees.members(treeId!),
    enabled: enabled && treeId != null,
  });
}

export function useInviteMember(treeId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: InviteTreeMemberInput) => api.trees.invite(treeId, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['trees', treeId, 'members'] }),
  });
}

export function useCancelInvitation(treeId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (invitationId: number) => api.trees.cancelInvitation(treeId, invitationId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['trees', treeId, 'members'] }),
  });
}

export function useUpdateMemberRole(treeId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: TreeRole }) => api.trees.updateMemberRole(treeId, userId, role),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['trees', treeId, 'members'] }),
  });
}

export function useRemoveMember(treeId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => api.trees.removeMember(treeId, userId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['trees', treeId, 'members'] }),
  });
}
