import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import type { CreatePeriodInput, UpdatePeriodInput } from '@wongsorn-labs/atlas-lineage-shared';

/** The signed-in user's own timeline: the same whichever Family is open. */
const KEY = ['periods'] as const;

export function usePeriods() {
  return useQuery({
    queryKey: KEY,
    queryFn: () => api.periods.list(),
  });
}

export function useCreatePeriod() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreatePeriodInput) => api.periods.create(data),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KEY });
      void qc.invalidateQueries({ queryKey: ['groups'] });
    },
  });
}

export function useUpdatePeriod() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: UpdatePeriodInput }) => api.periods.update(id, data),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KEY });
      void qc.invalidateQueries({ queryKey: ['groups'] });
    },
  });
}

export function useDeletePeriod() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.periods.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}
