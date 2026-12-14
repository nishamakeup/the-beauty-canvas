import { Check } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export function AboutSection() {
  const { t } = useLanguage();

  return (
    <section id="about" className="border-b border-[var(--tbc-border)] bg-[var(--tbc-surface)] py-16 sm:py-20 lg:py-24">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-14 lg:px-10">
        <div className="order-2 lg:order-1 lg:col-span-5">
          <div className="mx-auto max-w-md overflow-hidden rounded-2xl border border-[var(--tbc-border)] bg-[var(--tbc-bg)] p-3">
            <div className="aspect-[4/5] overflow-hidden rounded-xl bg-[var(--tbc-champagne)]">
              <img
                src="/images/studio-atelier.jpg"
                alt="THE BEAUTY CANVAS by Nisha Sharma studio vanity and artistry workspace"
                loading="lazy"
                className="h-full w-full object-cover"
              />
            </div>
            <p className="mt-3 px-1 text-center text-xs text-[var(--tbc-ink-muted)]">
              {t.about.portraitPlaceholderCaption}
            </p>
          </div>
        </div>

        <div className="order-1 lg:order-2 lg:col-span-7">
          <p className="text-xs font-semibold tracking-[0.22em] text-[var(--tbc-rose)] uppercase">
            {t.about.eyebrow}
          </p>
          <h2 className="font-editorial mt-2 text-3xl font-medium text-[var(--tbc-ink)] sm:text-4xl lg:text-5xl">
            {t.about.heading}
          </h2>

          <p className="mt-5 text-lg font-medium leading-relaxed text-[var(--tbc-ink)]">
            {t.about.lead}
          </p>
          <p className="mt-4 text-base leading-relaxed text-[var(--tbc-ink-muted)]">
            {t.about.paragraph1}
          </p>
          <p className="mt-4 text-base leading-relaxed text-[var(--tbc-ink-muted)]">
            {t.about.paragraph2}
          </p>

          <div className="mt-8 rounded-2xl border border-[var(--tbc-border)] bg-[var(--tbc-bg)] p-6">
            <h3 className="font-editorial text-xl font-medium text-[var(--tbc-ink)]">
              {t.about.highlightsTitle}
            </h3>
            <ul className="mt-4 space-y-3">
              {t.about.highlights.map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm text-[var(--tbc-ink)]">
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--tbc-champagne)] text-[var(--tbc-ink)]">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
