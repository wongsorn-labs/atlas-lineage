import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { groupLabel } from '@wongsorn-labs/atlas-lineage-shared';
import type { KnowledgePeriod, UpdatePeriodInput } from '@wongsorn-labs/atlas-lineage-shared';
import { useGroups } from '../hooks/useGroups';
import { toBuddhistYear, toGregorianYear } from '@/lib/formatPartialDate';
import { Input } from './ui/input';
import { Label } from './ui/label';

/** What is typed so far. Years are as shown: B.E. in Thai, C.E. otherwise. */
export interface PeriodDraft {
  groupName: string;
  fromYear: string;
  toYear: string;
  ongoing: boolean;
}

export const EMPTY_PERIOD: PeriodDraft = { groupName: '', fromYear: '', toYear: '', ongoing: true };

export function draftOf(period: KnowledgePeriod, buddhistEra: boolean): PeriodDraft {
  const shown = (year: number) => String(buddhistEra ? toBuddhistYear(year) : year);
  return {
    groupName: period.groupName,
    fromYear: shown(period.fromYear),
    toYear: period.toYear == null ? '' : shown(period.toYear),
    ongoing: period.toYear == null,
  };
}

/** The values to save, or the translation key of what is wrong. The caller checks for empty required fields. */
export function readDraft(draft: PeriodDraft, buddhistEra: boolean): { values: UpdatePeriodInput } | { error: string } {
  const stored = (year: string) => (buddhistEra ? toGregorianYear(Number(year)) : Number(year));
  if (!draft.ongoing && !draft.toYear) return { error: 'timeline.toYearRequired' };
  const fromYear = stored(draft.fromYear);
  const toYear = draft.ongoing ? null : stored(draft.toYear);
  if (toYear !== null && toYear < fromYear) return { error: 'timeline.yearOrder' };
  return { values: { groupName: draft.groupName.trim(), fromYear, toYear } };
}

interface PeriodFieldsProps {
  draft: PeriodDraft;
  onChange: (draft: PeriodDraft) => void;
}

/** Group, years and "still in touch", for adding a period and for changing one. */
export function PeriodFields({ draft, onChange }: PeriodFieldsProps) {
  const { t, i18n } = useTranslation();
  const era = i18n.language === 'th' ? '(พ.ศ.)' : '';
  const { data: groups = [] } = useGroups();
  const id = useId();
  const set = (change: Partial<PeriodDraft>) => onChange({ ...draft, ...change });

  return (
    <>
      <div>
        <Label htmlFor={`${id}-group`}>{t('timeline.group')}</Label>
        <Input
          id={`${id}-group`}
          data-testid="period-group"
          list={`${id}-groups`}
          maxLength={60}
          value={draft.groupName}
          onChange={(e) => set({ groupName: e.target.value })}
          placeholder={t('timeline.groupPlaceholder')}
        />
        <datalist id={`${id}-groups`}>
          {groups.map((g) => (
            <option key={g.id} value={g.name} label={g.parentId == null ? undefined : groupLabel(g.name, groups.find((p) => p.id === g.parentId)?.name)} />
          ))}
        </datalist>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label htmlFor={`${id}-from`}>{t('timeline.from')} {era}</Label>
          <Input id={`${id}-from`} data-testid="period-from" type="number" value={draft.fromYear} onChange={(e) => set({ fromYear: e.target.value })} />
        </div>
        <div>
          <Label htmlFor={`${id}-to`}>{t('timeline.to')} {era}</Label>
          <Input
            id={`${id}-to`}
            data-testid="period-to"
            type="number"
            value={draft.toYear}
            disabled={draft.ongoing}
            onChange={(e) => set({ toYear: e.target.value })}
          />
        </div>
      </div>
      <label className="flex min-h-8 items-center gap-2 text-xs text-(--text-secondary)">
        <input type="checkbox" checked={draft.ongoing} onChange={(e) => set({ ongoing: e.target.checked })} />
        {t('timeline.stillKnows')}
      </label>
    </>
  );
}
