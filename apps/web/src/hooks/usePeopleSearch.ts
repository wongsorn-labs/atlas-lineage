import { useMemo } from 'react';
import { useFieldDefinitions } from './useFieldDefinitions';
import { usePeriods } from './usePeriods';
import type { FieldDefinition, KnowledgePeriod } from '@wongsorn-labs/atlas-lineage-shared';
import { groupNamesByPerson, type SearchContext } from '@/lib/personSearch';

// Stable fallbacks, so the memoised context does not change on every render while loading.
const NO_FIELDS: FieldDefinition[] = [];
const NO_PERIODS: KnowledgePeriod[] = [];

/**
 * What person search needs besides the people themselves: field labels and the
 * groups each person is known through. Both are already cached by other views.
 */
export function useSearchContext(treeId: number | null): SearchContext {
  const { data: fieldDefinitions = NO_FIELDS } = useFieldDefinitions(treeId);
  const { data: periods = NO_PERIODS } = usePeriods(treeId);
  const groupsByPerson = useMemo(() => groupNamesByPerson(periods), [periods]);
  return useMemo(() => ({ fieldDefinitions, groupsByPerson }), [fieldDefinitions, groupsByPerson]);
}
