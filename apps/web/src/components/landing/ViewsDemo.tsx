import { useRef, useState, type KeyboardEvent } from 'react';
import { Clock, GitBranch, Map as MapIcon, Network, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Face } from './Face';
import { NEIGHBOURS_PATH, THAILAND_PATH, mapPosition } from './landMap';
import { SAMPLE_PEOPLE, type SampleId, type SamplePerson } from './samplePeople';

type DemoView = 'chart' | 'hierarchy' | 'map' | 'timeline' | 'people';
interface Spot {
  x: number;
  y: number;
}

const VIEWS = [
  { id: 'chart', icon: Network, labelKey: 'chart.chartView' },
  { id: 'hierarchy', icon: GitBranch, labelKey: 'chart.hierarchyView' },
  { id: 'map', icon: MapIcon, labelKey: 'chart.mapView' },
  { id: 'timeline', icon: Clock, labelKey: 'chart.timelineView' },
  { id: 'people', icon: Users, labelKey: 'chart.peopleView' },
] as const satisfies readonly { id: DemoView; icon: typeof MapIcon; labelKey: string }[];

// Where each person stands in each view, in percent of the square stage. A person
// a view does not include (friends in the hierarchy, family on the timeline) has no spot.
const SPOTS: Record<Exclude<DemoView, 'map'>, Partial<Record<SampleId, Spot>>> = {
  chart: {
    grandpa: { x: 14, y: 14 }, grandma: { x: 36, y: 14 },
    dad: { x: 25, y: 47 }, mum: { x: 51, y: 47 },
    me: { x: 27, y: 80 }, sister: { x: 49, y: 80 },
    boy: { x: 76, y: 30 }, may: { x: 92, y: 30 }, arm: { x: 76, y: 63 }, nid: { x: 92, y: 63 },
  },
  hierarchy: {
    grandpa: { x: 47, y: 15 }, grandma: { x: 77, y: 15 },
    dad: { x: 47, y: 48 }, mum: { x: 77, y: 48 },
    me: { x: 47, y: 81 }, sister: { x: 77, y: 81 },
  },
  timeline: { boy: { x: 14, y: 21 }, may: { x: 27, y: 38 }, arm: { x: 46, y: 60 }, nid: { x: 66, y: 83 } },
  people: Object.fromEntries(
    SAMPLE_PEOPLE.map((p, i) => [p.id, { x: 14 + (i % 4) * 24, y: 15 + Math.floor(i / 4) * 33 }]),
  ),
};

// Timeline rows: x runs from 1994 (4%) to 2026 (96%).
const yearX = (year: number) => 4 + ((year - 1994) / 32) * 92;
const PERIODS = [
  { id: 'boy', y: 21, from: 1997, to: 2003 },
  { id: 'may', y: 38, from: 2001, to: 2026 },
  { id: 'arm', y: 60, from: 2008, to: 2012 },
  { id: 'nid', y: 83, from: 2015, to: 2026 },
] as const;
const GROUP_ROWS = [
  { key: 'school', top: 9 },
  { key: 'university', top: 49 },
  { key: 'work', top: 72 },
] as const;
for (const p of PERIODS) SPOTS.timeline[p.id] = { x: yearX(p.from), y: p.y };

function spotFor(person: SamplePerson, view: DemoView): Spot | undefined {
  return view === 'map' ? mapPosition(person.lat, person.lng) : SPOTS[view][person.id];
}

function Backdrop({ view }: { view: DemoView }) {
  const { t } = useTranslation();
  const show = (v: DemoView) =>
    `absolute inset-0 transition-opacity duration-500 motion-reduce:transition-none ${view === v ? 'opacity-100' : 'opacity-0'}`;
  const at = (id: SampleId) => {
    const p = SAMPLE_PEOPLE.find((s) => s.id === id)!;
    const { x, y } = mapPosition(p.lat, p.lng);
    return `${x} ${y}`;
  };
  return (
    <div aria-hidden="true">
      <svg viewBox="0 0 100 100" className={show('chart')} fill="none" stroke="var(--chart-2)" strokeWidth="0.6">
        <path d="M14 14H36M25 14V47M25 47H51M38 47V66M27 80V68Q27 66 29 66H47Q49 66 49 68V80" />
      </svg>
      <div className={show('hierarchy')}>
        {(['genGrand', 'genParents', 'genSame'] as const).map((key, i) => (
          <div
            key={key}
            className="absolute inset-x-[3%] flex h-[30%] items-center rounded-xl bg-muted px-[3%] text-xs font-medium text-muted-foreground"
            style={{ top: `${3 + i * 33}%` }}
          >
            <span className="w-[24%]">{t(`hierarchy.${key}`)}</span>
          </div>
        ))}
      </div>
      <svg viewBox="0 0 100 100" className={`${show('map')} bg-chart-2/10`}>
        <path d={NEIGHBOURS_PATH} fill="var(--muted)" stroke="var(--border)" strokeWidth="0.3" />
        <path d={THAILAND_PATH} fill="color-mix(in oklab, var(--chart-2) 38%, var(--card))" stroke="var(--card)" strokeWidth="0.5" />
        <path
          d={`M${at('grandpa')}L${at('grandma')}M${at('grandpa')}L${at('dad')}L${at('mum')}M${at('dad')}L${at('me')}M${at('mum')}L${at('sister')}`}
          fill="none"
          stroke="var(--primary)"
          strokeWidth="0.5"
          strokeDasharray="1.4 1"
        />
      </svg>
      <div className={show('timeline')}>
        {GROUP_ROWS.map(({ key, top }) => (
          <div key={key} className="absolute inset-x-[4%] border-t border-border pt-1 text-xs font-medium text-muted-foreground" style={{ top: `${top - 6}%` }}>
            {t(`landing.groups.${key}`)}
          </div>
        ))}
        {PERIODS.map((p) => (
          <div
            key={p.id}
            className="absolute flex h-[9%] -translate-y-1/2 items-center justify-end rounded-full bg-chart-1/35 pr-2 text-xs tabular-nums text-foreground"
            style={{ top: `${p.y}%`, left: `${yearX(p.from) - 3}%`, width: `${Math.max(yearX(p.to) - yearX(p.from) + 3, 30)}%` }}
          >
            {p.from}–{p.to === 2026 ? t('timeline.ongoing') : p.to}
          </div>
        ))}
      </div>
    </div>
  );
}

/** The same sample people rearranged by each of the app's five views. */
export function ViewsDemo() {
  const { t } = useTranslation();
  const [view, setView] = useState<DemoView>('chart');
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = (index + step + VIEWS.length) % VIEWS.length;
    setView(VIEWS[next].id);
    tabs.current[next]?.focus();
  };

  return (
    <div className="rounded-[1.75rem] bg-card p-3 text-card-foreground shadow-2xl shadow-black/30 sm:p-4">
      <div role="tablist" aria-label={t('landing.views.label')} className="flex gap-1 rounded-full bg-muted p-1">
        {VIEWS.map(({ id, icon: Icon, labelKey }, index) => {
          const active = id === view;
          return (
            <button
              key={id}
              ref={(el) => { tabs.current[index] = el; }}
              type="button"
              role="tab"
              id={`demo-tab-${id}`}
              aria-selected={active}
              aria-controls="demo-stage"
              aria-label={t(labelKey)}
              tabIndex={active ? 0 : -1}
              onClick={() => setView(id)}
              onKeyDown={(event) => onKeyDown(event, index)}
              className={`flex h-11 items-center justify-center gap-1.5 rounded-full text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring ${
                active ? 'grow bg-primary px-4 text-primary-foreground' : 'min-w-11 shrink grow text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon className="size-4.5 shrink-0" aria-hidden="true" />
              {active && <span className="whitespace-nowrap">{t(labelKey)}</span>}
            </button>
          );
        })}
      </div>

      <div id="demo-stage" role="tabpanel" aria-labelledby={`demo-tab-${view}`} className="mt-3">
        <div className="relative aspect-square overflow-hidden rounded-2xl">
          <Backdrop view={view} />
          <ul>
            {SAMPLE_PEOPLE.map((person) => {
              const spot = spotFor(person, view);
              const fallback = spotFor(person, 'chart')!;
              const { x, y } = spot ?? fallback;
              const detail =
                view === 'hierarchy' ? t(`landing.people.${person.id}.role`)
                : view === 'people' ? t(`landing.people.${person.id}.group`)
                : null;
              return (
                <li
                  key={person.id}
                  data-testid={`demo-${person.id}`}
                  aria-hidden={!spot}
                  className={`absolute size-0 transition-all duration-700 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none ${spot ? '' : 'scale-50 opacity-0'}`}
                  style={{ left: `${x}%`, top: `${y}%` }}
                >
                  <div className="absolute -translate-x-1/2 -translate-y-1/2">
                    <Face
                      look={person.look}
                      className={`block ring-2 ring-card transition-[width,height] duration-700 motion-reduce:transition-none ${
                        view === 'map' || view === 'timeline' ? 'size-8 sm:size-9' : 'size-11 sm:size-14'
                      } ${person.id === 'me' && view === 'hierarchy' ? 'outline-2 outline-offset-2 outline-primary' : ''}`}
                    />
                    <span
                      className={`absolute left-1/2 top-full block -translate-x-1/2 whitespace-nowrap text-center text-xs leading-tight font-semibold ${
                        view === 'timeline' ? 'left-full! top-1/2! ml-1.5 -translate-y-1/2 translate-x-0!' : 'mt-1'
                      } ${view === 'map' ? 'rounded-full bg-card/85 px-1.5 py-px' : ''}`}
                    >
                      {t(`landing.people.${person.id}.name`)}
                      {detail && <span className="block font-normal text-muted-foreground">{detail}</span>}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
        <p className="mt-3 min-h-12 px-1 text-sm" aria-live="polite">{t(`landing.views.${view}`)}</p>
        <p className="px-1 text-xs text-muted-foreground">{t('landing.views.sample')}</p>
      </div>
    </div>
  );
}
