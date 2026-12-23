import { useEffect } from 'react';
import { ArrowRight, EyeOff, Lock, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { APP_VERSION, kinshipLabel } from '@wongsorn-labs/atlas-lineage-shared';
import { Face } from '../components/landing/Face';
import { SAMPLE_PEOPLE, lookOf } from '../components/landing/samplePeople';
import { SearchDemo } from '../components/landing/SearchDemo';
import { ViewsDemo } from '../components/landing/ViewsDemo';

// The terms come from the app's own kinship rules, so the page cannot promise a word the app does not show.
const KIN = [
  { key: 'fatherFather', term: kinshipLabel('grandparent', 'male', 'paternal') },
  { key: 'fatherMother', term: kinshipLabel('grandparent', 'female', 'paternal') },
  { key: 'motherFather', term: kinshipLabel('grandparent', 'male', 'maternal') },
  { key: 'motherMother', term: kinshipLabel('grandparent', 'female', 'maternal') },
  { key: 'wifeFather', term: kinshipLabel('in_law_parent', 'male', null, 'female') },
  { key: 'husbandMother', term: kinshipLabel('in_law_parent', 'female', null, 'male') },
];

const ROLES = [
  { role: 'owner', person: 'me' },
  { role: 'editor', person: 'sister' },
  { role: 'viewer', person: 'grandma' },
] as const;

const PRIVACY = [
  { key: 'private', icon: Users },
  { key: 'encrypted', icon: Lock },
  { key: 'restricted', icon: EyeOff },
] as const;

const WRAP = 'mx-auto w-full max-w-6xl px-5 sm:px-8';
const TITLE = 'font-display text-3xl font-bold leading-tight text-balance sm:text-[2.75rem] sm:leading-[1.2]';
const CTA =
  'inline-flex h-13 items-center gap-2 rounded-full bg-(--lp-sun) px-7 text-base font-semibold text-(--lp-ink) transition-colors hover:bg-(--lp-paper) active:translate-y-px focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-(--lp-paper)';

/** Public home page at `/` for visitors who are not signed in. */
export function LandingPage() {
  const { t, i18n } = useTranslation();
  const thai = i18n.language === 'th';

  // Screen readers and the Thai heading rules in app.css read the page language.
  useEffect(() => {
    const previous = document.documentElement.lang;
    document.documentElement.lang = i18n.language;
    return () => { document.documentElement.lang = previous; };
  }, [i18n.language]);

  return (
    <div className="landing overflow-x-clip bg-background text-foreground">
      <div className="bg-(--lp-field) text-(--lp-paper)">
        <header className={`${WRAP} flex h-18 items-center justify-between gap-3`}>
          <span className="flex items-center gap-2.5 text-lg font-semibold">
            <img src="/icon-192.png" alt="" className="size-8 rounded-lg" />
            Atlas Lineage
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              lang={thai ? 'en' : 'th'}
              aria-label={t('landing.nav.switchLanguage')}
              onClick={() => void i18n.changeLanguage(thai ? 'en' : 'th')}
              className="h-11 min-w-11 rounded-full px-3 text-sm font-medium hover:bg-(--lp-paper)/10 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-(--lp-sun)"
            >
              {t('landing.nav.switchTo')}
            </button>
            <a
              href="/login"
              className="flex h-11 items-center rounded-full px-4 text-sm font-medium whitespace-nowrap ring-1 ring-(--lp-paper)/40 hover:bg-(--lp-paper)/10 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-(--lp-sun)"
            >
              {t('landing.nav.signIn')}
            </a>
          </div>
        </header>
      </div>

      <main>
        <section className="relative">
          {/* The field stops short of the demo card, so the card hangs over the next section. */}
          <div className="absolute inset-x-0 top-0 bottom-24 bg-(--lp-field)" aria-hidden="true" />
          <div className={`${WRAP} relative grid items-center gap-10 pt-6 lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:pt-10`}>
            <div className="text-(--lp-paper) lg:pb-24">
              <h1 className="font-display text-[2.5rem] font-bold leading-[1.2] text-balance sm:text-6xl sm:leading-[1.15]">
                {t('landing.hero.title')}
              </h1>
              <p className="mt-6 max-w-lg text-lg leading-relaxed text-(--lp-paper)/85">{t('landing.hero.body')}</p>
              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
                <a href="/login" className={CTA}>
                  {t('landing.hero.start')}
                  <ArrowRight className="size-5" aria-hidden="true" />
                </a>
                <a href="#features" className="flex h-11 items-center font-medium underline decoration-(--lp-sun) decoration-2 underline-offset-8">
                  {t('landing.hero.more')}
                </a>
              </div>
            </div>
            <div className="mx-auto w-full max-w-[33rem]">
              <ViewsDemo />
            </div>
          </div>
        </section>

        <section id="features" className={`${WRAP} grid gap-10 py-20 lg:grid-cols-2 lg:gap-16 lg:py-28`}>
          <div>
            <h2 className={TITLE}>{t('landing.search.title')}</h2>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-muted-foreground">{t('landing.search.body')}</p>
          </div>
          <SearchDemo />
        </section>

        <section className="bg-(--lp-sun) text-(--lp-ink)">
          <div className={`${WRAP} py-20 lg:py-28`}>
            <div className="grid gap-5 lg:grid-cols-2 lg:gap-16">
              <h2 className={TITLE}>{t('landing.kin.title')}</h2>
              <p className="max-w-md text-lg leading-relaxed lg:self-end">{t('landing.kin.body')}</p>
            </div>
            <dl className="mt-12 grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-3">
              {KIN.map(({ key, term }) => (
                <div key={key} className="flex flex-col border-t-2 border-(--lp-ink) pt-3">
                  <dt>{t(`landing.kin.${key}`)}</dt>
                  <dd lang="th" className="text-5xl font-bold leading-[1.5] whitespace-nowrap sm:text-7xl sm:leading-[1.5]">{term}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className={`${WRAP} grid items-center gap-12 py-20 lg:grid-cols-2 lg:gap-16 lg:py-28`}>
          <div className="lg:order-2">
            <h2 className={TITLE}>{t('landing.card.title')}</h2>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-muted-foreground">{t('landing.card.body')}</p>
          </div>
          <figure className="overflow-hidden rounded-[1.75rem] bg-card ring-1 ring-foreground/10">
            <div className="flex items-end gap-5 bg-chart-2/25 px-6 pt-8 sm:px-8">
              <Face look={lookOf('nid')} className="-mb-8 size-28 shrink-0 ring-4 ring-card sm:size-32" />
              <div className="pb-4">
                <p className="text-3xl font-bold">{t('landing.people.nid.name')}</p>
                <p className="text-secondary-foreground">{t('landing.people.nid.full')}</p>
              </div>
            </div>
            <dl className="grid gap-x-8 gap-y-5 px-6 pt-14 pb-8 sm:grid-cols-2 sm:px-8">
              {(['f1', 'f2', 'f3'] as const).map((key) => (
                <div key={key}>
                  <dt className="text-sm text-muted-foreground">{t(`landing.card.${key}.label`)}</dt>
                  <dd className="text-lg font-medium">{t(`landing.card.${key}.value`)}</dd>
                </div>
              ))}
              <div>
                <dt className="text-sm text-muted-foreground">{t('landing.card.known')}</dt>
                <dd className="text-lg font-medium">{t('landing.card.knownValue')}</dd>
              </div>
            </dl>
          </figure>
        </section>

        <section className="bg-muted">
          <div className={`${WRAP} grid gap-14 py-20 lg:grid-cols-2 lg:gap-16 lg:py-28`}>
            <div>
              <h2 className={TITLE}>{t('landing.share.title')}</h2>
              <p className="mt-5 text-lg text-muted-foreground">{t('landing.share.body')}</p>
              <ul className="mt-8 space-y-6">
                {ROLES.map(({ role, person }) => (
                  <li key={role} className="flex items-center gap-4">
                    <Face look={lookOf(person)} className="size-16 shrink-0" />
                    <div>
                      <p className="text-lg font-semibold">{t(`tree.roles.${role}`)}</p>
                      <p className="text-muted-foreground">{t(`landing.share.${role}`)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-[1.75rem] bg-(--lp-field) p-7 text-(--lp-paper) sm:p-10">
              <h3 className="text-2xl font-bold leading-snug sm:text-3xl">{t('landing.share.privacyTitle')}</h3>
              <ul className="mt-8 space-y-7">
                {PRIVACY.map(({ key, icon: Icon }) => (
                  <li key={key} className="flex gap-4 text-lg leading-relaxed">
                    <Icon className="mt-1 size-6 shrink-0 text-(--lp-sun)" aria-hidden="true" />
                    {t(`landing.share.${key}`)}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="overflow-hidden bg-(--lp-field) text-(--lp-paper)">
          <div className={`${WRAP} pt-20 text-center lg:pt-28`}>
            <h2 className={TITLE}>{t('landing.end.title')}</h2>
            <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-(--lp-paper)/85">{t('landing.end.body')}</p>
            <a href="/login" className={`${CTA} mt-8`}>
              {t('landing.hero.start')}
              <ArrowRight className="size-5" aria-hidden="true" />
            </a>
          </div>
          <div className="mt-14 flex justify-center -space-x-3 sm:-space-x-2" aria-hidden="true">
            {SAMPLE_PEOPLE.map(({ id, look }) => (
              <Face key={id} look={look} className="-mb-6 size-24 shrink-0 ring-4 ring-(--lp-field) sm:-mb-8 sm:size-32" />
            ))}
          </div>
        </section>
      </main>

      <footer className={`${WRAP} flex flex-wrap items-center justify-between gap-3 py-8 text-sm text-muted-foreground`}>
        <span>Atlas Lineage · Wongsorn Labs</span>
        <span>{t('sidebar.version', { version: APP_VERSION })}</span>
      </footer>
    </div>
  );
}
