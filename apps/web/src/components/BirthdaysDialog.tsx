import { useMemo, useState } from 'react';
import { Cake } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  toCalendarDay, upcomingBirthdays, type CalendarDay, type Person, type TimelinePerson,
} from '@wongsorn-labs/atlas-lineage-shared';
import { CalendarReminders } from './CalendarReminders';
import { Avatar } from './ui/avatar';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { displayName } from '@/lib/personSearch';

const SHOWN_AT_FIRST = 5;
/** The button counts birthdays this close, today's included. */
const SOON_DAYS = 7;

interface BirthdaysDialogProps {
  /** Everyone the user knows: the people of all their Families, and their contacts. */
  people: TimelinePerson[];
  onSelectPerson: (person: Person) => void;
}

/** The top bar's cake button, and behind it the next birthdays and the calendar link. */
export function BirthdaysDialog({ people, onSelectPerson }: BirthdaysDialogProps) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  // Read at every render, so an app left open overnight moves on to the new day.
  const { year, month, day } = toCalendarDay(new Date());
  const birthdays = useMemo(() => upcomingBirthdays(people, { year, month, day }), [people, year, month, day]);
  const missing = useMemo(
    () => people.filter((p) => p.deathYear == null && (p.birthMonth == null || p.birthDay == null)).length,
    [people],
  );
  const soon = birthdays.filter((b) => b.daysAway < SOON_DAYS).length;
  const shown = showAll ? birthdays : birthdays.slice(0, SHOWN_AT_FIRST);

  const formatDate = (date: CalendarDay) =>
    new Intl.DateTimeFormat(i18n.language, { day: 'numeric', month: 'long', timeZone: 'UTC' })
      .format(Date.UTC(date.year, date.month - 1, date.day));
  const when = (daysAway: number) =>
    daysAway === 0 ? t('birthdays.today') : daysAway === 1 ? t('birthdays.tomorrow') : t('birthdays.inDays', { count: daysAway });

  return (
    <>
      <button
        type="button"
        className="btn-ghost relative flex size-10 shrink-0 items-center justify-center"
        onClick={() => setOpen(true)}
        aria-label={soon > 0 ? t('birthdays.openAriaSoon', { count: soon }) : t('birthdays.openAria')}
        data-testid="birthdays-button"
      >
        <Cake className="size-4" aria-hidden="true" />
        {soon > 0 && (
          <span
            aria-hidden="true"
            className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground"
          >
            {soon}
          </span>
        )}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent data-testid="birthdays-dialog">
          <DialogHeader>
            <DialogTitle>{t('birthdays.title')}</DialogTitle>
          </DialogHeader>
          <section className="min-w-0 space-y-2" aria-labelledby="upcoming-birthdays-title">
            <h3 id="upcoming-birthdays-title" className="text-sm font-semibold">{t('birthdays.upcoming')}</h3>
            {birthdays.length === 0 && <p className="text-sm text-muted-foreground">{t('birthdays.empty')}</p>}
            <ul data-testid="birthdays-list">
              {shown.map(({ person, date, turns, daysAway }) => (
                <li key={person.id}>
                  <button
                    type="button"
                    className="flex min-h-12 w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                    onClick={() => {
                      setOpen(false);
                      onSelectPerson(person);
                    }}
                  >
                    <Avatar name={displayName(person)} photo={person.photo} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{displayName(person)}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {[formatDate(date), turns != null ? t('birthdays.turns', { count: turns }) : null, person.familyName ?? t('contacts.label')]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </span>
                    <span className={`shrink-0 text-xs ${daysAway < SOON_DAYS ? 'font-semibold text-primary' : 'text-muted-foreground'}`}>
                      {when(daysAway)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {birthdays.length > SHOWN_AT_FIRST && (
              <Button variant="ghost" onClick={() => setShowAll(!showAll)}>
                {showAll ? t('birthdays.showLess') : t('birthdays.showAll', { count: birthdays.length })}
              </Button>
            )}
            {missing > 0 && <p className="text-xs text-muted-foreground">{t('birthdays.missing', { count: missing })}</p>}
          </section>
          <CalendarReminders />
        </DialogContent>
      </Dialog>
    </>
  );
}
