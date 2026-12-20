import { useMemo } from 'react';
import { useFieldDefinitions } from './useFieldDefinitions';
import { usePeriods } from './usePeriods';
import type { FieldDefinition, KnowledgePeriod } from '@wongsorn-labs/atlas-lineage-shared';
import { groupIdsByPerson, groupNamesByPerson, type SearchContext } from '@/lib/personSearch';

// Stable fallbacks, so the memoised context does not change on every render while loading.
const NO_FIELDS: FieldDefinition[] = [];
const NO_PERIODS: KnowledgePeriod[] = [];

export interface PeopleSearchData extends SearchContext {
  /** The group ids each person is known through, for filtering by group. */
  groupIdsByPerson: Map<number, Set<number>>;
  /**
   * Whether the "known through" periods have loaded. Until they have (or when
   * they failed), the group maps are empty, which would read as "nobody is in
   * any group", so callers must not filter by group on them.
   */
  periodsStatus: 'pending' | 'error' | 'success';
}

/**
 * What person search needs besides the people themselves: field labels and the
 * groups each person is known through. Both are already cached by other views.
 */
export function useSearchContext(treeId: number | null): PeopleSearchData {
  const { data: fieldDefinitions = NO_FIELDS } = useFieldDefinitions(treeId);
  const { data: periods = NO_PERIODS, status: periodsStatus } = usePeriods(treeId);
  const groupsByPerson = useMemo(() => groupNamesByPerson(periods), [periods]);
  const groupIds = useMemo(() => groupIdsByPerson(periods), [periods]);
  return useMemo(
    () => ({ fieldDefinitions, groupsByPerson, groupIdsByPerson: groupIds, periodsStatus }),
    [fieldDefinitions, groupsByPerson, groupIds, periodsStatus],
  );
}
