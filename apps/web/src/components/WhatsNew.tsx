import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { markReleasesSeen, RELEASES, unseenReleases, type Release } from '@/lib/releaseNotes';
import { Button } from './ui/button';
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from './ui/dialog';
import { MenuRow } from './ui/menu-row';

function ReleaseList({ releases }: { releases: Release[] }) {
  const { t, i18n } = useTranslation();
  const thai = i18n.language.startsWith('th');
  const formatDate = (date: string) =>
    new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(date));

  return (
    <div className="space-y-4">
      {releases.map((release) => (
        <section key={release.version} aria-labelledby={`release-${release.version}`}>
          <h3 id={`release-${release.version}`} className="text-sm font-semibold">
            {t('sidebar.version', { version: release.version })}
            <span className="ml-2 text-xs font-normal text-muted-foreground">{formatDate(release.date)}</span>
          </h3>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
            {release.notes.map((note) => (
              <li key={note.en}>{thai ? note.th : note.en}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Opens by itself once after an update, with everything that changed since the version last used. */
export function WhatsNewDialog() {
  const { t } = useTranslation();
  const [releases] = useState(() => unseenReleases());
  const [open, setOpen] = useState(releases.length > 0);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) markReleasesSeen();
      }}
    >
      <DialogContent data-testid="whats-new-dialog">
        <DialogHeader>
          <DialogTitle>{t('update.whatsNewTitle')}</DialogTitle>
        </DialogHeader>
        <ReleaseList releases={releases} />
        <DialogFooter>
          <DialogClose render={<Button className="ml-auto">{t('update.gotIt')}</Button>} />
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** The user menu's row that lists the changes of every version. */
export function ReleaseHistoryDialog() {
  const { t } = useTranslation();
  return (
    <Dialog>
      <DialogTrigger render={<MenuRow icon={Sparkles} label={t('update.whatsNew')} data-testid="whats-new-button" />} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('update.whatsNew')}</DialogTitle>
        </DialogHeader>
        <ReleaseList releases={RELEASES} />
      </DialogContent>
    </Dialog>
  );
}
