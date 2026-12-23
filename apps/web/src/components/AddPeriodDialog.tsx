import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Person } from '@wongsorn-labs/atlas-lineage-shared';
import { useGroups } from '../hooks/useGroups';
import { useCreatePeriod, useDeletePeriod, usePeriods } from '../hooks/usePeriods';
import { useTree } from '../contexts/TreeContext';
import { toGregorianYear } from '@/lib/formatPartialDate';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from './ui/dialog';
import { Input } from './ui/input';
import { Label } from './ui/label';

interface AddPeriodDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  persons: Person[];
  /** Adds the period to this person instead of asking who; the dialog closes once it is saved. */
  person?: Person;
  /** Replaces the default "Add period" button. */
  trigger?: React.ReactElement;
}

/** Records which group you knew someone through, and in which years. */
export function AddPeriodDialog({ open, onOpenChange, persons, person, trigger }: AddPeriodDialogProps) {
  const { t, i18n } = useTranslation();
  const buddhistEra = i18n.language === 'th';
  const yearInput = (raw: number) => (buddhistEra ? toGregorianYear(raw) : raw);
  const { currentTreeId } = useTree();
  const { data: allPeriods = [] } = usePeriods(currentTreeId);
  const { data: groups = [] } = useGroups(currentTreeId);
  const periods = person ? allPeriods.filter((p) => p.personId === person.id) : allPeriods;
  const create = useCreatePeriod(currentTreeId);
  const remove = useDeletePeriod(currentTreeId);
  const [chosenId, setChosenId] = useState('');
  const personId = person ? String(person.id) : chosenId;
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
      setError(t(person ? 'timeline.requiredFor' : 'timeline.required'));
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
      if (person) onOpenChange(false);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger render={trigger ?? <Button type="button" size="sm">{t('timeline.add')}</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {person ? t('timeline.addTitleFor', { name: person.nickname ?? person.name }) : t('timeline.addTitle')}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3 text-sm">
          {!person && (
            <div>
              <Label htmlFor="period-person">{t('timeline.person')}</Label>
              <select
                id="period-person"
                data-testid="period-person"
                className="h-10 w-full rounded-lg border border-(--border) bg-(--bg-card) px-3 text-sm"
                value={personId}
                onChange={(e) => setChosenId(e.target.value)}
              >
                <option value="">{t('timeline.choosePerson')}</option>
                {persons.map((p) => (
                  <option key={p.id} value={p.id}>{p.nickname ?? p.name}</option>
                ))}
              </select>
            </div>
          )}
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
              {groups.map((g) => <option key={g.id} value={g.name} />)}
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
