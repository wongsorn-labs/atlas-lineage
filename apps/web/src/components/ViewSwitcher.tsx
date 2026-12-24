import { Clock, GitBranch, Map as MapIcon, Network, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export type ViewMode = 'map' | 'chart' | 'hierarchy' | 'timeline' | 'people';

const VIEWS = [
  { mode: 'people', icon: Users, labelKey: 'chart.peopleView' },
  { mode: 'hierarchy', icon: GitBranch, labelKey: 'chart.hierarchyView' },
  { mode: 'chart', icon: Network, labelKey: 'chart.chartView' },
  { mode: 'timeline', icon: Clock, labelKey: 'chart.timelineView' },
  { mode: 'map', icon: MapIcon, labelKey: 'chart.mapView' },
] as const satisfies readonly { mode: ViewMode; icon: typeof MapIcon; labelKey: string }[];

interface ViewSwitcherProps {
  value: ViewMode;
  onChange: (mode: ViewMode) => void;
}

/** Picks one of the five views: labelled tabs along the bottom on phones, a floating pill at the top otherwise. */
export function ViewSwitcher({ value, onChange }: ViewSwitcherProps) {
  const { t } = useTranslation();
  return (
    // sm:w-max: centred with left-1/2 it could otherwise use only half the width, and Thai labels wrapped.
    <div className="absolute inset-x-0 bottom-0 z-(--z-dropdown) grid h-16 grid-cols-5 border-t border-border bg-card sm:inset-x-auto sm:top-3 sm:bottom-auto sm:left-1/2 sm:flex sm:h-auto sm:w-max sm:-translate-x-1/2 sm:items-center sm:gap-1 sm:rounded-xl sm:border-t-0 sm:p-1 sm:shadow-(--ring-surface)">
      {VIEWS.map(({ mode, icon: Icon, labelKey }) => (
        <button
          key={mode}
          type="button"
          onClick={() => onChange(mode)}
          className={`flex min-w-0 flex-col items-center justify-center gap-1 text-xs font-medium outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset sm:flex-row sm:gap-1.5 sm:rounded-full sm:px-3 sm:py-1.5 ${
            value === mode
              ? 'text-primary sm:bg-primary sm:text-primary-foreground'
              : 'text-(--text-muted) hover:text-(--text-primary)'
          }`}
          aria-pressed={value === mode}
        >
          <Icon className="size-4.5" aria-hidden="true" />
          <span className="max-w-full truncate">{t(labelKey)}</span>
        </button>
      ))}
    </div>
  );
}
