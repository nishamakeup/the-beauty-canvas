import { ArrowRight } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export function HeroSection() {
  const { t } = useLanguage();

  const scrollToSection = (id: string) => {
    const el = document.querySelector(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section
      id="home"
      className="relative overflow-hidden border-b border-[var(--tbc-border)] bg-[var(--tbc-bg)]"
    >
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:gap-12 lg:px-10 lg:py-24">
        <div className="animate-fade-up lg:col-span-6">
          <p className="mb-4 text-xs font-semibold tracking-[0.22em] text-[var(--tbc-ink-muted)] uppercase">
            {t.hero.eyebrow}
          </p>

          <h1 className="font-editorial text-4xl leading-[1.12] font-medium tracking-tight text-[var(--tbc-ink)] sm:text-5xl lg:text-6xl">
            {t.hero.headline}
          </h1>

          <p className="mt-6 max-w-xl text-base leading-relaxed text-[var(--tbc-ink-muted)] sm:text-lg">
            {t.hero.subtitle}
          </p>

          <div className="mt-8 flex flex-col gap-3.5 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => scrollToSection('#book')}
              className="inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-full bg-[var(--tbc-btn-bg)] px-7 py-3 text-sm font-semibold tracking-wide text-[var(--tbc-btn-text)] transition-colors hover:bg-[var(--tbc-btn-hover)]"
            >
              <span>{t.hero.primaryCta}</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => scrollToSection('#portfolio')}
              className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-[var(--tbc-border)] bg-[var(--tbc-surface)] px-7 py-3 text-sm font-semibold tracking-wide text-[var(--tbc-ink)] transition-colors hover:border-[var(--tbc-ink)] hover:bg-[var(--tbc-champagne)]"
            >
              {t.hero.secondaryCta}
            </button>
          </div>

          <div className="mt-10 border-t border-[var(--tbc-border)] pt-6">
            <p className="font-editorial text-lg tracking-[0.12em] text-[var(--tbc-ink)]">
              {t.brand.name}{' '}
              <span className="text-sm font-normal italic text-[var(--tbc-ink-muted)]">
                {t.brand.subline}
              </span>
            </p>
            <p className="mt-1 text-xs tracking-[0.15em] text-[var(--tbc-taupe)] uppercase">
              {t.hero.editorialBadge}
            </p>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="relative mx-auto max-w-xl overflow-hidden rounded-2xl border border-[var(--tbc-border)] bg-[var(--tbc-champagne)] p-3 shadow-sm sm:p-4">
            <div className="aspect-[4/5] w-full overflow-hidden rounded-xl bg-[var(--tbc-champagne)]">
              <img
                src="/images/hero-editorial.jpg"
                alt="THE BEAUTY CANVAS by Nisha Sharma editorial beauty studio visual"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
