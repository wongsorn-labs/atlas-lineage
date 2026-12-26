import { useState } from 'react';
import { CalendarPlus, Check, Copy, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { REMIND_DAYS_OPTIONS, type CalendarFeed, type RemindDaysBefore } from '@wongsorn-labs/atlas-lineage-shared';
import { Button, buttonVariants } from './ui/button';
import { ConfirmDialog } from './ui/confirm-dialog';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { useCalendarFeed, useChangeCalendarFeed } from '@/hooks/useCalendarFeed';
import { calendarLinks } from '@/lib/calendarLinks';
import { cn } from '@/lib/utils';

const DEFAULT_REMIND_DAYS: RemindDaysBefore = 3;

/** Makes the private link that puts birthdays, with reminders, in the user's own calendar app. */
export function CalendarReminders() {
  const { t, i18n } = useTranslation();
  const feed = useCalendarFeed();
  const change = useChangeCalendarFeed();
  const language = i18n.language === 'th' ? 'th' : 'en';
  const save = (remindDaysBefore: RemindDaysBefore) => change.mutate({ do: 'save', settings: { remindDaysBefore, language } });

  return (
    <section className="min-w-0 space-y-3 border-t border-border pt-4" aria-labelledby="calendar-reminders-title">
      <h3 id="calendar-reminders-title" className="text-sm font-semibold">{t('birthdays.calendarTitle')}</h3>
      {feed.isPending ? (
        <Loader2 className="size-4 animate-spin text-muted-foreground" aria-hidden="true" />
      ) : feed.isError ? (
        <div className="flex items-center gap-2" role="alert">
          <p className="text-sm text-destructive">{t('birthdays.loadFailed')}</p>
          <Button variant="outline" onClick={() => void feed.refetch()}>{t('birthdays.retry')}</Button>
        </div>
      ) : feed.data ? (
        <ConnectedCalendar
          feed={feed.data}
          busy={change.isPending}
          onRemindDays={save}
          onReplace={() => change.mutate({ do: 'replace' })}
          onTurnOff={() => change.mutate({ do: 'turnOff' })}
        />
      ) : (
        <>
          <p className="text-sm text-muted-foreground">{t('birthdays.calendarIntro')}</p>
          <Button className="h-10 w-full sm:h-8 sm:w-auto" disabled={change.isPending} onClick={() => save(DEFAULT_REMIND_DAYS)} data-testid="calendar-connect">
            <CalendarPlus aria-hidden="true" />
            {t('birthdays.connect')}
          </Button>
        </>
      )}
      {change.isError && <p className="text-sm text-destructive" role="alert">{t('birthdays.saveFailed')}</p>}
    </section>
  );
}

interface ConnectedCalendarProps {
  feed: CalendarFeed;
  busy: boolean;
  onRemindDays: (days: RemindDaysBefore) => void;
  onReplace: () => void;
  onTurnOff: () => void;
}

function ConnectedCalendar({ feed, busy, onRemindDays, onReplace, onTurnOff }: ConnectedCalendarProps) {
  const { t } = useTranslation();
  const [copiedLink, setCopiedLink] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<'replace' | 'turnOff' | null>(null);
  const links = calendarLinks(feed.token);
  const copied = copiedLink === links.https;
  const linkButton = cn(buttonVariants({ variant: 'outline' }), 'h-10 sm:h-8');

  return (
    <>
      <div className="grid gap-2 sm:grid-cols-2">
        <a href={links.webcal} className={linkButton} data-testid="calendar-apple">{t('birthdays.apple')}</a>
        <a href={links.google} target="_blank" rel="noreferrer" className={linkButton} data-testid="calendar-google">{t('birthdays.google')}</a>
      </div>
      <div className="flex gap-2">
        {/* Selectable, for a browser that refuses the clipboard. */}
        <input
          readOnly
          value={links.https}
          aria-label={t('birthdays.linkLabel')}
          onFocus={(e) => e.target.select()}
          className="input-glass h-10 min-w-0 flex-1 text-base sm:h-8 md:text-sm"
          data-testid="calendar-link"
        />
        <Button
          variant="outline"
          className="h-10 sm:h-8"
          onClick={() => void navigator.clipboard.writeText(links.https).then(() => setCopiedLink(links.https), () => undefined)}
        >
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          <span aria-live="polite">{t(copied ? 'birthdays.copied' : 'birthdays.copy')}</span>
        </Button>
      </div>
      <div className="space-y-1">
        <Label htmlFor="remind-days">{t('birthdays.remind')}</Label>
        <Select
          value={String(feed.remindDaysBefore)}
          onValueChange={(value) => value != null && onRemindDays(Number(value) as RemindDaysBefore)}
          disabled={busy}
        >
          <SelectTrigger id="remind-days" data-testid="calendar-remind-days" className="h-10 sm:h-8">
            <SelectValue>{(value: string | null) => t(`birthdays.remindOptions.${value ?? '0'}`)}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {REMIND_DAYS_OPTIONS.map((days) => (
              <SelectItem key={days} value={String(days)}>{t(`birthdays.remindOptions.${days}`)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <ul className="list-disc space-y-1 pl-4 text-xs text-muted-foreground">
        <li>{t('birthdays.appleHelp')}</li>
        <li>{t('birthdays.googleHelp')}</li>
        <li>{t('birthdays.otherHelp')}</li>
        <li>{t('birthdays.privacy')}</li>
      </ul>
      <div className="flex gap-2">
        <Button variant="ghost" disabled={busy} onClick={() => setConfirming('replace')}>{t('birthdays.replace')}</Button>
        <Button variant="ghost" className="text-destructive" disabled={busy} onClick={() => setConfirming('turnOff')}>{t('birthdays.turnOff')}</Button>
      </div>
      <ConfirmDialog
        open={confirming === 'replace'}
        onOpenChange={() => setConfirming(null)}
        title={t('birthdays.replaceTitle')}
        description={t('birthdays.replaceBody')}
        confirmLabel={t('birthdays.replace')}
        cancelLabel={t('birthdays.cancel')}
        onConfirm={onReplace}
      />
      <ConfirmDialog
        open={confirming === 'turnOff'}
        onOpenChange={() => setConfirming(null)}
        title={t('birthdays.turnOffTitle')}
        description={t('birthdays.turnOffBody')}
        confirmLabel={t('birthdays.turnOff')}
        cancelLabel={t('birthdays.cancel')}
        onConfirm={onTurnOff}
      />
    </>
  );
}
