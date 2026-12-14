import { DEFAULT_CONTACT_PLACEHOLDERS } from '@beauty-canvas/shared-constants';
import type { BusinessContactSettings } from '@beauty-canvas/shared-types';
import { ArrowLeft } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { useLanguage } from '../context/LanguageContext';
import { fetchPublicContactSettings } from '../lib/api';

export function PrivacyPolicyPage() {
  const { t } = useLanguage();
  const [contact, setContact] = useState<BusinessContactSettings>({
    ...DEFAULT_CONTACT_PLACEHOLDERS,
  });

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    fetchPublicContactSettings()
      .then(setContact)
      .catch(() => undefined);
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-[var(--tbc-bg)] text-[var(--tbc-ink)]">
      <Header />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-14 sm:px-6 lg:py-20">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-[var(--tbc-ink-muted)] uppercase hover:text-[var(--tbc-ink)]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t.nav.home}</span>
        </Link>

        <h1 className="font-editorial mt-6 text-4xl font-medium text-[var(--tbc-ink)] sm:text-5xl">
          {t.privacy.heading}
        </h1>
        <p className="mt-2 text-sm text-[var(--tbc-ink-muted)]">{t.privacy.updated}</p>

        <div className="mt-10 space-y-8 rounded-2xl border border-[var(--tbc-border)] bg-[var(--tbc-surface)] p-6 sm:p-10">
          {t.privacy.sections.map((section) => (
            <section key={section.title}>
              <h2 className="font-editorial text-2xl font-medium text-[var(--tbc-ink)]">
                {section.title}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[var(--tbc-ink-muted)] sm:text-base">
                {section.body}
              </p>
            </section>
          ))}
        </div>
      </main>
      <Footer contact={contact} />
    </div>
  );
}
