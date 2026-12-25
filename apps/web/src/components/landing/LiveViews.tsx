import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Person } from '@wongsorn-labs/atlas-lineage-shared';
import { FamilyChart } from '../FamilyChart';
import { HierarchyView } from '../HierarchyView';
import { MapView } from '../MapView';
import { PeopleView } from '../PeopleView';
import { PersonPanel } from '../PersonPanel';
import { TimelineView } from '../TimelineView';
import { ViewSwitcher, type ViewMode } from '../ViewSwitcher';
import { PlaybackButton } from './PlaybackButton';
import type { SampleTree } from './sampleTree';
import { usePlayback } from './usePlayback';

/** The map is left for visitors to open, so its tiles are fetched only for people who want them. */
const TOUR: readonly ViewMode[] = ['hierarchy', 'chart', 'timeline', 'people'];
const VIEW_MS = 4000;

/**
 * The app's five views, the real components, working on the sample tree. Until
 * the visitor takes over, it tours the views once.
 */
export function LiveViews({ sample }: { sample: SampleTree }) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<ViewMode>('hierarchy');
  // Kept by id, so an open card follows a language switch.
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selected = sample.persons.find((p) => p.id === selectedId) ?? null;
  const setSelected = (person: Person | null) => setSelectedId(person?.id ?? null);
  const playback = usePlayback(TOUR.length);
  const { running, step } = playback;

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => {
      setMode(TOUR[(TOUR.indexOf(mode) + 1) % TOUR.length]);
      step();
    }, VIEW_MS);
    return () => clearTimeout(timer);
  }, [running, step, mode]);

  const shared = { persons: sample.persons, selectedPerson: selected, onSelectPerson: setSelected };

  return (
    <div {...playback.props}>
      <p className="min-h-14 max-w-2xl text-base text-muted-foreground sm:min-h-7" aria-live={playback.playing ? 'off' : 'polite'}>
        {t(`landing.views.${mode}`)}
      </p>
      {/* isolate: the views stack by the app's z-index scale, which must not climb over the page header. */}
      <div
        data-testid="live-views"
        className="landing-stage relative isolate mt-4 h-[32rem] overflow-hidden rounded-xl bg-background shadow-(--ring-surface) sm:h-[38rem]"
      >
        <ViewSwitcher value={mode} onChange={setMode} />
        <div className="absolute inset-x-0 top-0 bottom-16 sm:bottom-0">
          {mode === 'people' ? (
            <PeopleView {...shared} />
          ) : mode === 'timeline' ? (
            <TimelineView persons={sample.persons} onSelectPerson={setSelected} />
          ) : mode === 'hierarchy' ? (
            <HierarchyView treeId={sample.tree.id} persons={sample.persons} onSelectPerson={setSelected} />
          ) : mode === 'map' ? (
            <MapView {...shared} relationships={sample.relationships} embedCountry="THA" />
          ) : (
            <FamilyChart {...shared} persons={sample.family} relationships={sample.relationships} />
          )}
          {selected && <PersonPanel person={selected} onSelect={setSelected} sample />}
        </div>
      </div>
      <div className="mt-2 flex min-h-10 items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">{t('landing.sampleNote')}</p>
        <PlaybackButton playback={playback} />
      </div>
    </div>
  );
}
