import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { groupKey, groupTree } from '@wongsorn-labs/atlas-lineage-shared';
import type { KnowledgeGroup, KnowledgePeriod, UpdatePeriodInput } from '@wongsorn-labs/atlas-lineage-shared';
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
  /** Typing the name of a new group, instead of picking one that exists. */
  newGroup: boolean;
}

const SELECT =
  'h-11 w-full rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:h-9 md:text-sm';

/** Values of the group list that are not a group's id. */
const NEW = 'new';
const UNLISTED = 'unlisted';

export const EMPTY_PERIOD: PeriodDraft = { newGroup: false, groupName: '', fromYear: '', toYear: '', ongoing: true };

export function draftOf(period: KnowledgePeriod, buddhistEra: boolean): PeriodDraft {
  const shown = (year: number) => String(buddhistEra ? toBuddhistYear(year) : year);
  return {
    groupName: period.groupName,
    fromYear: shown(period.fromYear),
    toYear: period.toYear == null ? '' : shown(period.toYear),
    ongoing: period.toYear == null,
    newGroup: false,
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

/**
 * Group, years and "still in touch", for adding a period and for changing one. The group is picked
 * from a list, so a typing mistake cannot create another one; only a new group's name is typed.
 * The subgroups of a group are offered once that group is picked.
 */
export function PeriodFields({ draft, onChange }: PeriodFieldsProps) {
  const { t, i18n } = useTranslation();
  const era = i18n.language === 'th' ? '(พ.ศ.)' : '';
  const { data: groups = [], isSuccess } = useGroups();
  const id = useId();
  const set = (change: Partial<PeriodDraft>) => onChange({ ...draft, ...change });

  const tree = groupTree(groups);
  const nothingToPick = isSuccess && groups.length === 0;
  const isDraft = (g: KnowledgeGroup) => !draft.newGroup && groupKey(g.name) === groupKey(draft.groupName);
  // The main group is the one picked, or the one that holds the picked subgroup.
  const main = tree.find(({ group, children }) => isDraft(group) || children.some(isDraft));
  // A group the list does not hold (yet), such as one that was just created, still shows as picked.
  const picked = draft.newGroup ? NEW : main ? String(main.group.id) : draft.groupName ? UNLISTED : '';
  const pick = (value: string) => {
    if (value === NEW) return set({ newGroup: true, groupName: '' });
    const group = groups.find((g) => String(g.id) === value);
    if (group) set({ newGroup: false, groupName: group.name });
  };

  return (
    <>
      <div>
        <Label htmlFor={`${id}-group`}>{t('timeline.group')}</Label>
        {!nothingToPick && (
          <select
            id={`${id}-group`}
            data-testid="period-group-select"
            className={SELECT}
            value={picked}
            onChange={(e) => pick(e.target.value)}
          >
            <option value="" disabled>{t('timeline.chooseGroup')}</option>
            {picked === UNLISTED && <option value={UNLISTED}>{draft.groupName}</option>}
            {tree.map(({ group }) => <option key={group.id} value={group.id}>{group.name}</option>)}
            <option value={NEW}>{t('timeline.newGroup')}</option>
          </select>
        )}
        {(nothingToPick || draft.newGroup) && (
          <Input
            id={nothingToPick ? `${id}-group` : undefined}
            data-testid="period-group"
            className={nothingToPick ? undefined : 'mt-2'}
            aria-label={nothingToPick ? undefined : t('timeline.newGroupName')}
            maxLength={60}
            value={draft.groupName}
            onChange={(e) => set({ groupName: e.target.value })}
            placeholder={t('timeline.groupPlaceholder')}
          />
        )}
      </div>
      {main && main.children.length > 0 && (
        <div>
          <Label htmlFor={`${id}-subgroup`}>{t('timeline.subgroup')}</Label>
          <select
            id={`${id}-subgroup`}
            data-testid="period-subgroup-select"
            className={SELECT}
            value={main.children.find(isDraft)?.id ?? main.group.id}
            onChange={(e) => pick(e.target.value)}
          >
            <option value={main.group.id}>{t('timeline.noSubgroup')}</option>
            {main.children.map((child) => <option key={child.id} value={child.id}>{child.name}</option>)}
          </select>
        </div>
      )}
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
