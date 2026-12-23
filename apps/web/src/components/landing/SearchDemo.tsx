import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { FieldDefinition, Person } from '@wongsorn-labs/atlas-lineage-shared';
import { describeMatch, searchPeople } from '../../lib/personSearch';
import { Face } from './Face';
import { SAMPLE_PEOPLE } from './samplePeople';

const MAX_RESULTS = 4;

/** The app's own search running over the sample people. */
export function SearchDemo() {
  const { t, i18n } = useTranslation();
  const suggestions = t('landing.search.suggestions', { returnObjects: true }) as string[];
  // Null until the visitor searches, so the first example follows the language.
  const [typed, setTyped] = useState<string | null>(null);
  const query = typed ?? suggestions[0];

  const { persons, context } = useMemo(() => {
    const field = (id: number, key: string) => t(`landing.people.${SAMPLE_PEOPLE[id].id}.${key}`);
    const persons = SAMPLE_PEOPLE.map(
      (_, id) =>
        ({
          id,
          name: field(id, 'full'),
          nickname: field(id, 'name'),
          birthPlace: field(id, 'place'),
          attributes: { work: field(id, 'work') },
        }) as unknown as Person,
    );
    return {
      persons,
      context: {
        fieldDefinitions: [{ key: 'work', label: t('landing.search.workLabel') } as FieldDefinition],
        groupsByPerson: new Map(persons.map((p) => [p.id, [field(p.id, 'group')]])),
      },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i18n.language]);

  const matches = query.trim() ? searchPeople(persons, query, context).slice(0, MAX_RESULTS) : [];

  return (
    <div>
      <label htmlFor="landing-search" className="text-sm text-muted-foreground">{t('landing.search.label')}</label>
      <div className="relative mt-2">
        <Search className="absolute left-5 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <input
          id="landing-search"
          type="search"
          autoComplete="off"
          value={query}
          onChange={(event) => setTyped(event.target.value)}
          className="h-16 w-full rounded-2xl border border-input bg-card pl-14 pr-5 text-xl outline-none focus:border-ring focus:ring-[3px] focus:ring-ring/50"
        />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted-foreground">{t('landing.search.suggestionsLabel')}</span>
        {suggestions.map((word) => (
          <button
            key={word}
            type="button"
            aria-pressed={query === word}
            onClick={() => setTyped(word)}
            className="h-11 rounded-full bg-muted px-4 font-medium hover:bg-primary/15 aria-pressed:bg-primary aria-pressed:text-primary-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            {word}
          </button>
        ))}
      </div>
      <ul className="mt-6 min-h-40 divide-y divide-border" aria-live="polite" data-testid="landing-search-results">
        {matches.map(({ person, reason }) => (
          <li key={person.id} className="flex items-center gap-4 py-3">
            <Face look={SAMPLE_PEOPLE[person.id].look} className="size-14 shrink-0" />
            <div>
              <p className="text-lg font-semibold">{person.nickname}</p>
              <p className="text-muted-foreground">{describeMatch(reason, t) ?? person.name}</p>
            </div>
          </li>
        ))}
        {query.trim() && matches.length === 0 && <li className="py-3 text-muted-foreground">{t('sidebar.noResults')}</li>}
      </ul>
    </div>
  );
}
