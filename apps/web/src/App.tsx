import { useEffect, useState } from 'react';
import { AlertCircle, Clock, Loader2, Map as MapIcon, Network, GitBranch, Users, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { FamilyChart } from './components/FamilyChart';
import { MapView } from './components/MapView';
import { HierarchyView } from './components/HierarchyView';
import { TopBar } from './components/TopBar';
import { TimelineView } from './components/TimelineView';
import { PeopleView } from './components/PeopleView';
import { PersonCard } from './components/PersonCard';
import { usePersons } from './hooks/usePersons';
import { useRelationships } from './hooks/useRelationships';
import { useAuth } from './contexts/AuthContext';
import { useTree } from './contexts/TreeContext';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { AuthCallbackPage } from './pages/AuthCallbackPage';
import { hadSession } from './lib/sessionHint';
import type { Person } from '@wongsorn-labs/atlas-lineage-shared';

type ViewMode = 'map' | 'chart' | 'hierarchy' | 'timeline' | 'people';

const VIEWS = [
  { mode: 'map', icon: MapIcon, labelKey: 'chart.mapView' },
  { mode: 'chart', icon: Network, labelKey: 'chart.chartView' },
  { mode: 'hierarchy', icon: GitBranch, labelKey: 'chart.hierarchyView' },
  { mode: 'timeline', icon: Clock, labelKey: 'chart.timelineView' },
  { mode: 'people', icon: Users, labelKey: 'chart.peopleView' },
] as const satisfies readonly { mode: ViewMode; icon: typeof MapIcon; labelKey: string }[];

export default function App() {
  const { user, isLoading: authLoading } = useAuth();
  const { currentTreeId, isLoading: treesLoading } = useTree();
  const personsQuery = usePersons(currentTreeId);
  const relationshipsQuery = useRelationships(currentTreeId);
  const [selectedPerson, setSelectedPerson] = useState<Person | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('hierarchy');
  const { t } = useTranslation();

  const persons = personsQuery.data ?? [];
  const relationships = relationshipsQuery.data ?? [];
  const isLoading = personsQuery.isLoading || relationshipsQuery.isLoading;
  const hasError = personsQuery.isError || relationshipsQuery.isError;

  useEffect(() => {
    if (!selectedPerson) return;
    const nextSelected = persons.find((person) => person.id === selectedPerson.id) ?? null;
    if (nextSelected !== selectedPerson) setSelectedPerson(nextSelected);
  }, [persons, selectedPerson]);

  // The login page has its own path; once signed in, the app lives at `/`.
  useEffect(() => {
    if (user && window.location.pathname === '/login') window.history.replaceState(null, '', '/');
  }, [user]);

  if (window.location.pathname === '/auth/callback') {
    return <AuthCallbackPage />;
  }

  const signedOutPage = window.location.pathname === '/login' ? <LoginPage /> : <LandingPage />;

  // A visitor who never signed in here sees the page at once, not a spinner while the session is checked.
  if (authLoading && !hadSession()) return signedOutPage;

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

  if (!user) return signedOutPage;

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
      <TopBar persons={persons} onSelectPerson={setSelectedPerson} />
      {/* Views fill everything below the top bar; nothing else takes screen width. */}
      <main className="absolute inset-x-0 bottom-0 top-14">
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-(--z-dropdown) glass-card flex items-center gap-1 p-1">
          {VIEWS.map(({ mode, icon: Icon, labelKey }) => (
            <button
              key={mode}
              type="button"
              onClick={() => setViewMode(mode)}
              aria-label={t(labelKey)}
              title={t(labelKey)}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                viewMode === mode ? 'bg-(--gold) text-(--text-primary)' : 'text-(--text-muted) hover:text-(--text-primary)'
              }`}
              aria-pressed={viewMode === mode}
            >
              <Icon className="size-4.5" aria-hidden="true" />
              {/* Five views do not fit a phone with labels, so phones show icons only. */}
              <span className="hidden sm:inline">{t(labelKey)}</span>
            </button>
          ))}
        </div>

        {viewMode === 'people' ? (
          <PeopleView persons={persons} selectedPerson={selectedPerson} onSelectPerson={setSelectedPerson} />
        ) : viewMode === 'timeline' ? (
          <TimelineView persons={persons} onSelectPerson={setSelectedPerson} />
        ) : viewMode === 'hierarchy' ? (
          <HierarchyView treeId={currentTreeId} persons={persons} onSelectPerson={setSelectedPerson} />
        ) : viewMode === 'map' ? (
          <MapView
            persons={persons}
            relationships={relationships}
            selectedPerson={selectedPerson}
            onSelectPerson={setSelectedPerson}
          />
        ) : (
          <FamilyChart
            persons={persons}
            relationships={relationships}
            selectedPerson={selectedPerson}
            onSelectPerson={setSelectedPerson}
          />
        )}
        {selectedPerson && (
          <aside
            data-testid="person-panel"
            aria-label={selectedPerson.nickname ?? selectedPerson.name}
            className="absolute inset-x-3 bottom-3 z-(--z-dropdown) max-h-[60dvh] overflow-y-auto md:inset-x-auto md:right-3 md:top-3 md:bottom-auto md:w-80 md:max-h-[calc(100dvh-4rem)]"
          >
            <div className="mb-2 flex justify-end">
              <button
                type="button"
                className="glass-card flex size-10 items-center justify-center text-(--text-primary)"
                onClick={() => setSelectedPerson(null)}
                aria-label={t('sidebar.closeMenu')}
              >
                <X className="size-4" />
              </button>
            </div>
            <PersonCard person={selectedPerson} onSelect={setSelectedPerson} />
          </aside>
        )}
      </main>
    </div>
  );
}
