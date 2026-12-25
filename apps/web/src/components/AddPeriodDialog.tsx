import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Search, UserPlus } from 'lucide-react';
import type { Person } from '@wongsorn-labs/atlas-lineage-shared';
import { useAuth } from '../contexts/AuthContext';
import { useGroups } from '../hooks/useGroups';
import { useCreatePeriod, useDeletePeriod, usePeriods } from '../hooks/usePeriods';
import { useCreatePerson, useTimelinePeople } from '../hooks/usePersons';
import { toGregorianYear } from '@/lib/formatPartialDate';
import { displayName, groupNamesByPerson, searchPeople } from '@/lib/personSearch';
import { Avatar } from './ui/avatar';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from './ui/dialog';
import { Input } from './ui/input';
import { Label } from './ui/label';

interface AddPeriodDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Adds the period to this person instead of asking who; the dialog closes once it is saved. */
  person?: Person;
  /** Replaces the default "Add period" button. */
  trigger?: React.ReactElement;
}

/** Someone who is in the app already, or a new contact to create when the period is saved. */
type Chosen = { id: number; name: string; photo: string | null } | { id: null; name: string };

const MAX_RESULTS = 20;
const NICKNAME_MAX = 60;
const OPTION =
  'flex min-h-11 w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm outline-none hover:bg-(--muted) focus-visible:ring-3 focus-visible:ring-ring/50';

/** Records which group you knew someone through, and in which years. */
export function AddPeriodDialog({ open, onOpenChange, person, trigger }: AddPeriodDialogProps) {
  const { t, i18n } = useTranslation();
  const buddhistEra = i18n.language === 'th';
  const yearInput = (raw: number) => (buddhistEra ? toGregorianYear(raw) : raw);
  const contactsTreeId = useAuth().user?.contactsTreeId ?? null;
  const { data: people = [] } = useTimelinePeople();
  const { data: allPeriods = [] } = usePeriods();
  const { data: groups = [] } = useGroups();
  const periods = person ? allPeriods.filter((p) => p.personId === person.id) : allPeriods;
  const create = useCreatePeriod();
  const createContact = useCreatePerson(contactsTreeId);
  const remove = useDeletePeriod();
  const [chosen, setChosen] = useState<Chosen | null>(null);
  const [query, setQuery] = useState('');
  // Set once the contact is saved but the period is not, so a retry does not add them twice.
  const savedContact = useRef<{ name: string; id: number } | null>(null);
  const [groupName, setGroupName] = useState('');
  const [fromYear, setFromYear] = useState('');
  const [ongoing, setOngoing] = useState(true);
  const [toYear, setToYear] = useState('');
  const [error, setError] = useState<string | null>(null);
  const nameOf = (id: number) => {
    const p = person?.id === id ? person : people.find((x) => x.id === id);
    return p ? displayName(p) : `#${id}`;
  };
  const personById = new Map(people.map((p) => [p.id, p]));
  const matches = searchPeople(people, query, { fieldDefinitions: [], groupsByPerson: groupNamesByPerson(allPeriods) });
  const newName = query.trim().slice(0, NICKNAME_MAX);

  const choose = (next: Chosen | null) => {
    setChosen(next);
    setError(null);
  };

  const personIdToSave = async (): Promise<number> => {
    if (person) return person.id;
    if (chosen!.id !== null) return chosen!.id;
    if (savedContact.current?.name !== chosen!.name) {
      savedContact.current = { name: chosen!.name, id: (await createContact.mutateAsync({ nickname: chosen!.name })).id };
    }
    return savedContact.current.id;
  };

  const submit = async () => {
    setError(null);
    if ((!person && !chosen) || !groupName.trim() || !fromYear) {
      setError(t(person ? 'timeline.requiredFor' : 'timeline.required'));
      return;
    }
    try {
      await create.mutateAsync({
        personId: await personIdToSave(),
        groupName: groupName.trim(),
        fromYear: yearInput(Number(fromYear)),
        toYear: ongoing || !toYear ? null : yearInput(Number(toYear)),
      });
      savedContact.current = null;
      choose(null);
      setQuery('');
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
            {person ? t('timeline.addTitleFor', { name: displayName(person) }) : t('timeline.addTitle')}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3 text-sm">
          {!person && chosen && (
            <div>
              <p className="pb-1 text-sm font-medium">{t('timeline.person')}</p>
              <div className="flex min-h-12 items-center gap-3 rounded-lg border border-(--border) px-3 py-1.5" data-testid="period-person-chosen">
                <Avatar name={chosen.name} photo={chosen.id === null ? null : chosen.photo} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{chosen.name}</span>
                  <span className="block truncate text-xs text-(--text-muted)">
                    {chosen.id === null
                      ? t('contacts.newContact')
                      : (personById.get(chosen.id)?.familyName ?? t('contacts.label'))}
                  </span>
                </span>
                <Button type="button" variant="outline" size="sm" onClick={() => choose(null)}>
                  {t('timeline.changePerson')}
                </Button>
              </div>
            </div>
          )}
          {!person && !chosen && (
            <div>
              <Label htmlFor="period-person">{t('timeline.person')}</Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-(--text-muted)" aria-hidden="true" />
                <Input
                  id="period-person"
                  data-testid="period-person"
                  type="search"
                  autoComplete="off"
                  className="pl-9"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t('timeline.searchPerson')}
                />
              </div>
              <ul className="mt-1 max-h-52 overflow-y-auto" aria-label={t('timeline.choosePerson')} data-testid="period-person-results">
                {matches.slice(0, MAX_RESULTS).map(({ person: match }) => (
                  <li key={match.id}>
                    <button
                      type="button"
                      className={OPTION}
                      onClick={() => choose({ id: match.id, name: displayName(match), photo: match.photo })}
                    >
                      <Avatar name={displayName(match)} photo={match.photo} />
                      <span className="min-w-0 flex-1 truncate font-medium">{displayName(match)}</span>
                      <span className="max-w-[45%] shrink-0 truncate text-xs text-(--text-muted)">
                        {personById.get(match.id)?.familyName ?? t('contacts.label')}
                      </span>
                    </button>
                  </li>
                ))}
                {newName && contactsTreeId != null && (
                  <li>
                    <button type="button" className={OPTION} onClick={() => choose({ id: null, name: newName })} data-testid="period-new-contact">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-dashed border-primary text-primary">
                        <UserPlus className="size-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1 break-words">{t('contacts.addNew', { name: newName })}</span>
                    </button>
                  </li>
                )}
              </ul>
              {matches.length > MAX_RESULTS && <p className="px-2 pt-1 text-xs text-(--text-muted)">{t('timeline.typeToNarrow')}</p>}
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
          {error && <p role="alert" className="text-xs text-red-500">{error}</p>}
          <Button type="button" onClick={() => void submit()} disabled={create.isPending || createContact.isPending} className="w-full">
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
