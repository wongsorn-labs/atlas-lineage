import { useState } from 'react';
import { Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Avatar } from '../ui/avatar';
import { useSearchContext } from '@/hooks/usePeopleSearch';
import { describeMatch, displayName, searchPeople } from '@/lib/personSearch';
import { SAMPLE_TREE_ID, type SampleTree } from './sampleTree';

const CLUES = ['allergy', 'group', 'place', 'work'] as const;
const MAX_RESULTS = 3;

/**
 * The app's own search on the sample tree, started from half-remembered clues
 * instead of a name. Each result says what matched, as it does in the app.
 */
export function ClueSearch({ sample }: { sample: SampleTree }) {
  const { t } = useTranslation();
  const context = useSearchContext(SAMPLE_TREE_ID);
  // A clue is kept by key, so switching language switches its query too.
  const [clue, setClue] = useState<(typeof CLUES)[number] | null>(CLUES[0]);
  const [typed, setTyped] = useState('');
  const query = clue ? t(`landing.clues.${clue}.query`) : typed;
  const matches = query.trim() ? searchPeople(sample.persons, query, context).slice(0, MAX_RESULTS) : [];

  return (
    <section aria-label={t('landing.search.title')} className="glass-card p-4 sm:p-6" data-testid="clue-search">
      <h2 className="font-display text-lg font-semibold">{t('landing.search.title')}</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {CLUES.map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={clue === key}
            onClick={() => setClue(key)}
            className={`min-h-10 rounded-full border px-3.5 text-sm font-medium outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 ${
              clue === key
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-input text-foreground hover:bg-muted'
            }`}
          >
            {t(`landing.clues.${key}.label`)}
          </button>
        ))}
      </div>

      <div className="relative mt-4">
        <Search className="absolute left-3 top-1/2 size-4.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setClue(null);
            setTyped(e.target.value);
          }}
          placeholder={t('sidebar.searchPlaceholder')}
          aria-label={t('landing.search.inputAria')}
          className="input-glass h-12 w-full pl-10 text-base"
        />
      </div>

      {/* Tall enough for three results, so the page never jumps between clues. */}
      <div className="mt-2 min-h-48" aria-live="polite">
        {query.trim() !== '' && matches.length === 0 && (
          <p className="px-2 py-3 text-sm text-muted-foreground">{t('sidebar.noResults')}</p>
        )}
        <ul>
          {matches.map(({ person, reason }) => {
            const why = describeMatch(reason, t);
            return (
              <li key={person.id} className="flex min-h-16 items-center gap-3 border-b border-border px-1 last:border-b-0">
                <Avatar name={person.name} className="size-10 text-sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{displayName(person)}</span>
                  <span className="block truncate text-sm text-muted-foreground">{why ?? person.name}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
      <p className="text-xs text-muted-foreground">{t('landing.sampleNote')}</p>
    </section>
  );
}
