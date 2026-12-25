import { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Check, Loader2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '../api/client';
import { SignInPanel } from '../components/SignInPanel';
import { Button } from '../components/ui/button';
import { useAuth } from '../contexts/AuthContext';
import { rememberSignInReturn, takeSignInReturn } from '../lib/signInReturn';

/**
 * Where Supabase Auth sends someone who is connecting an app such as Claude: they sign in,
 * see which app asks for what, and allow or refuse it.
 */
export function ConsentPage() {
  const { t } = useTranslation();
  const { user, isLoading: authLoading } = useAuth();
  const authorizationId = new URLSearchParams(window.location.search).get('authorization_id');
  const [leaving, setLeaving] = useState(false);

  const request = useQuery({
    queryKey: ['oauth-consent', authorizationId],
    queryFn: () => api.oauth.request(authorizationId!),
    enabled: user != null && authorizationId != null,
    retry: false,
    // The request is answered once, so a refetch would only find it gone.
    staleTime: Infinity,
  });
  const decision = useMutation({
    mutationFn: (action: 'approve' | 'deny') => api.oauth.decide(authorizationId!, action),
    onSuccess: ({ redirectUrl }) => leave(redirectUrl),
  });

  const leave = (url: string) => {
    setLeaving(true);
    window.location.assign(url);
  };

  useEffect(() => {
    if (authLoading) return;
    if (user) takeSignInReturn();
    else rememberSignInReturn();
  }, [authLoading, user]);

  const answeredBefore = request.data && 'redirectUrl' in request.data ? request.data.redirectUrl : null;
  useEffect(() => {
    if (answeredBefore) leave(answeredBefore);
  }, [answeredBefore]);

  const app = request.data && 'clientName' in request.data ? request.data : null;
  const error = decision.error ?? request.error;

  let content;
  if (!authorizationId || error) {
    const expired = !authorizationId || (error instanceof ApiError && error.status === 404);
    content = (
      <>
        <h1 className="text-lg font-semibold">{t('consent.errorTitle')}</h1>
        <p role="alert" className="text-sm text-muted-foreground">{t(expired ? 'consent.expired' : 'consent.failed')}</p>
        <Button variant="outline" asChild><a href="/">{t('consent.openApp')}</a></Button>
      </>
    );
  } else if (!authLoading && !user) {
    content = (
      <>
        <h1 className="text-lg font-semibold">{t('consent.signInTitle')}</h1>
        <p className="text-sm text-muted-foreground">{t('consent.signInBody')}</p>
        <SignInPanel />
      </>
    );
  } else if (!app || leaving) {
    content = (
      <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" />
        {t('consent.loading')}
      </p>
    );
  } else {
    content = (
      <>
        <div className="space-y-1">
          <h1 className="text-lg font-semibold text-balance">{t('consent.title', { app: app.clientName })}</h1>
          {app.email && <p className="text-sm text-muted-foreground">{t('consent.account', { email: app.email })}</p>}
        </div>
        <ul className="space-y-2 text-sm">
          {(['readPeople', 'readTimeline', 'editPeople'] as const).map((key) => (
            <li key={key} className="flex gap-2">
              <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
              {t(`consent.${key}`)}
            </li>
          ))}
          <li className="flex gap-2 text-muted-foreground">
            <X className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {t('consent.noChanges')}
          </li>
        </ul>
        {/* Any app can register under any name; the address it returns to is what tells it apart. */}
        <div className="rounded-lg bg-muted px-3 py-2 text-sm">
          <p>{t('consent.returnsTo')} <strong className="break-all">{app.redirectHost}</strong></p>
          <p className="mt-1 text-muted-foreground">{t('consent.onlyIfYou')}</p>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="lg" disabled={decision.isPending} onClick={() => decision.mutate('deny')}>
            {t('consent.deny')}
          </Button>
          <Button size="lg" disabled={decision.isPending} onClick={() => decision.mutate('approve')}>
            {t('consent.approve')}
          </Button>
        </div>
      </>
    );
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-8 text-foreground">
      <div className="w-full max-w-md space-y-4 rounded-xl bg-card p-6 ring-1 ring-foreground/10">
        <p className="text-sm font-medium text-muted-foreground">Atlas Lineage</p>
        {content}
      </div>
    </main>
  );
}
