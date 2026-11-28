import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import type { KnowledgeGroup } from '@wongsorn-labs/atlas-lineage-shared';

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

/**
 * Saves a drag-and-drop order. The list shows the new order immediately and
 * rolls back if saving fails, so dragging feels instant.
 */
export function useReorderGroups(treeId: number | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (groupIds: number[]) => api.groups.reorder(treeId as number, groupIds),
    onMutate: async (groupIds) => {
      await qc.cancelQueries({ queryKey: KEY(treeId) });
      const previous = qc.getQueryData<KnowledgeGroup[]>(KEY(treeId));
      qc.setQueryData<KnowledgeGroup[]>(KEY(treeId), (current = []) =>
        groupIds
          .map((id, index) => {
            const group = current.find((g) => g.id === id);
            return group ? { ...group, sortOrder: index } : null;
          })
          .filter((g): g is KnowledgeGroup => g !== null),
      );
      return { previous };
    },
    onError: (_error, _ids, context) => {
      if (context?.previous) qc.setQueryData(KEY(treeId), context.previous);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: KEY(treeId) }),
  });
}

export function useDeleteGroup(treeId: number | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.groups.delete(id, treeId as number),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY(treeId) }),
  });
}
