import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';

const KEY = (treeId: number | null) => ['groups', treeId] as const;

export function useGroups(treeId: number | null) {
  return useQuery({
    queryKey: KEY(treeId),
    queryFn: () => api.groups.list(treeId as number),
    enabled: treeId != null,
  });
}

/** Renaming onto an existing name merges the groups, so periods are refreshed too. */
export function useUpdateGroup(treeId: number | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: { name?: string; sortOrder?: number } }) =>
      api.groups.update(id, treeId as number, data),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KEY(treeId) });
      void qc.invalidateQueries({ queryKey: ['periods', treeId] });
    },
  });
}

export function useDeleteGroup(treeId: number | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.groups.delete(id, treeId as number),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY(treeId) }),
  });
}
