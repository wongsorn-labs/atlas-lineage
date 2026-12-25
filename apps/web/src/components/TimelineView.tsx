import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { KnowledgeGroup, KnowledgePeriod, Person, TimelinePerson } from '@wongsorn-labs/atlas-lineage-shared';
import { usePeriods } from '../hooks/usePeriods';
import { useTimelinePeople } from '../hooks/usePersons';
import { useGroups, useUpdateGroup, useDeleteGroup, useReorderGroups } from '../hooks/useGroups';
import {
  DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { decadeTicks, groupLanes, periodPosition, timelineRange } from '@/lib/timeline';
import { toBuddhistYear } from '@/lib/formatPartialDate';
import { AddPeriodDialog } from './AddPeriodDialog';
import { Button } from './ui/button';
import { Input } from './ui/input';

const ROW_HEIGHT = 64;

const NO_PEOPLE: TimelinePerson[] = [];

interface TimelineViewProps {
  onSelectPerson: (person: Person | null) => void;
  /** Leaves out every action that changes data, for the home page's sample. */
  readOnly?: boolean;
}

/** Contacts have their own colour, but never only that: each card also names the Family or says "contact". */
const cardColor = (person: TimelinePerson) => (person.isContact ? 'border-l-(--chart-3)' : 'border-l-(--primary)');

/** Place cards in the first row where they do not overlap, so nothing is drawn on top of anything else. */
function assignRows(periods: KnowledgePeriod[]): { period: KnowledgePeriod; row: number }[] {
  const rowEnds: number[] = [];
  return periods.map((period) => {
    const end = period.toYear ?? Number.POSITIVE_INFINITY;
    let row = rowEnds.findIndex((rowEnd) => rowEnd <= period.fromYear);
    if (row === -1) {
      row = rowEnds.length;
      rowEnds.push(end);
    } else {
      rowEnds[row] = end;
    }
    return { period, row };
  });
}

/** The user's own timeline: people of every Family they are in, and their contacts. */
export function TimelineView({ onSelectPerson, readOnly = false }: TimelineViewProps) {
  const { t, i18n } = useTranslation();
  const buddhistEra = i18n.language === 'th';
  const canEdit = !readOnly;
  const periodsQuery = usePeriods();
  const peopleQuery = useTimelinePeople();
  const { data: periods = [] } = periodsQuery;
  const { data: persons = NO_PEOPLE } = peopleQuery;
  const isLoading = periodsQuery.isLoading || peopleQuery.isLoading;
  const isError = periodsQuery.isError || peopleQuery.isError;
  const refetch = () => {
    void periodsQuery.refetch();
    void peopleQuery.refetch();
  };
  const [addOpen, setAddOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const reorder = useReorderGroups();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const { data: groups = [] } = useGroups();
  const personById = useMemo(() => new Map(persons.map((p) => [p.id, p])), [persons]);
  const range = useMemo(() => timelineRange(periods, new Date().getFullYear()), [periods]);
  const periodsByGroup = useMemo(() => groupLanes(periods), [periods]);
  // Lanes follow the saved order; ties keep the earliest start first. Empty groups still show.
  const lanes = useMemo(() => {
    const firstStart = (id: number) => periodsByGroup.get(id)?.[0]?.fromYear ?? Number.POSITIVE_INFINITY;
    return [...groups]
      .sort((a, b) => a.sortOrder - b.sortOrder || firstStart(a.id) - firstStart(b.id))
      .map((group) => ({ group, periods: periodsByGroup.get(group.id) ?? [] }));
  }, [groups, periodsByGroup]);
  const year = (y: number) => (buddhistEra ? toBuddhistYear(y) : y);
  const yearsLabel = (p: KnowledgePeriod) =>
    p.toYear == null ? `${year(p.fromYear)} – ${t('timeline.ongoing')}` : `${year(p.fromYear)} – ${year(p.toYear)}`;


  const nameOfLane = (id: string | number) => lanes.find((l) => l.group.id === Number(id))?.group.name ?? '';

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const ids = lanes.map((l) => l.group.id);
    const from = ids.indexOf(Number(active.id));
    const to = ids.indexOf(Number(over.id));
    if (from === -1 || to === -1) return;
    reorder.mutate(arrayMove(ids, from, to), {
      onError: () => setNotice(t('timeline.reorderFailed')),
    });
  };

  return (
    <div className="h-full overflow-auto bg-(--bg-base) px-4 pt-4 pb-6 sm:pt-16 sm:pb-24" data-testid="timeline-view">
      <div className="mx-auto max-w-5xl space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-(--text-primary)">{t('timeline.title')}</h2>
            <p className="text-xs text-(--text-muted)">{t('timeline.hint')}</p>
          </div>
          {canEdit && (
            <AddPeriodDialog
              open={addOpen}
              onOpenChange={setAddOpen}
            />
          )}
        </div>

        {isLoading && <p role="status" className="text-sm text-(--text-muted)">{t('app.loading')}</p>}
        {isError && (
          <div className="space-y-2">
            <p className="text-sm text-red-500">{t('app.errorBody')}</p>
            <Button type="button" variant="outline" onClick={refetch}>{t('app.retryPeople')}</Button>
          </div>
        )}
        {!isLoading && !isError && periods.length === 0 && (
          <p className="text-sm text-(--text-muted)">
            {t('timeline.empty')}
          </p>
        )}

        {notice && (
          <p role="status" className="rounded-lg bg-(--muted) px-3 py-2 text-xs text-(--text-secondary)">{notice}</p>
        )}

        {!isLoading && !isError && periods.length > 0 && (
          <div className="rounded-xl border border-(--border) bg-(--bg-card) p-3 md:overflow-x-auto">
            <div className="relative md:min-w-[720px]">
              {/* Year axis (wide screens only; phones get a year-sorted list instead) */}
              <div className="relative hidden h-6 border-b border-dashed border-(--border) text-[11px] text-(--text-muted) md:block">
                {decadeTicks(range).map((y) => (
                  <span key={y} className="absolute top-0 -translate-x-1/2" style={{ left: `${((y - range.min) / (range.max - range.min)) * 100}%` }}>
                    {year(y)}
                  </span>
                ))}
              </div>

              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
                accessibility={{
                  announcements: {
                    onDragStart: ({ active }) => t('timeline.annStart', { name: nameOfLane(active.id) }),
                    onDragOver: ({ active, over }) =>
                      over ? t('timeline.annOver', { name: nameOfLane(active.id), over: nameOfLane(over.id) }) : undefined,
                    onDragEnd: ({ active, over }) =>
                      over ? t('timeline.annEnd', { name: nameOfLane(active.id) }) : undefined,
                    onDragCancel: ({ active }) => t('timeline.annCancel', { name: nameOfLane(active.id) }),
                  },
                  screenReaderInstructions: {
                    draggable: t('timeline.dragInstructions'),
                  },
                }}
              >
                <SortableContext items={lanes.map((l) => l.group.id)} strategy={verticalListSortingStrategy}>
                  {lanes.map(({ group, periods: groupPeriods }) => (
                    <GroupLane
                      key={group.id}
                      group={group}
                      periods={groupPeriods}
                      placed={assignRows(groupPeriods)}
                      range={range}
                      personById={personById}
                      onSelectPerson={onSelectPerson}
                      yearsLabel={yearsLabel}
                      canEdit={canEdit}
                      onNotice={setNotice}
                    />
                  ))}
                </SortableContext>
              </DndContext>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function GroupLane({
  group,
  periods,
  placed,
  range,
  personById,
  onSelectPerson,
  yearsLabel,
  canEdit,
  onNotice,
}: {
  group: KnowledgeGroup;
  periods: KnowledgePeriod[];
  placed: { period: KnowledgePeriod; row: number }[];
  range: { min: number; max: number };
  personById: Map<number, TimelinePerson>;
  onSelectPerson: (person: Person | null) => void;
  yearsLabel: (p: KnowledgePeriod) => string;
  canEdit: boolean;
  onNotice: (message: string | null) => void;
}) {
  const { t } = useTranslation();
  const origin = (person: TimelinePerson) => person.familyName ?? t('contacts.label');
  const update = useUpdateGroup();
  const remove = useDeleteGroup();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(group.name);
  const rows = placed.length ? Math.max(...placed.map((x) => x.row)) + 1 : 1;
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: group.id,
    disabled: !canEdit,
  });

  const save = async () => {
    onNotice(null);
    const name = draft.trim();
    if (!name || name === group.name) {
      setEditing(false);
      return;
    }
    try {
      const result = await update.mutateAsync({ id: group.id, data: { name } });
      setEditing(false);
      if (result.merged) {
        onNotice(t('timeline.merged'));
      }
    } catch (e) {
      onNotice((e as Error).message);
    }
  };

  return (
    <section
      ref={setNodeRef}
      aria-label={group.name}
      style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 10 : undefined }}
      className={`relative border-b border-(--border) bg-(--bg-card) py-2 ${isDragging ? 'rounded-xl shadow-md ring-1 ring-(--border)' : ''}`}
    >
      <div className="mb-1 flex items-center gap-1">
        {canEdit && (
          <button
            type="button"
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            aria-label={t('timeline.dragHandle', { name: group.name })}
            className="flex size-10 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-(--text-muted) hover:bg-(--muted) active:cursor-grabbing focus-visible:ring-3 focus-visible:ring-ring/50 outline-none"
          >
            <span aria-hidden="true" className="text-lg leading-none">⠿</span>
          </button>
        )}
        {editing ? (
          <input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void save();
              if (e.key === 'Escape') setEditing(false);
            }}
            onBlur={() => void save()}
            aria-label={t('timeline.renameAria')}
            className="h-10 min-w-0 flex-1 rounded-md border border-(--border) bg-(--bg-card) px-2 text-base md:text-sm"
          />
        ) : (
          <h3 className="min-w-0 flex-1 truncate text-sm font-semibold text-(--text-primary)">
            {group.name} <span className="font-normal text-(--text-muted)">· {periods.length}</span>
          </h3>
        )}
        {canEdit && !editing && (
          <div className="ml-auto flex shrink-0 items-center">
            <button
              type="button"
              className="min-h-10 rounded-lg px-3 text-xs text-(--text-secondary) hover:bg-(--muted) focus-visible:ring-3 focus-visible:ring-ring/50 outline-none"
              onClick={() => {
                setDraft(group.name);
                setEditing(true);
              }}
            >
              {t('timeline.rename')}
            </button>
            {periods.length === 0 && (
              <button
                type="button"
                className="min-h-10 rounded-lg px-3 text-xs text-red-500 hover:bg-(--muted) focus-visible:ring-3 focus-visible:ring-ring/50 outline-none"
                onClick={() => remove.mutate(group.id)}
              >
                {t('timeline.deleteGroup')}
              </button>
            )}
          </div>
        )}
      </div>
      {periods.length === 0 ? (
        <p className="text-[11px] text-(--text-muted)">{t('timeline.noPeriods')}</p>
      ) : (
        <>
        <ul className="space-y-1 md:hidden" aria-label={group.name}>
          {periods.map((period) => {
            const person = personById.get(period.personId);
            if (!person) return null;
            return (
              <li key={period.id}>
                <button
                  type="button"
                  onClick={() => onSelectPerson(person)}
                  className={`flex min-h-12 w-full items-center justify-between gap-2 rounded-lg border border-l-4 border-(--border) ${cardColor(person)} bg-(--bg-card) px-3 py-2 text-left hover:bg-(--muted) focus-visible:ring-3 focus-visible:ring-ring/50 outline-none`}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-(--text-primary)">{person.nickname ?? person.name}</span>
                    <span className="block truncate text-xs text-(--text-muted)">{origin(person)}</span>
                  </span>
                  <span className="shrink-0 text-xs text-(--text-muted)">{yearsLabel(period)}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="relative hidden md:block" style={{ height: rows * ROW_HEIGHT }}>
          {/* Dashed guides, drawn first so the cards sit on top: a vertical line at each decade and a rail per row. */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0" data-testid="timeline-guides">
            {decadeTicks(range).map((y) => (
              <span
                key={y}
                className="absolute inset-y-0 border-l border-dashed border-(--border)"
                style={{ left: `${((y - range.min) / (range.max - range.min)) * 100}%` }}
              />
            ))}
            {Array.from({ length: rows }, (_, row) => (
              <span
                key={row}
                className="absolute inset-x-0 border-t border-dashed border-(--border)"
                style={{ top: row * ROW_HEIGHT + 28 }}
              />
            ))}
          </div>
          {placed.map(({ period, row }) => {
            const person = personById.get(period.personId);
            if (!person) return null;
            const pos = periodPosition(period, range);
            return (
              <button
                key={period.id}
                type="button"
                onClick={() => onSelectPerson(person)}
                className={`absolute flex h-14 flex-col justify-center overflow-hidden rounded-lg border border-l-4 border-(--border) ${cardColor(person)} bg-(--bg-card) px-2 text-left shadow-sm hover:bg-(--muted) focus-visible:ring-3 focus-visible:ring-ring/50 outline-none`}
                style={{ left: `${pos.left}%`, width: `${pos.width}%`, top: row * ROW_HEIGHT }}
                aria-label={`${person.nickname ?? person.name}, ${yearsLabel(period)}, ${origin(person)}`}
                title={origin(person)}
              >
                <span className="truncate text-xs font-semibold text-(--text-primary)">{person.nickname ?? person.name}</span>
                <span className="truncate text-[11px] text-(--text-muted)">{yearsLabel(period)} · {origin(person)}</span>
              </button>
            );
          })}
        </div>
        </>
      )}
    </section>
  );
}
