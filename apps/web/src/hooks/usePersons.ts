import { useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { api, type CreatePersonRequest } from '../api/client';
import type { MoveToFamilyInput, UpdatePersonInput } from '@wongsorn-labs/atlas-lineage-shared';

const KEY = (treeId: number | null) => ['persons', treeId] as const;

export function usePersons(treeId: number | null) {
  return useQuery({
    queryKey: KEY(treeId),
    queryFn: () => api.persons.list(treeId as number),
    enabled: treeId != null,
  });
}

/** The Family's list, and everything on the timeline that shows the same people. */
function refreshPeople(qc: QueryClient, treeId: number | null) {
  void qc.invalidateQueries({ queryKey: ['periods'] });
  return Promise.all([
    qc.invalidateQueries({ queryKey: KEY(treeId) }),
    qc.invalidateQueries({ queryKey: ['timeline-people'] }),
  ]);
}

/** Everyone the user can put on their timeline: the people of all their Families, and their contacts. */
export function useTimelinePeople(enabled = true) {
  return useQuery({ queryKey: ['timeline-people'], queryFn: api.timeline.people, enabled });
}

export function useCreatePerson(treeId: number | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreatePersonRequest) => api.persons.create(data, treeId as number),
    onSuccess: () => refreshPeople(qc, treeId),
  });
}

export function useUpdatePerson(treeId: number | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: UpdatePersonInput }) =>
      api.persons.update(id, data, treeId as number),
    onSuccess: () => refreshPeople(qc, treeId),
  });
}

export function useDeletePerson(treeId: number | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.persons.delete(id, treeId as number),
    onSuccess: () => refreshPeople(qc, treeId),
  });
}

/** Moves someone out of a Family to the user's contacts, or a contact into a Family (`to`). */
export function useMovePerson(fromTreeId: number | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, to }: { id: number; to: MoveToFamilyInput | 'contacts' }) =>
      to === 'contacts'
        ? api.persons.moveToContacts(id, fromTreeId as number)
        : api.persons.moveToFamily(id, fromTreeId as number, to),
    // The person leaves one tree for another, which may be new and may gain custom fields.
    onSuccess: () =>
      Promise.all(
        ['persons', 'timeline-people', 'trees', 'field-definitions'].map((key) => qc.invalidateQueries({ queryKey: [key] })),
      ),
  });
}
