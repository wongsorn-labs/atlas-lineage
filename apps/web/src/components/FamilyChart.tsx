import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Maximize, ZoomIn, ZoomOut } from 'lucide-react';
import type { Person, Relationship } from '@wongsorn-labs/atlas-lineage-shared';
import {
  anchorsOf, computeFamilyTreeLayout, parentAnchorX, splitLinked, CARD_WIDTH, CARD_HEIGHT, MERGED_CARD_WIDTH, type PersonNode,
} from '@/lib/familyTreeLayout';
import { getAvatarColors, getInitials } from '@/lib/avatarStyle';
import { toBuddhistYear } from '@/lib/formatPartialDate';
import { Avatar } from './ui/avatar';

const MARGIN = 48;
const ZOOM_STEP = 0.15;
const MIN_ZOOM = 0.3;
const MAX_ZOOM = 1.5;
/** Opening the chart fits it to the screen, but never so small that names cannot be read. */
const MIN_OPENING_ZOOM = 0.75;
const MAX_FIT_ZOOM = 1.2;
/** Room for the floating view switcher. */
const TOP_SPACE = 56;

interface FamilyChartProps {
  persons: Person[];
  relationships: Relationship[];
  selectedPerson: Person | null;
  onSelectPerson: (person: Person | null) => void;
}

function PersonMark({
  node, isSelected, onSelect, buddhistEra, offsetX = 0,
}: {
  node: PersonNode;
  isSelected: boolean;
  onSelect: () => void;
  buddhistEra: boolean;
  offsetX?: number;
}) {
  const { person } = node;
  const shownName = person.nickname ?? person.name;
  const { bg, fg } = getAvatarColors(shownName);
  const years = [person.birthYear, person.deathYear]
    .filter((y) => y != null)
    .map((y) => (buddhistEra ? toBuddhistYear(y) : y))
    .join('–');

  return (
    <g
      transform={`translate(${offsetX}, 0)`}
      onClick={onSelect}
      className="cursor-pointer"
      role="button"
      tabIndex={0}
      aria-label={person.name}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onSelect();
      }}
    >
      {isSelected && (
        <rect
          x={-6}
          y={-6}
          width={CARD_WIDTH + 12}
          height={CARD_HEIGHT + 12}
          rx={12}
          className="fill-(--gold-muted) stroke-(--border-gold)"
          strokeWidth={1.5}
        />
      )}
      {person.photo ? (
        <>
          <defs>
            <clipPath id={`photo-clip-${person.id}`}>
              <circle cx={CARD_WIDTH / 2} cy={26} r={22} />
            </clipPath>
          </defs>
          <image
            href={person.photo}
            x={CARD_WIDTH / 2 - 22}
            y={4}
            width={44}
            height={44}
            preserveAspectRatio="xMidYMid slice"
            clipPath={`url(#photo-clip-${person.id})`}
          />
        </>
      ) : (
        <>
          <circle cx={CARD_WIDTH / 2} cy={26} r={22} fill={bg} />
          <text
            x={CARD_WIDTH / 2}
            y={26}
            textAnchor="middle"
            dominantBaseline="central"
            fill={fg}
            fontSize={13}
            fontWeight={700}
          >
            {getInitials(shownName)}
          </text>
        </>
      )}
      <text
        x={CARD_WIDTH / 2}
        y={62}
        textAnchor="middle"
        className="fill-(--text-primary)"
        fontSize={14}
        fontWeight={600}
        fontFamily="var(--font-display)"
      >
        {shownName.length > 14 ? `${shownName.slice(0, 13)}…` : shownName}
      </text>
      {years && (
        <text
          x={CARD_WIDTH / 2}
          y={78}
          textAnchor="middle"
          className="fill-(--text-muted)"
          fontSize={12}
        >
          {years}
        </text>
      )}
      <title>{person.name}</title>
    </g>
  );
}

export function FamilyChart({ persons, relationships, selectedPerson, onSelectPerson }: FamilyChartProps) {
  const { t, i18n } = useTranslation();
  const buddhistEra = i18n.language === 'th';
  // `fitted` counts the times the chart was fitted; each one also scrolls to the open person.
  const [{ zoom, fitted }, setView] = useState({ zoom: 1, fitted: 0 });
  const setZoom = (next: (zoom: number) => number) => setView((v) => ({ ...v, zoom: next(v.zoom) }));
  const { linked, loose } = useMemo(() => splitLinked(persons, relationships), [persons, relationships]);
  const layout = useMemo(() => computeFamilyTreeLayout(linked, relationships), [linked, relationships]);
  const svgWidth = layout.width + MARGIN * 2;
  const svgHeight = layout.height + MARGIN * 2;

  const scroller = useRef<HTMLDivElement>(null);
  const fit = useCallback((minZoom: number) => {
    const el = scroller.current;
    if (!el?.clientWidth) return;
    const whole = Math.min(el.clientWidth / svgWidth, (el.clientHeight - TOP_SPACE) / svgHeight);
    setView((v) => ({ zoom: Math.min(MAX_FIT_ZOOM, Math.max(minZoom, whole)), fitted: v.fitted + 1 }));
  }, [svgWidth, svgHeight]);

  const hasChart = linked.length > 0;
  useLayoutEffect(() => {
    if (hasChart) fit(MIN_OPENING_ZOOM);
    // Only when a chart first appears: adding someone must not move it under the reader.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasChart]);
  useLayoutEffect(() => {
    const el = scroller.current;
    const node = layout.nodes.find((n) => n.person.id === selectedPerson?.id);
    if (!el || !node) return;
    // Bring the open person to the middle. With no one open, a chart too wide to fit starts at the generation labels.
    el.scrollLeft = (MARGIN + anchorsOf(layout.mergedPairs).own(node)) * zoom - el.clientWidth / 2;
    el.scrollTop = TOP_SPACE + (MARGIN + node.y + CARD_HEIGHT / 2) * zoom - el.clientHeight / 2;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitted]);

  if (persons.length === 0) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-(--bg-base) text-center px-6">
        <p className="text-sm text-(--text-muted)">{t('chart.empty')}</p>
      </div>
    );
  }

  const mergedPersonIds = new Set(layout.mergedPairs.flatMap((pair) => [pair.a.person.id, pair.b.person.id]));
  const singleNodes = layout.nodes.filter((n) => !mergedPersonIds.has(n.person.id));
  const { own: ownX } = anchorsOf(layout.mergedPairs);
  const SEAM_OFFSET = MERGED_CARD_WIDTH - CARD_WIDTH;
  const generationRows = [...new Set(layout.nodes.map((n) => n.y))].sort((a, b) => a - b);

  return (
    <div className="flex h-full w-full flex-col bg-(--bg-base)">
      <div className="relative min-h-0 flex-1">
      {hasChart ? (
      <>
      <div className="absolute bottom-3 right-3 sm:bottom-20 sm:right-4 z-(--z-dropdown) flex flex-col gap-1">
        <button
          type="button"
          className="glass-card flex size-10 items-center justify-center disabled:opacity-40"
          onClick={() => setZoom((z) => Math.min(MAX_ZOOM, z + ZOOM_STEP))}
          disabled={zoom >= MAX_ZOOM}
          aria-label={t('chart.zoomIn')}
        >
          <ZoomIn className="size-4 text-(--text-primary)" />
        </button>
        <button
          type="button"
          className="glass-card flex size-10 items-center justify-center disabled:opacity-40"
          onClick={() => setZoom((z) => Math.max(MIN_ZOOM, z - ZOOM_STEP))}
          disabled={zoom <= MIN_ZOOM}
          aria-label={t('chart.zoomOut')}
        >
          <ZoomOut className="size-4 text-(--text-primary)" />
        </button>
        <button
          type="button"
          className="glass-card flex size-10 items-center justify-center"
          onClick={() => fit(MIN_ZOOM)}
          aria-label={t('chart.fit')}
          title={t('chart.fit')}
        >
          <Maximize className="size-4 text-(--text-primary)" />
        </button>
      </div>

      <div className="absolute bottom-3 left-3 z-(--z-dropdown) glass-card max-w-[60%] px-3 py-2 text-xs text-(--text-secondary)" data-testid="chart-legend">
        <p>{t('chart.legendLines')}</p>
        <p>{t('chart.legendCouple')}</p>
        <p>{t('chart.legendTap')}</p>
      </div>

      <div ref={scroller} className="absolute inset-0 overflow-auto">
      {/* On phones the bottom space lets the last row scroll clear of the legend and buttons. */}
      <div className="flex min-h-full w-max min-w-full pb-24 sm:pb-0" style={{ paddingTop: TOP_SPACE }}>
        <svg
          className="m-auto block"
          data-testid="chart-svg"
          width={svgWidth * zoom}
          height={svgHeight * zoom}
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          role="img"
          aria-label={t('chart.ariaLabel')}
        >
          <g transform={`translate(${MARGIN}, ${MARGIN})`}>
            {generationRows.map((y, i) => (
              <g key={`band-${y}`} aria-hidden="true">
                {i > 0 && (
                  <line
                    x1={-MARGIN + 8}
                    x2={layout.width}
                    y1={y - 18}
                    y2={y - 18}
                    className="stroke-(--border)"
                    strokeDasharray="4 4"
                    strokeWidth={1}
                  />
                )}
                <text x={-MARGIN + 8} y={y + CARD_HEIGHT / 2 + 4} fontSize={12} fontWeight={600} className="fill-(--text-muted)">
                  {t('chart.generation', { number: i + 1 })}
                </text>
              </g>
            ))}

            {layout.parentGroupLinks.map((link, i) => {
              const parentX = parentAnchorX(link.parents, layout.mergedPairs);
              const parentY = Math.max(...link.parents.map((p) => p.y)) + CARD_HEIGHT;
              const { busY } = link;
              const childXs = link.children.map(ownX);
              const busMinX = Math.min(parentX, ...childXs);
              const busMaxX = Math.max(parentX, ...childXs);

              return (
                <g key={`parent-group-${i}`} className="stroke-(--border-gold)" fill="none" strokeWidth={1.5}>
                  <line x1={parentX} y1={parentY} x2={parentX} y2={busY} />
                  <line x1={busMinX} y1={busY} x2={busMaxX} y2={busY} />
                  {link.children.map((child) => (
                    <line
                      key={child.person.id}
                      x1={ownX(child)}
                      y1={busY}
                      x2={ownX(child)}
                      y2={child.y}
                    />
                  ))}
                </g>
              );
            })}

            {layout.partnerLinks.map((link, i) => {
              const y = link.a.y + CARD_HEIGHT / 2;
              const x1 = link.a.x + CARD_WIDTH;
              const x2 = link.b.x;
              const midX = (x1 + x2) / 2;
              return (
                <g key={`partner-${i}`}>
                  <line x1={x1} y1={y} x2={x2} y2={y} className="stroke-(--coral)" strokeWidth={1.5} />
                  <circle cx={midX} cy={y} r={4} className="fill-(--coral)" />
                </g>
              );
            })}

            {layout.mergedPairs.map((pair) => {
              const aSelected = selectedPerson?.id === pair.a.person.id;
              const bSelected = selectedPerson?.id === pair.b.person.id;
              const seamX = CARD_WIDTH + SEAM_OFFSET / 2;
              return (
                <g key={`merged-${pair.a.person.id}-${pair.b.person.id}`} transform={`translate(${pair.a.x}, ${pair.a.y})`}>
                  {/* One shared container reads as a single card holding both
                      partners; a thin seam divider (not the old connector
                      line + dot) marks where one person ends and the other
                      begins. */}
                  <rect
                    x={-8}
                    y={-8}
                    width={MERGED_CARD_WIDTH + 16}
                    height={CARD_HEIGHT + 16}
                    rx={16}
                    className="fill-(--bg-card) stroke-(--border)"
                    strokeWidth={1}
                  />
                  <g aria-label={t('chart.coupleLabel')} role="img">
                    <circle cx={seamX} cy={-8} r={10} className="fill-primary" />
                    <text x={seamX} y={-4} textAnchor="middle" fontSize={11} className="fill-primary-foreground">♥</text>
                  </g>
                  <PersonMark
                    node={pair.a}
                    isSelected={aSelected}
                    onSelect={() => onSelectPerson(aSelected ? null : pair.a.person)}
                    buddhistEra={buddhistEra}
                  />
                  <PersonMark
                    node={pair.b}
                    isSelected={bSelected}
                    onSelect={() => onSelectPerson(bSelected ? null : pair.b.person)}
                    buddhistEra={buddhistEra}
                    offsetX={SEAM_OFFSET}
                  />
                </g>
              );
            })}

            {singleNodes.map((node) => {
              const isSelected = selectedPerson?.id === node.person.id;
              return (
                <g key={node.person.id} transform={`translate(${node.x}, ${node.y})`}>
                  <PersonMark
                    node={node}
                    isSelected={isSelected}
                    onSelect={() => onSelectPerson(isSelected ? null : node.person)}
                    buddhistEra={buddhistEra}
                  />
                </g>
              );
            })}
          </g>
        </svg>
      </div>
      </div>
      </>
      ) : (
        <div className="flex h-full items-center justify-center px-6 text-center">
          <p className="max-w-sm text-sm text-(--text-muted)">{t('chart.noLinks')}</p>
        </div>
      )}
      </div>

      {loose.length > 0 && (
        <section aria-labelledby="chart-loose" className="shrink-0 border-t border-(--border) bg-card py-2 px-4 sm:pr-20" data-testid="chart-loose">
          <h2 id="chart-loose" className="text-xs font-semibold text-(--text-secondary)">
            {t('chart.looseTitle', { count: loose.length })}
          </h2>
          <ul className="-ml-2 flex overflow-x-auto">
            {loose.map((person) => {
              const isSelected = selectedPerson?.id === person.id;
              const name = person.nickname ?? person.name;
              return (
                <li key={person.id} className="shrink-0">
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onSelectPerson(isSelected ? null : person)}
                    className={`flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset ${isSelected ? 'bg-accent' : 'hover:bg-muted'}`}
                  >
                    <Avatar name={name} photo={person.photo} />
                    {name}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
