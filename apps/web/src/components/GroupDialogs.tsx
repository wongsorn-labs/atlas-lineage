import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { groupKey } from '@wongsorn-labs/atlas-lineage-shared';
import type { KnowledgeGroup, KnowledgePeriod, TimelinePerson } from '@wongsorn-labs/atlas-lineage-shared';
import { useCreateSubgroup, useGroups, useUpdateGroup } from '../hooks/useGroups';
import { displayName } from '@/lib/personSearch';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog';
import { Input } from './ui/input';
import { Label } from './ui/label';

interface SubgroupDialogProps {
  parent: KnowledgeGroup;
  /** The periods directly in the parent, which can move into the new subgroup. */
  periods: KnowledgePeriod[];
  personById: Map<number, TimelinePerson>;
  yearsLabel: (period: KnowledgePeriod) => string;
  onClose: () => void;
}

/** Names a new subgroup and picks who of the parent group is in it. Mount it to open it. */
export function SubgroupDialog({ parent, periods, personById, yearsLabel, onClose }: SubgroupDialogProps) {
  const { t } = useTranslation();
  const { data: groups = [] } = useGroups();
  const create = useCreateSubgroup();
  const [name, setName] = useState('');
  const [chosen, setChosen] = useState<ReadonlySet<number>>(new Set());
  const [error, setError] = useState<string | null>(null);

  const toggle = (id: number) => {
    const next = new Set(chosen);
    if (!next.delete(id)) next.add(id);
    setChosen(next);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!name.trim()) return setError(t('timeline.subgroupRequired'));
    if (groups.some((g) => groupKey(g.name) === groupKey(name))) return setError(t('timeline.subgroupTaken'));
    try {
      await create.mutateAsync({ name: name.trim(), parentId: parent.id, periodIds: [...chosen] });
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent data-testid="subgroup-dialog">
        <DialogHeader>
          <DialogTitle>{t('timeline.addSubgroupTitle', { name: parent.name })}</DialogTitle>
        </DialogHeader>
        <form onSubmit={(e) => void submit(e)} className="space-y-3 text-sm" noValidate>
          <div>
            <Label htmlFor="subgroup-name">{t('timeline.subgroupName')}</Label>
            <Input
              id="subgroup-name"
              data-testid="subgroup-name"
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('timeline.subgroupPlaceholder')}
            />
          </div>
          {periods.length > 0 && (
            <fieldset>
              <legend className="pb-1 text-sm font-medium">{t('timeline.subgroupPeople')}</legend>
              <ul className="space-y-1">
                {periods.map((period) => {
                  const person = personById.get(period.personId);
                  if (!person) return null;
                  return (
                    <li key={period.id}>
                      <label className="flex min-h-11 items-center gap-3 rounded-lg border border-(--border) px-3 py-1.5 has-checked:border-primary has-checked:bg-muted">
                        <input type="checkbox" className="size-4 accent-primary" checked={chosen.has(period.id)} onChange={() => toggle(period.id)} />
                        <span className="min-w-0 flex-1 truncate font-medium">{displayName(person)}</span>
                        <span className="shrink-0 text-xs text-(--text-muted)">{yearsLabel(period)}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </fieldset>
          )}
          {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="submit" className="w-full" disabled={create.isPending}>{t('timeline.createSubgroup')}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface MoveGroupDialogProps {
  group: KnowledgeGroup;
  /** The groups it can become a subgroup of. */
  targets: KnowledgeGroup[];
  onClose: () => void;
}

/** Makes a saved group a subgroup of the one chosen. Mount it to open it. */
export function MoveGroupDialog({ group, targets, onClose }: MoveGroupDialogProps) {
  const { t } = useTranslation();
  const update = useUpdateGroup();
  const [error, setError] = useState<string | null>(null);

  const moveInto = async (parentId: number) => {
    setError(null);
    try {
      await update.mutateAsync({ id: group.id, data: { parentId } });
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent data-testid="move-group-dialog">
        <DialogHeader>
          <DialogTitle>{t('timeline.moveIntoTitle', { name: group.name })}</DialogTitle>
        </DialogHeader>
        <ul className="space-y-1">
          {targets.map((target) => (
            <li key={target.id}>
              <button
                type="button"
                disabled={update.isPending}
                onClick={() => void moveInto(target.id)}
                className="min-h-11 w-full rounded-lg border border-(--border) px-3 py-1.5 text-left text-sm font-medium outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
              >
                {target.name}
              </button>
            </li>
          ))}
        </ul>
        {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      </DialogContent>
    </Dialog>
  );
}
