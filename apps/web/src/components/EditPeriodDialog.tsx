import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { KnowledgePeriod } from '@wongsorn-labs/atlas-lineage-shared';
import { useDeletePeriod, useUpdatePeriod } from '../hooks/usePeriods';
import { PeriodFields, draftOf, readDraft } from './PeriodFields';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog';

interface EditPeriodDialogProps {
  period: KnowledgePeriod;
  personName: string;
  onClose: () => void;
}

/** Changes the group and years of a saved period, or deletes it. Mount it to open it. */
export function EditPeriodDialog({ period, personName, onClose }: EditPeriodDialogProps) {
  const { t, i18n } = useTranslation();
  const buddhistEra = i18n.language === 'th';
  const update = useUpdatePeriod();
  const remove = useDeletePeriod();
  const [draft, setDraft] = useState(() => draftOf(period, buddhistEra));
  const [error, setError] = useState<string | null>(null);
  const busy = update.isPending || remove.isPending;

  const run = async (action: () => Promise<unknown>) => {
    try {
      await action();
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!draft.groupName.trim() || !draft.fromYear) {
      setError(t('timeline.requiredFor'));
      return;
    }
    const read = readDraft(draft, buddhistEra);
    if ('error' in read) {
      setError(t(read.error));
      return;
    }
    void run(() => update.mutateAsync({ id: period.id, data: read.values }));
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent data-testid="edit-period-dialog">
        <DialogHeader>
          <DialogTitle>{t('timeline.editTitle', { name: personName })}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3 text-sm" noValidate>
          <PeriodFields draft={draft} onChange={setDraft} />
          {error && <p role="alert" className="text-xs text-red-500">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" className="text-destructive" disabled={busy} onClick={() => void run(() => remove.mutateAsync(period.id))}>
              {t('timeline.deletePeriod')}
            </Button>
            <Button type="submit" className="flex-1" disabled={busy}>{t('timeline.saveChanges')}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
