import { RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { hideUpdateNotice, useUpdateNotice } from '@/pwa/appUpdate';
import { Button } from './ui/button';

/** Says that a newer version is ready. Below open dialogs, so it does not interrupt a form. */
export function UpdateNotice() {
  const { t } = useTranslation();
  const visible = useUpdateNotice();

  return (
    // The live region is always there, so that its text is announced when it appears.
    <div role="status">
      {visible && (
        <div
          data-testid="update-notice"
          className="fixed inset-x-3 bottom-19 z-(--z-topbar) flex items-center gap-3 rounded-xl bg-popover p-3 text-popover-foreground shadow-md ring-1 ring-foreground/10 sm:inset-x-auto sm:bottom-4 sm:left-4 sm:w-96"
        >
          <RefreshCw className="size-5 shrink-0 text-primary" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{t('update.title')}</p>
            <p className="text-xs text-muted-foreground">{t('update.body')}</p>
          </div>
          <div className="flex shrink-0 flex-col gap-1 sm:flex-row-reverse">
            <Button className="h-10 sm:h-8" onClick={() => window.location.reload()}>{t('update.now')}</Button>
            <Button className="h-10 sm:h-8" variant="ghost" onClick={hideUpdateNotice}>{t('update.later')}</Button>
          </div>
        </div>
      )}
    </div>
  );
}
