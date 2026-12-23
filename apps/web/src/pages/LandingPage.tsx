import { useMemo } from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { APP_VERSION, kinshipLabel } from '@wongsorn-labs/atlas-lineage-shared';
import { SignInPanel } from '../components/SignInPanel';
import { ClueSearch } from '../components/landing/ClueSearch';
import { LiveViews } from '../components/landing/LiveViews';
import { SampleTreeProvider } from '../components/landing/SampleTreeProvider';
import { buildSampleTree } from '../components/landing/sampleTree';
import { useTheme } from '../contexts/ThemeContext';

const DETAILS = ['nickname', 'fields', 'sharing', 'encryption', 'everywhere'] as const;

/** The labels come from the app's own kinship logic, so the page cannot promise a word the app does not use. */
const KIN = [
  { key: 'fathersFather', label: kinshipLabel('grandparent', 'male', 'paternal') },
  { key: 'fathersMother', label: kinshipLabel('grandparent', 'female', 'paternal') },
  { key: 'mothersFather', label: kinshipLabel('grandparent', 'male', 'maternal') },
  { key: 'mothersMother', label: kinshipLabel('grandparent', 'female', 'maternal') },
  { key: 'wifesMother', label: kinshipLabel('in_law_parent', 'female', null, 'female') },
  { key: 'sistersHusband', label: kinshipLabel('sibling_spouse', 'male', null) },
] as const;

const FOCUS = 'rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50';

/**
 * The public home page, shown to anyone who is not signed in: what the app does,
 * tried out on made-up people, and the way to sign in.
 */
export function LandingPage() {
  const { t, i18n } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const sample = useMemo(() => buildSampleTree(i18n.language), [i18n.language]);
  const otherLanguage = i18n.language === 'th' ? 'en' : 'th';

  return (
    <SampleTreeProvider sample={sample}>
      <div lang={i18n.language} className="min-h-dvh bg-background text-foreground" data-testid="landing-page">
        <header className="sticky top-0 z-10 border-b border-border bg-background">
          <div className="mx-auto flex h-16 max-w-6xl items-center gap-1 px-4 sm:gap-2 sm:px-6">
            <img src="/icon-192.png" alt="" className="size-9 rounded-lg" />
            <span className="ml-1 mr-auto truncate font-display font-semibold">Atlas Lineage</span>
            <a href="#views" className={`hidden px-3 py-2 text-sm hover:underline md:block ${FOCUS}`}>{t('landing.nav.views')}</a>
            <a href="#details" className={`hidden px-3 py-2 text-sm hover:underline md:block ${FOCUS}`}>{t('landing.nav.details')}</a>
            <button
              type="button"
              className="btn-ghost h-10 px-2.5"
              lang={otherLanguage}
              onClick={() => void i18n.changeLanguage(otherLanguage)}
            >
              {otherLanguage === 'th' ? t('settings.languageThai') : t('settings.languageEnglish')}
            </button>
            <button
              type="button"
              className="btn-ghost size-10"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? t('landing.nav.useLight') : t('landing.nav.useDark')}
            >
              {theme === 'dark' ? <Sun className="size-4.5" /> : <Moon className="size-4.5" />}
            </button>
            <a href="#sign-in" className="btn-secondary h-10 shrink-0 px-3">{t('signIn.submit')}</a>
          </div>
        </header>

        <main>
          <div className="bg-(--landing) text-(--landing-foreground)">
            <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:gap-16 lg:py-24">
              <div>
                <h1 className="font-display text-4xl font-bold leading-tight sm:text-5xl sm:leading-tight xl:text-6xl xl:leading-tight">
                  {t('landing.hero.title')
                    .split('\n')
                    .map((line) => (
                      <span key={line} className="landing-enter block">
                        {line}{' '}
                      </span>
                    ))}
                </h1>
                <p className="landing-enter mt-5 max-w-xl text-lg leading-relaxed text-(--landing-foreground)/85">{t('landing.hero.body')}</p>
                <div id="sign-in" className="landing-enter mt-8 scroll-mt-24">
                  <SignInPanel />
                </div>
              </div>
              <ClueSearch sample={sample} />
            </div>
          </div>

          <section id="views" className="scroll-mt-16 border-b border-border bg-sidebar">
            <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
              <h2 className="mb-3 max-w-3xl font-display text-3xl font-bold leading-snug text-balance sm:text-4xl sm:leading-snug">
                {t('landing.views.title')}
              </h2>
              <LiveViews sample={sample} />
            </div>
          </section>

          <section id="details" className="mx-auto grid max-w-6xl scroll-mt-16 gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:py-24">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <h2 className="font-display text-3xl font-bold leading-snug text-balance sm:text-4xl sm:leading-snug">
                {t('landing.kin.title')}
              </h2>
              <p className="mt-4 max-w-lg leading-relaxed text-muted-foreground">{t('landing.kin.body')}</p>
              <dl className="mt-8 grid grid-cols-2 gap-x-6 sm:grid-cols-3">
                {KIN.map(({ key, label }) => (
                  <div key={key} className="landing-reveal flex flex-col-reverse border-t border-border py-4">
                    <dt className="text-sm text-muted-foreground">{t(`landing.kin.${key}`)}</dt>
                    <dd lang="th" className="text-3xl font-bold leading-normal text-primary">{label}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <ul>
              {DETAILS.map((key) => (
                <li key={key} className="landing-reveal border-t border-border py-6 first:border-t-0 first:pt-0">
                  <h3 className="text-lg font-semibold">{t(`landing.details.${key}.title`)}</h3>
                  <p className="mt-1.5 max-w-prose leading-relaxed text-muted-foreground">{t(`landing.details.${key}.body`)}</p>
                </li>
              ))}
            </ul>
          </section>

          <section className="bg-(--landing) text-(--landing-foreground)">
            <div className="mx-auto flex max-w-6xl flex-col items-start gap-8 px-4 py-16 sm:px-6 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="font-display text-3xl font-bold leading-snug text-balance">{t('landing.closing.title')}</h2>
                <p className="mt-2 max-w-xl leading-relaxed">{t('landing.closing.body')}</p>
              </div>
              <a href="#sign-in" className="btn-secondary h-12 shrink-0 px-5 text-base">{t('landing.closing.action')}</a>
            </div>
          </section>
        </main>

        <footer className="mx-auto max-w-6xl px-4 py-8 text-sm text-muted-foreground sm:px-6">
          Atlas Lineage · {t('sidebar.version', { version: APP_VERSION })}
        </footer>
      </div>
    </SampleTreeProvider>
  );
}
