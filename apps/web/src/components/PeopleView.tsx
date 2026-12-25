import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { groupTree } from '@wongsorn-labs/atlas-lineage-shared';
import type { KnowledgeGroup, Person } from '@wongsorn-labs/atlas-lineage-shared';
import { Avatar } from './ui/avatar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { useTree } from '../contexts/TreeContext';
import { useGroups } from '@/hooks/useGroups';
import { useSearchContext } from '@/hooks/usePeopleSearch';
import { describeMatch, displayName, searchPeople } from '@/lib/personSearch';

const ALL = 'all';
const NONE = 'none';
const NO_GROUPS: KnowledgeGroup[] = [];

interface PeopleViewProps {
  persons: Person[];
  selectedPerson: Person | null;
  onSelectPerson: (person: Person | null) => void;
  /** The user's contacts, who are in no Family. Leave out to hide the choice of whom to list. */
  contacts?: Person[];
}

const SCOPES = ['family', 'contacts', 'both'] as const;
type Scope = (typeof SCOPES)[number];

/**
 * Everyone in the open Family, the user's contacts, or both, sorted by nickname, narrowed by a filter box (the same
 * matching as the top-bar search) and by the group they are known through.
 */
export function PeopleView({ persons: familyPersons, selectedPerson, onSelectPerson, contacts }: PeopleViewProps) {
  const { t } = useTranslation();
  const { currentTreeId } = useTree();
  const searchContext = useSearchContext(currentTreeId, contacts?.[0]?.treeId);
  const { data: groups = NO_GROUPS } = useGroups();
  const [scope, setScope] = useState<Scope>('family');
  const persons = useMemo(() => {
    if (!contacts || scope === 'family') return familyPersons;
    return scope === 'contacts' ? contacts : [...familyPersons, ...contacts];
  }, [familyPersons, contacts, scope]);
  const contactIds = useMemo(() => new Set(contacts?.map((p) => p.id)), [contacts]);
  const [query, setQuery] = useState('');
  // A picked group that is merged away or deleted falls back to "All groups"
  // instead of a filter that matches nothing it can name.
  const [picked, setGroupFilter] = useState(ALL);

  // Each group is followed by its subgroups, which are also part of what the group itself finds.
  const sortedGroups = useMemo(
    () => groupTree([...groups].sort((a, b) => a.sortOrder - b.sortOrder))
      .flatMap(({ group, children }) => [{ ...group, nested: false }, ...children.map((c) => ({ ...c, nested: true }))]),
    [groups],
  );
  const groupsReady = searchContext.periodsStatus === 'success';
  const groupFilter =
    groupsReady && (picked === NONE || sortedGroups.some((g) => String(g.id) === picked)) ? picked : ALL;
  const groupLabel = (value: string | null) =>
    value === NONE
      ? t('people.noGroup')
      : (sortedGroups.find((g) => String(g.id) === value)?.name ?? t('people.allGroups'));

  const rows = useMemo(() => {
    const inGroup = (person: Person) => {
      if (groupFilter === ALL) return true;
      const ids = searchContext.groupIdsByPerson.get(person.id);
      if (groupFilter === NONE) return !ids || ids.size === 0;
      return ids?.has(Number(groupFilter)) ?? false;
    };
    return searchPeople(persons.filter(inGroup), query, searchContext);
  }, [persons, query, groupFilter, searchContext]);

  const filtering = query.trim() !== '' || groupFilter !== ALL;

  return (
    <div className="h-full overflow-auto bg-(--bg-base) px-4 pt-4 pb-6 sm:pt-16 sm:pb-24" data-testid="people-view">
      <div className="mx-auto max-w-lg space-y-4">
        <header className="space-y-2">
          <h1 className="text-sm font-medium text-(--text-primary)">{t('people.title')}</h1>
          {contacts && (
            <div role="group" aria-label={t('people.scopeAria')} className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1" data-testid="people-scope">
              {SCOPES.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={scope === option}
                  onClick={() => setScope(option)}
                  className={`min-h-10 truncate rounded-md px-2 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:min-h-8 ${
                    scope === option ? 'bg-(--bg-card) font-semibold text-(--text-primary) ring-1 ring-(--border)' : 'text-(--text-muted) hover:text-(--text-primary)'
                  }`}
                >
                  {t(`people.scope.${option}`)}
                </button>
              ))}
            </div>
          )}
          <div className="flex gap-2">
            <div className="relative min-w-0 flex-1">
              <Search
                className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-(--text-muted)"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('people.filterPlaceholder')}
                aria-label={t('people.filterAria')}
                data-testid="people-filter"
                className="input-glass h-10 w-full pl-8 text-base md:text-sm"
              />
            </div>
            <Select
              value={groupFilter}
              onValueChange={(value) => setGroupFilter(value ?? ALL)}
              disabled={!groupsReady}
            >
              <SelectTrigger
                data-testid="people-group-filter"
                aria-label={t('people.groupFilterAria')}
                className="h-10 w-36 text-sm sm:w-44"
              >
                <SelectValue>{groupLabel}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{t('people.allGroups')}</SelectItem>
                {sortedGroups.map((group) => (
                  <SelectItem key={group.id} value={String(group.id)} className={group.nested ? 'pl-11' : undefined}>
                    {group.name}
                  </SelectItem>
                ))}
                <SelectItem value={NONE}>{t('people.noGroup')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <p className="text-xs text-(--text-muted)" aria-live="polite" data-testid="people-count">
            {filtering
              ? t('people.countFiltered', { count: rows.length, total: persons.length })
              : t('people.count', { count: persons.length })}
          </p>
          {searchContext.periodsStatus === 'pending' && (
            <p className="text-xs text-muted-foreground" data-testid="people-groups-status">
              {t('people.groupsLoading')}
            </p>
          )}
          {searchContext.periodsStatus === 'error' && (
            <p className="text-xs text-destructive" role="alert" data-testid="people-groups-status">
              {t('people.groupsError')}
            </p>
          )}
        </header>

        {persons.length === 0 ? (
          <p className="text-sm text-(--text-muted)">{t(scope === 'contacts' ? 'contacts.empty' : 'people.empty')}</p>
        ) : rows.length === 0 ? (
          <p className="text-sm text-(--text-muted)">{t('people.noMatches')}</p>
        ) : (
          <ul className="space-y-2" data-testid="people-list">
            {rows.map(({ person, reason }) => {
              const why = describeMatch(reason, t);
              const groupNames = searchContext.groupsByPerson.get(person.id) ?? [];
              const selected = selectedPerson?.id === person.id;
              return (
                <li key={person.id}>
                  <button
                    type="button"
                    aria-labelledby={`people-name-${person.id}`}
                    aria-describedby={`people-detail-${person.id}`}
                    aria-current={selected ? 'true' : undefined}
                    onClick={() => onSelectPerson(person)}
                    className={`flex min-h-12 w-full items-center gap-3 rounded-xl border bg-(--bg-card) px-3 py-2 text-left transition-colors hover:bg-(--muted) focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 outline-none ${
                      selected ? 'border-(--gold) ring-2 ring-(--gold)/40' : 'border-(--border)'
                    }`}
                  >
                    <Avatar name={displayName(person)} photo={person.photo} className="h-11 w-11 text-sm" />
                    <span className="min-w-0 flex-1">
                      <span
                        id={`people-name-${person.id}`}
                        className="block truncate text-sm font-semibold text-(--text-primary)"
                      >
                        {displayName(person)}
                      </span>
                      <span id={`people-detail-${person.id}`} className="block">
                        {person.nickname && person.name && reason.kind !== 'name' && (
                          <span className="block truncate text-xs text-(--text-muted)">{person.name}</span>
                        )}
                        {scope === 'both' && contactIds.has(person.id) && (
                          <span className="block text-xs text-(--text-secondary)">{t('contacts.label')}</span>
                        )}
                        {why && <span className="block truncate text-xs text-(--text-secondary)">{why}</span>}
                        {groupNames.length > 0 && (
                          <span aria-hidden="true" className="block truncate text-xs text-(--text-muted) sm:hidden">
                            {groupNames.join(' · ')}
                          </span>
                        )}
                        {groupNames.length > 0 && <span className="sr-only">{groupNames.join(', ')}</span>}
                      </span>
                    </span>
                    {groupNames.length > 0 && (
                      <span aria-hidden="true" className="hidden max-w-[45%] shrink-0 flex-wrap justify-end gap-1 sm:flex">
                        {groupNames.slice(0, 2).map((name) => (
                          <span
                            key={name}
                            className="truncate rounded-full bg-(--muted) px-2.5 py-1 text-xs font-medium text-(--text-secondary)"
                          >
                            {name}
                          </span>
                        ))}
                        {groupNames.length > 2 && (
                          <span className="rounded-full bg-(--muted) px-2.5 py-1 text-xs font-medium text-(--text-secondary)">
                            +{groupNames.length - 2}
                          </span>
                        )}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
