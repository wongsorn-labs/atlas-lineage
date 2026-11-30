import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { KnowledgeGroup, KnowledgePeriod, Person } from '@wongsorn-labs/atlas-lineage-shared';
import { usePeriods, useCreatePeriod, useDeletePeriod } from '../hooks/usePeriods';
import { useGroups, useUpdateGroup, useDeleteGroup, useReorderGroups } from '../hooks/useGroups';
import {
  DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useTree } from '../contexts/TreeContext';
import {
  GUIDE_DENSITIES, groupLanes, guideTicks, labelTicks, loadGuideDensity, periodPosition, saveGuideDensity, timelineRange,
  type GuideDensity,
} from '@/lib/timeline';
import { toBuddhistYear, toGregorianYear } from '@/lib/formatPartialDate';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from './ui/dialog';
import { Input } from './ui/input';
import { Label } from './ui/label';

const ROW_HEIGHT = 64;

interface TimelineViewProps {
  persons: Person[];
  onSelectPerson: (person: Person | null) => void;
}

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

export function TimelineView({ persons, onSelectPerson }: TimelineViewProps) {
  const { t, i18n } = useTranslation();
  const buddhistEra = i18n.language === 'th';
  const { currentTreeId, currentTree } = useTree();
  const canEdit = currentTree?.role === 'owner' || currentTree?.role === 'editor';
  const { data: periods = [], isLoading, isError, refetch } = usePeriods(currentTreeId);
  const [addOpen, setAddOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const reorder = useReorderGroups(currentTreeId);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const { data: groups = [] } = useGroups(currentTreeId);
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
  const [guides, setGuides] = useState<GuideDensity>(loadGuideDensity);
  const changeGuides = (value: GuideDensity) => {
    setGuides(value);
    saveGuideDensity(value);
  };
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
    <div className="h-full overflow-auto bg-(--bg-base) px-4 pt-16 pb-24" data-testid="timeline-view">
      <div className="mx-auto max-w-5xl space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-(--text-primary)">{t('timeline.title')}</h2>
            <p className="text-xs text-(--text-muted)">{t('timeline.hint')}</p>
          </div>
          <div className="flex items-center gap-2">
            {periods.length > 0 && (
              <select
                aria-label={t('timeline.guides.label')}
                data-testid="timeline-guides-select"
                className="hidden h-8 rounded-lg border border-(--border) bg-(--bg-card) px-2 text-xs md:block"
                value={guides}
                onChange={(e) => changeGuides(e.target.value as GuideDensity)}
              >
                {GUIDE_DENSITIES.map((d) => (
                  <option key={d} value={d}>{t(`timeline.guides.${d}`)}</option>
                ))}
              </select>
            )}
            {canEdit && (
              <AddPeriodDialog
                open={addOpen}
                onOpenChange={setAddOpen}
                persons={persons}
                existingGroups={groups.map((g) => g.name)}
                yearInput={(raw) => (buddhistEra ? toGregorianYear(raw) : raw)}
                buddhistEra={buddhistEra}
              />
            )}
          </div>
        </div>

        {isLoading && <p role="status" className="text-sm text-(--text-muted)">{t('app.loading')}</p>}
        {isError && (
          <div className="space-y-2">
            <p className="text-sm text-red-500">{t('app.errorBody')}</p>
            <Button type="button" variant="outline" onClick={() => void refetch()}>{t('app.retryPeople')}</Button>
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

        {periods.length > 0 && (
          <div className="rounded-xl border border-(--border) bg-(--bg-card) p-3 md:overflow-x-auto">
            <div className="relative md:min-w-[720px]">
              {/* Year axis (wide screens only; phones get a year-sorted list instead) */}
              <div className="relative hidden h-6 border-b border-dashed border-(--timeline-guide) text-[11px] text-(--text-muted) md:block">
                {labelTicks(range, guides).map((y) => (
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
                      guides={guides}
                      personById={personById}
                      onSelectPerson={onSelectPerson}
                      yearsLabel={yearsLabel}
                      canEdit={canEdit}
                      treeId={currentTreeId}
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

function AddPeriodDialog({
  open,
  onOpenChange,
  persons,
  existingGroups,
  yearInput,
  buddhistEra,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  persons: Person[];
  existingGroups: string[];
  yearInput: (raw: number) => number;
  buddhistEra: boolean;
}) {
  const { t } = useTranslation();
  const { currentTreeId } = useTree();
  const { data: periods = [] } = usePeriods(currentTreeId);
  const create = useCreatePeriod(currentTreeId);
  const remove = useDeletePeriod(currentTreeId);
  const [personId, setPersonId] = useState('');
  const [groupName, setGroupName] = useState('');
  const [fromYear, setFromYear] = useState('');
  const [ongoing, setOngoing] = useState(true);
  const [toYear, setToYear] = useState('');
  const [error, setError] = useState<string | null>(null);
  const nameOf = (id: number) => {
    const p = persons.find((x) => x.id === id);
    return p ? (p.nickname ?? p.name) : `#${id}`;
  };

  const submit = async () => {
    setError(null);
    if (!personId || !groupName.trim() || !fromYear) {
      setError(t('timeline.required'));
      return;
    }
    try {
      await create.mutateAsync({
        personId: Number(personId),
        groupName: groupName.trim(),
        fromYear: yearInput(Number(fromYear)),
        toYear: ongoing || !toYear ? null : yearInput(Number(toYear)),
      });
      setFromYear('');
      setToYear('');
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger render={<Button type="button" size="sm">{t('timeline.add')}</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('timeline.addTitle')}</DialogTitle>
        </DialogHeader>

        <div className="space-y-3 text-sm">
          <div>
            <Label htmlFor="period-person">{t('timeline.person')}</Label>
            <select
              id="period-person"
              data-testid="period-person"
              className="h-10 w-full rounded-lg border border-(--border) bg-(--bg-card) px-3 text-sm"
              value={personId}
              onChange={(e) => setPersonId(e.target.value)}
            >
              <option value="">{t('timeline.choosePerson')}</option>
              {persons.map((p) => (
                <option key={p.id} value={p.id}>{p.nickname ?? p.name}</option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="period-group">{t('timeline.group')}</Label>
            <Input
              id="period-group"
              data-testid="period-group"
              list="period-groups"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder={t('timeline.groupPlaceholder')}
            />
            <datalist id="period-groups">
              {existingGroups.map((g) => <option key={g} value={g} />)}
            </datalist>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label htmlFor="period-from">
                {t('timeline.from')} {buddhistEra && '(พ.ศ.)'}
              </Label>
              <Input id="period-from" data-testid="period-from" type="number" value={fromYear} onChange={(e) => setFromYear(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="period-to">
                {t('timeline.to')} {buddhistEra && '(พ.ศ.)'}
              </Label>
              <Input id="period-to" data-testid="period-to" type="number" value={toYear} disabled={ongoing} onChange={(e) => setToYear(e.target.value)} />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-(--text-secondary)">
            <input type="checkbox" checked={ongoing} onChange={(e) => setOngoing(e.target.checked)} />
            {t('timeline.stillKnows')}
          </label>
          {error && <p className="text-xs text-red-500">{error}</p>}
          <Button type="button" onClick={() => void submit()} disabled={create.isPending} className="w-full">
            {t('timeline.save')}
          </Button>

          {periods.length > 0 && (
            <div className="space-y-1 border-t border-(--border) pt-3">
              <p className="text-xs font-semibold text-(--text-muted)">{t('timeline.existing')}</p>
              <ul className="max-h-48 space-y-1 overflow-y-auto">
                {periods.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2 rounded border border-(--border) px-2 py-1 text-xs">
                    <span className="truncate">{nameOf(p.personId)} · {p.groupName}</span>
                    <button type="button" className="text-red-500" onClick={() => remove.mutate(p.id)}>
                      {t('timeline.delete')}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function GroupLane({
  group,
  periods,
  placed,
  range,
  guides,
  personById,
  onSelectPerson,
  yearsLabel,
  canEdit,
  treeId,
  onNotice,
}: {
  group: KnowledgeGroup;
  periods: KnowledgePeriod[];
  placed: { period: KnowledgePeriod; row: number }[];
  range: { min: number; max: number };
  guides: GuideDensity;
  personById: Map<number, Person>;
  onSelectPerson: (person: Person | null) => void;
  yearsLabel: (p: KnowledgePeriod) => string;
  canEdit: boolean;
  treeId: number | null;
  onNotice: (message: string | null) => void;
}) {
  const { t } = useTranslation();
  const update = useUpdateGroup(treeId);
  const remove = useDeleteGroup(treeId);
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
            className="h-10 min-w-0 flex-1 rounded-md border border-(--border) bg-(--bg-card) px-2 text-sm"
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
                  className="flex min-h-12 w-full items-center justify-between gap-2 rounded-lg border border-l-4 border-(--border) border-l-(--gold) bg-(--bg-card) px-3 py-2 text-left hover:bg-(--muted) focus-visible:ring-3 focus-visible:ring-ring/50 outline-none"
                >
                  <span className="min-w-0 truncate text-sm font-semibold text-(--text-primary)">{person.nickname ?? person.name}</span>
                  <span className="shrink-0 text-xs text-(--text-muted)">{yearsLabel(period)}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="relative hidden md:block" style={{ height: rows * ROW_HEIGHT }}>
          {/* Dashed guides, drawn first so the cards sit on top: a vertical line at each decade and a rail per row. */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0" data-testid="timeline-guides">
            {guideTicks(range, guides).map((y) => (
              <span
                key={y}
                className="absolute inset-y-0 border-l border-dashed border-(--timeline-guide)"
                style={{ left: `${((y - range.min) / (range.max - range.min)) * 100}%` }}
              />
            ))}
            {guides !== 'off' && Array.from({ length: rows }, (_, row) => (
              <span
                key={row}
                className="absolute inset-x-0 border-t border-dashed border-(--timeline-guide)"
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
                className="absolute flex h-14 flex-col justify-center overflow-hidden rounded-lg border border-l-4 border-(--border) border-l-(--gold) bg-(--bg-card) px-2 text-left shadow-sm hover:bg-(--muted) focus-visible:ring-3 focus-visible:ring-ring/50 outline-none"
                style={{ left: `${pos.left}%`, width: `${pos.width}%`, top: row * ROW_HEIGHT }}
                aria-label={`${person.nickname ?? person.name}, ${yearsLabel(period)}`}
              >
                <span className="truncate text-xs font-semibold text-(--text-primary)">{person.nickname ?? person.name}</span>
                <span className="truncate text-[11px] text-(--text-muted)">{yearsLabel(period)}</span>
              </button>
            );
          })}
        </div>
        </>
      )}
    </section>
  );
}
