import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import type { CreateSubgroupInput, KnowledgeGroup } from '@wongsorn-labs/atlas-lineage-shared';

/** The signed-in user's own timeline: the same whichever Family is open. */
const KEY = ['groups'] as const;

export function useGroups() {
  return useQuery({
    queryKey: KEY,
    queryFn: () => api.groups.list(),
  });
}

/** Creating a subgroup can move periods into it, so periods are refreshed too. */
export function useCreateSubgroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateSubgroupInput) => api.groups.createSubgroup(data),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KEY });
      void qc.invalidateQueries({ queryKey: ['periods'] });
    },
  });
}

/** Renaming onto an existing name merges the groups, so periods are refreshed too. */
export function useUpdateGroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: { name?: string; sortOrder?: number; parentId?: number | null } }) =>
      api.groups.update(id, data),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KEY });
      void qc.invalidateQueries({ queryKey: ['periods'] });
    },
  });
}

/**
 * Saves a drag-and-drop order. The list shows the new order immediately and
 * rolls back if saving fails, so dragging feels instant.
 */
export function useReorderGroups() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (groupIds: number[]) => api.groups.reorder(groupIds),
    onMutate: async (groupIds) => {
      await qc.cancelQueries({ queryKey: KEY });
      const previous = qc.getQueryData<KnowledgeGroup[]>(KEY);
      qc.setQueryData<KnowledgeGroup[]>(KEY, (current = []) =>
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
      if (context?.previous) qc.setQueryData(KEY, context.previous);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useDeleteGroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.groups.delete(id),
    // Subgroups of a deleted group move to the top, which changes how their periods are named.
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KEY });
      void qc.invalidateQueries({ queryKey: ['periods'] });
    },
  });
}
