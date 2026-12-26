import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { FamilyChart } from './components/FamilyChart';
import { MapView } from './components/MapView';
import { HierarchyView } from './components/HierarchyView';
import { TopBar } from './components/TopBar';
import { TimelineView } from './components/TimelineView';
import { PeopleView } from './components/PeopleView';
import { WhatsNewDialog } from './components/WhatsNew';
import { ViewSwitcher, type ViewMode } from './components/ViewSwitcher';
import { PersonPanel } from './components/PersonPanel';
import { usePersons, useTimelinePeople } from './hooks/usePersons';
import { useRelationships } from './hooks/useRelationships';
import { useAuth } from './contexts/AuthContext';
import { useTree } from './contexts/TreeContext';
import { hadSession, rememberSession } from './lib/sessionHint';
import { LandingPage } from './pages/LandingPage';
import { AuthCallbackPage } from './pages/AuthCallbackPage';
import { ConsentPage } from './pages/ConsentPage';
import { CONSENT_PATH } from './lib/signInReturn';
import type { Person, TimelinePerson } from '@wongsorn-labs/atlas-lineage-shared';

const NO_PERSONS: Person[] = [];
const NO_PEOPLE: TimelinePerson[] = [];

export default function App() {
  const { user, isLoading: authLoading } = useAuth();
  const { currentTreeId, isLoading: treesLoading } = useTree();
  const personsQuery = usePersons(currentTreeId);
  const relationshipsQuery = useRelationships(currentTreeId);
  const { data: timelinePeople = NO_PEOPLE } = useTimelinePeople(user != null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('hierarchy');
  const { t } = useTranslation();

  const persons = personsQuery.data ?? NO_PERSONS;
  const relationships = relationshipsQuery.data ?? [];
  const isLoading = personsQuery.isLoading || relationshipsQuery.isLoading;
  const hasError = personsQuery.isError || relationshipsQuery.isError;

  const contacts = useMemo(() => timelinePeople.filter((person) => person.isContact), [timelinePeople]);
  // Kept by id: someone picked on the timeline or found by search may not be in the open Family.
  const selectedPerson = useMemo(
    () => [...persons, ...timelinePeople].find((person) => person.id === selectedId) ?? null,
    [persons, timelinePeople, selectedId],
  );
  const setSelectedPerson = (person: Person | null) => setSelectedId(person?.id ?? null);

  // Switching Family closes the card, unless it is of someone from the Family being opened.
  const shownTreeId = useRef(currentTreeId);
  useEffect(() => {
    if (shownTreeId.current === currentTreeId) return;
    shownTreeId.current = currentTreeId;
    if (selectedPerson?.treeId !== currentTreeId) setSelectedId(null);
  }, [currentTreeId, selectedPerson]);

  useEffect(() => {
    if (!authLoading) rememberSession(user != null);
  }, [authLoading, user]);

  if (window.location.pathname === '/auth/callback') {
    return <AuthCallbackPage />;
  }
  if (window.location.pathname === CONSENT_PATH) return <ConsentPage />;

  // A cold API can take seconds to answer the session check, so visitors get the
  // home page at once and only browsers that were signed in wait for the answer.
  if (!user && !(authLoading && hadSession())) return <LandingPage />;

  if (authLoading) {
    return (
      <div className="flex h-dvh w-screen items-center justify-center bg-(--bg-base) text-(--text-muted)">
        <div className="flex items-center gap-2 text-sm" role="status">
          <Loader2 className="size-4 animate-spin" />
          Loading…
        </div>
      </div>
    );
  }

  if (treesLoading) {
    return (
      <div className="flex h-dvh w-screen items-center justify-center bg-(--bg-base) text-(--text-muted)">
        <div className="flex items-center gap-2 text-sm" role="status">
          <Loader2 className="size-4 animate-spin" />
          {t('app.loading')}
        </div>
      </div>
    );
  }

  if (currentTreeId == null) {
    return (
      <div className="flex h-dvh w-screen items-center justify-center bg-(--bg-base) px-6">
        <div className="glass-card flex max-w-sm flex-col items-center gap-3 p-8 text-center">
          <AlertCircle className="h-8 w-8 text-(--color-error)" />
          <h1 className="font-display text-lg font-semibold text-(--text-primary)">{t('tree.noTreeTitle')}</h1>
          <p className="text-sm text-(--text-secondary)">{t('tree.noTreeBody')}</p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex h-dvh w-screen items-center justify-center bg-(--bg-base) text-(--text-muted)">
        <div className="flex items-center gap-2 text-sm" role="status">
          <Loader2 className="size-4 animate-spin" />
          {t('app.loading')}
        </div>
      </div>
    );
  }

  if (hasError) {
    return (
      <div className="flex h-dvh w-screen items-center justify-center bg-(--bg-base) px-6">
        <div className="glass-card flex max-w-sm flex-col items-center gap-3 p-8 text-center">
          <AlertCircle className="h-8 w-8 text-(--color-error)" />
          <h1 className="font-display text-lg font-semibold text-(--text-primary)">{t('app.errorTitle')}</h1>
          <p className="text-sm text-(--text-secondary)">{t('app.errorBody')}</p>
          <div className="flex gap-2">
            {personsQuery.isError && (
              <button type="button" className="btn-primary" onClick={() => void personsQuery.refetch()}>
                {t('app.retryPeople')}
              </button>
            )}
            {relationshipsQuery.isError && (
              <button type="button" className="btn-secondary" onClick={() => void relationshipsQuery.refetch()}>
                {t('app.retryRelationships')}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-(--bg-base)">
      <TopBar persons={persons} contacts={contacts} everyone={timelinePeople} onSelectPerson={setSelectedPerson} />
      {/* Views fill everything below the top bar; nothing else takes screen width. */}
      <main className="absolute inset-x-0 bottom-0 top-14">
        <ViewSwitcher value={viewMode} onChange={setViewMode} />
        {/* The tabs take the bottom 64px on phones; views and the person sheet sit above them. */}
        <div className="absolute inset-x-0 top-0 bottom-16 sm:bottom-0">
          {viewMode === 'people' ? (
            <PeopleView persons={persons} contacts={contacts} selectedPerson={selectedPerson} onSelectPerson={setSelectedPerson} />
          ) : viewMode === 'timeline' ? (
            <TimelineView onSelectPerson={setSelectedPerson} />
          ) : viewMode === 'hierarchy' ? (
            <HierarchyView treeId={currentTreeId} persons={persons} onSelectPerson={setSelectedPerson} />
          ) : viewMode === 'map' ? (
            <MapView
              key={currentTreeId}
              persons={persons}
              relationships={relationships}
              selectedPerson={selectedPerson}
              onSelectPerson={setSelectedPerson}
            />
          ) : (
            <FamilyChart
              key={currentTreeId}
              persons={persons}
              relationships={relationships}
              selectedPerson={selectedPerson}
              onSelectPerson={setSelectedPerson}
            />
          )}
          {selectedPerson && <PersonPanel person={selectedPerson} onSelect={setSelectedPerson} />}
        </div>
      </main>
      <WhatsNewDialog />
    </div>
  );
}
