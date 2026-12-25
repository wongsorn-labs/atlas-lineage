import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';

const EMAIL_AUTH_ENABLED = import.meta.env.VITE_ENABLE_EMAIL_AUTH !== 'false';
const GOOGLE_AUTH_ENABLED = import.meta.env.VITE_ENABLE_GOOGLE_AUTH !== 'false';

/** Google sign-in and, where it is enabled, the email and password form. */
export function SignInPanel() {
  const { t } = useTranslation();
  const { signIn, signInWithGoogle } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const attempt = async (action: () => Promise<void>) => {
    setError(null);
    setIsSubmitting(true);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('signIn.failed'));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!EMAIL_AUTH_ENABLED && !GOOGLE_AUTH_ENABLED) {
    return <p className="font-medium">{t('signIn.noMethod')}</p>;
  }

  return (
    // The form needs a light surface of its own; one button alone does not.
    <div className={`max-w-sm space-y-4 ${EMAIL_AUTH_ENABLED ? 'glass-card p-5' : ''}`}>
      {GOOGLE_AUTH_ENABLED && (
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => void attempt(signInWithGoogle)}
          className="btn-secondary h-12 w-full gap-3 text-base"
        >
          {/* Google's mark keeps its own colours, so it sits on white in the dark theme too. */}
          <span className="flex size-7 items-center justify-center rounded-md bg-white">
            <svg className="size-4.5" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
          </span>
          {t('signIn.google')}
        </button>
      )}

      {EMAIL_AUTH_ENABLED && GOOGLE_AUTH_ENABLED && (
        <div className="flex items-center gap-3">
          <div className="flex-1 border-t border-border" />
          <span className="text-xs text-muted-foreground">{t('signIn.or')}</span>
          <div className="flex-1 border-t border-border" />
        </div>
      )}

      {EMAIL_AUTH_ENABLED && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void attempt(() => signIn(email, password));
          }}
          className="space-y-3"
        >
          <div className="space-y-1">
            <label htmlFor="email" className="text-sm font-medium">{t('signIn.email')}</label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input-glass h-10 w-full text-base md:text-sm"
              placeholder="you@example.com"
              autoComplete="email"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="password" className="text-sm font-medium">{t('signIn.password')}</label>
            <input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-glass h-10 w-full text-base md:text-sm"
              placeholder="••••••••"
              autoComplete="current-password"
            />
          </div>
          <button type="submit" disabled={isSubmitting} className="btn-primary h-10 w-full">
            {isSubmitting ? t('signIn.submitting') : t('signIn.submit')}
          </button>
        </form>
      )}

      {error && <p role="alert" className="rounded-lg bg-background px-3 py-2 text-sm text-destructive">{error}</p>}
    </div>
  );
}
