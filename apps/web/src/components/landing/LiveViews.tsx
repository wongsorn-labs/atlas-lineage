import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Person } from '@wongsorn-labs/atlas-lineage-shared';
import { FamilyChart } from '../FamilyChart';
import { HierarchyView } from '../HierarchyView';
import { MapView } from '../MapView';
import { PeopleView } from '../PeopleView';
import { PersonPanel } from '../PersonPanel';
import { TimelineView } from '../TimelineView';
import { ViewSwitcher, type ViewMode } from '../ViewSwitcher';
import type { SampleTree } from './sampleTree';

/** The app's five views, the real components, working on the sample tree. */
export function LiveViews({ sample }: { sample: SampleTree }) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<ViewMode>('hierarchy');
  // Kept by id, so an open card follows a language switch.
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selected = sample.persons.find((p) => p.id === selectedId) ?? null;
  const setSelected = (person: Person | null) => setSelectedId(person?.id ?? null);
  const shared = { persons: sample.persons, selectedPerson: selected, onSelectPerson: setSelected };

  return (
    <div>
      <p className="min-h-14 max-w-2xl text-base text-muted-foreground sm:min-h-7" aria-live="polite">
        {t(`landing.views.${mode}`)}
      </p>
      {/* isolate: the views stack by the app's z-index scale, which must not climb over the page header. */}
      <div
        data-testid="live-views"
        className="relative isolate mt-4 h-[32rem] overflow-hidden rounded-xl bg-background shadow-(--ring-surface) sm:h-[38rem]"
      >
        <ViewSwitcher value={mode} onChange={setMode} />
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
      <p className="mt-3 text-xs text-muted-foreground">{t('landing.sampleNote')}</p>
    </div>
  );
}
