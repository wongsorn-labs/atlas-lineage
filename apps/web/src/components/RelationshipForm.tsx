import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { displayName, searchPeople, type SearchContext } from '@/lib/personSearch';
import { cn } from '@/lib/utils';
import type { LineSide, Person, RelationshipType } from '@wongsorn-labs/atlas-lineage-shared';

const TYPES: RelationshipType[] = ['parent', 'child', 'sibling', 'spouse', 'partner'];

export interface RelationshipFormValues {
  otherPersonId: number;
  /** What the other person is to the current one: `parent` means the other person is the parent. */
  type: RelationshipType;
  side: LineSide | null;
}

interface RelationshipFormProps {
  currentPerson: Person;
  allPersons: Person[];
  searchContext: SearchContext;
  /** A rejected promise keeps the form open with a "could not save" message. */
  onSubmit: (values: RelationshipFormValues) => void | Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
}

/** A parent's gender says which side of the child's family they are on. */
function sideOf(parent: Person | null): LineSide | null {
  if (parent?.gender === 'male') return 'paternal';
  if (parent?.gender === 'female') return 'maternal';
  return null;
}

export function RelationshipForm({ currentPerson, allPersons, searchContext, onSubmit, onCancel, isLoading }: RelationshipFormProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [other, setOther] = useState<Person | null>(null);
  const [type, setType] = useState<RelationshipType | null>(null);
  // Undefined until the user picks a side, so the default can follow the chosen person.
  const [chosenSide, setChosenSide] = useState<LineSide | null | undefined>(undefined);
  const [error, setError] = useState<'required' | 'save' | null>(null);

  const others = useMemo(() => allPersons.filter((p) => p.id !== currentPerson.id), [allPersons, currentPerson.id]);
  const matches = useMemo(() => searchPeople(others, query, searchContext), [others, query, searchContext]);

  const name = displayName(currentPerson);
  const hasSide = type === 'parent' || type === 'child';
  const side = !hasSide ? null : chosenSide !== undefined ? chosenSide : sideOf(type === 'parent' ? other : currentPerson);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!other || !type) {
      setError('required');
      return;
    }
    setError(null);
    try {
      await onSubmit({ otherPersonId: other.id, type, side });
    } catch {
      setError('save');
    }
  };

  if (others.length === 0) return <p className="text-sm text-muted-foreground">{t('relationship.noOthers')}</p>;

  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-4">
      <div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            className="h-11 pl-9 md:h-9"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('relationship.searchPlaceholder')}
            aria-label={t('relationship.searchPlaceholder')}
            data-testid="related-person-search"
          />
        </div>
        <div
          role="listbox"
          aria-label={t('relationship.addTitle', { name })}
          data-testid="related-person-select"
          className="mt-2 grid max-h-56 grid-cols-4 gap-1 overflow-y-auto p-1"
        >
          {matches.map(({ person }) => {
            const selected = person.id === other?.id;
            return (
              <button
                key={person.id}
                type="button"
                role="option"
                aria-selected={selected}
                title={person.name}
                onClick={() => setOther(person)}
                className={cn(
                  'flex min-w-0 flex-col items-center gap-1 rounded-xl border px-1 py-2 text-sm font-medium outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50',
                  selected ? 'border-primary bg-(--gold-muted)' : 'border-transparent',
                )}
              >
                <Avatar name={displayName(person)} photo={person.photo} className="size-12 text-base" />
                <span className="w-full truncate text-center">{displayName(person)}</span>
              </button>
            );
          })}
        </div>
        {matches.length === 0 && <p className="px-1 text-sm text-muted-foreground">{t('sidebar.noResults')}</p>}
      </div>

      <div>
        <p id="relationship-question" className="pb-2 text-sm font-semibold">
          {other ? t('relationship.question', { other: displayName(other), name }) : t('relationship.questionEmpty')}
        </p>
        <div role="listbox" aria-labelledby="relationship-question" data-testid="relationship-type-select" className="flex flex-wrap gap-2">
          {TYPES.map((option) => (
            <button
              key={option}
              type="button"
              role="option"
              aria-selected={option === type}
              disabled={!other}
              onClick={() => setType(option)}
              className={cn(
                'min-h-10 rounded-full border px-4 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50',
                option === type ? 'border-transparent bg-primary text-primary-foreground' : 'border-border enabled:hover:bg-muted',
              )}
            >
              {t(`relationship.types.${option}`)}
            </button>
          ))}
        </div>
      </div>

      {hasSide && (
        <div>
          <Label htmlFor="relationship-side">{t('relationship.side')}</Label>
          <select
            id="relationship-side"
            data-testid="relationship-side-select"
            className="h-11 w-full rounded-lg border border-input bg-transparent px-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:h-9 md:text-sm"
            value={side ?? ''}
            onChange={(e) => setChosenSide((e.target.value || null) as LineSide | null)}
          >
            <option value="">{t('relationship.sideUnknown')}</option>
            <option value="paternal">{t('relationship.sidePaternal')}</option>
            <option value="maternal">{t('relationship.sideMaternal')}</option>
          </select>
        </div>
      )}

      {other && type && (
        <div className="flex items-center justify-center gap-3 rounded-xl bg-muted p-3" aria-live="polite" data-testid="relationship-summary">
          <Avatar name={displayName(other)} photo={other.photo} />
          <p className="min-w-0 break-words text-center text-sm font-medium">{t(`relationship.summary_${type}`, { other: displayName(other), name })}</p>
          <Avatar name={name} photo={currentPerson.photo} />
        </div>
      )}

      <DialogFooter className="flex-wrap">
        {error && (
          <p role="alert" className="w-full text-sm text-destructive">
            {t(error === 'save' ? 'person.saveFailed' : 'relationship.required')}
          </p>
        )}
        <Button type="button" variant="outline" className="h-11 px-4 md:h-9" onClick={onCancel}>
          {t('relationship.cancel')}
        </Button>
        <Button type="submit" disabled={isLoading} className="h-11 flex-1 md:h-9">
          {isLoading ? t('saving') : t('relationship.addButton')}
        </Button>
      </DialogFooter>
    </form>
  );
}
