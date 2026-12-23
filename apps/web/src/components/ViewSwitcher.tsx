import { Clock, GitBranch, Map as MapIcon, Network, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export type ViewMode = 'map' | 'chart' | 'hierarchy' | 'timeline' | 'people';

const VIEWS = [
  { mode: 'map', icon: MapIcon, labelKey: 'chart.mapView' },
  { mode: 'chart', icon: Network, labelKey: 'chart.chartView' },
  { mode: 'hierarchy', icon: GitBranch, labelKey: 'chart.hierarchyView' },
  { mode: 'timeline', icon: Clock, labelKey: 'chart.timelineView' },
  { mode: 'people', icon: Users, labelKey: 'chart.peopleView' },
] as const satisfies readonly { mode: ViewMode; icon: typeof MapIcon; labelKey: string }[];

interface ViewSwitcherProps {
  value: ViewMode;
  onChange: (mode: ViewMode) => void;
}

/** The pill that floats over the top of the view area and picks one of the five views. */
export function ViewSwitcher({ value, onChange }: ViewSwitcherProps) {
  const { t } = useTranslation();
  return (
    // w-max: centred with left-1/2 it could otherwise use only half the width, and Thai labels wrapped.
    <div className="absolute top-3 left-1/2 w-max -translate-x-1/2 z-(--z-dropdown) glass-card flex items-center gap-1 p-1">
      {VIEWS.map(({ mode, icon: Icon, labelKey }) => (
        <button
          key={mode}
          type="button"
          onClick={() => onChange(mode)}
          aria-label={t(labelKey)}
          title={t(labelKey)}
          className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
            value === mode ? 'bg-primary text-primary-foreground' : 'text-(--text-muted) hover:text-(--text-primary)'
          }`}
          aria-pressed={value === mode}
        >
          <Icon className="size-4.5" aria-hidden="true" />
          {/* Five views do not fit a phone with labels, so phones show icons only. */}
          <span className="hidden sm:inline">{t(labelKey)}</span>
        </button>
      ))}
    </div>
  );
}
