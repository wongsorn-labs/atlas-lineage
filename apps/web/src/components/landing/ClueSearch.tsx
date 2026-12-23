import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Avatar } from '../ui/avatar';
import { useSearchContext } from '@/hooks/usePeopleSearch';
import { describeMatch, displayName, searchPeople } from '@/lib/personSearch';
import { PlaybackButton } from './PlaybackButton';
import type { SampleTree } from './sampleTree';
import { usePlayback } from './usePlayback';

const CLUES = ['allergy', 'group', 'place', 'work'] as const;
const MAX_RESULTS = 3;
const KEYSTROKE_MS = 85;
const READ_MS = 2400;

/**
 * The app's own search on the sample tree, started from half-remembered clues
 * instead of a name. Each result says what matched, as it does in the app.
 * Until the visitor takes over, it types its way through the clues once.
 */
export function ClueSearch({ sample }: { sample: SampleTree }) {
  const { t } = useTranslation();
  const context = useSearchContext(sample.tree.id);
  // A clue is kept by key, so switching language switches its query too.
  const [clue, setClue] = useState<(typeof CLUES)[number] | null>(CLUES[0]);
  const [typed, setTyped] = useState('');
  const fullQuery = clue ? t(`landing.clues.${clue}.query`) : typed;
  // How much of the clue's query the demonstration has typed so far; null once it is complete.
  const [typedLength, setTypedLength] = useState<number | null>(null);
  const playback = usePlayback(CLUES.length);
  const { playing, running, step } = playback;
  // Whoever stops it mid-word gets the whole clue, not half of one.
  const query = typedLength === null || !playing ? fullQuery : fullQuery.slice(0, typedLength);

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(
      () => {
        if (typedLength !== null) {
          const next = typedLength + 1;
          setTypedLength(next < fullQuery.length ? next : null);
          if (next >= fullQuery.length) step();
          return;
        }
        setClue(CLUES[(clue ? CLUES.indexOf(clue) + 1 : 0) % CLUES.length]);
        setTypedLength(0);
      },
      typedLength === null ? READ_MS : KEYSTROKE_MS,
    );
    return () => clearTimeout(timer);
  }, [running, step, clue, typedLength, fullQuery]);

  const matches = query.trim() ? searchPeople(sample.persons, query, context).slice(0, MAX_RESULTS) : [];

  return (
    <div {...playback.props} role="group" aria-label={t('landing.search.title')} className="glass-card p-4 sm:p-6" data-testid="clue-search">
      <h2 className="font-display text-lg font-semibold">{t('landing.search.title')}</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {CLUES.map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={clue === key}
            onClick={() => {
              setClue(key);
              setTypedLength(null);
            }}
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
            setTypedLength(null);
            setTyped(e.target.value);
          }}
          placeholder={t('sidebar.searchPlaceholder')}
          aria-label={t('landing.search.inputAria')}
          className="input-glass h-12 w-full pl-10 text-base"
        />
      </div>

      {/* Tall enough for three results, so the page never jumps between clues. */}
      <div className="landing-stage mt-2 min-h-48" aria-live={playing ? 'off' : 'polite'}>
        {query.trim() !== '' && matches.length === 0 && (
          <p className="px-2 py-3 text-sm text-muted-foreground">{t('sidebar.noResults')}</p>
        )}
        <ul>
          {matches.map(({ person, reason }) => {
            const why = describeMatch(reason, t);
            return (
              <li key={person.id} className="flex min-h-16 items-center gap-3 border-b border-border px-1 last:border-b-0">
                <Avatar name={person.nickname ?? person.name} className="size-10 text-sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{displayName(person)}</span>
                  <span className="block truncate text-sm text-muted-foreground">{why ?? person.name}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="mt-2 flex min-h-10 items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">{t('landing.sampleNote')}</p>
        <PlaybackButton playback={playback} />
      </div>
    </div>
  );
}
