import type { TestimonialItem } from '@beauty-canvas/shared-types';
import { useLanguage } from '../context/LanguageContext';

interface TestimonialsSectionProps {
  items: TestimonialItem[];
}

export function TestimonialsSection({ items }: TestimonialsSectionProps) {
  const { language, t } = useLanguage();

  return (
    <section className="border-b border-[var(--tbc-border)] bg-[var(--tbc-surface)] py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.22em] text-[var(--tbc-rose)] uppercase">
            {t.testimonials.eyebrow}
          </p>
          <h2 className="font-editorial mt-2 text-3xl font-medium text-[var(--tbc-ink)] sm:text-4xl">
            {t.testimonials.heading}
          </h2>
        </div>

        {items.length > 0 ? (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <blockquote
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-[var(--tbc-border)] bg-[var(--tbc-surface-alt)] p-6"
              >
                <p className="text-sm leading-relaxed text-[var(--tbc-ink)]">
                  “{language === 'hi' && item.quote_hi ? item.quote_hi : item.quote_en}”
                </p>
                <footer className="mt-5 border-t border-[var(--tbc-champagne)] pt-3">
                  <p className="text-sm font-semibold text-[var(--tbc-ink)]">{item.client_name}</p>
                  {(language === 'hi' ? item.occasion_hi : item.occasion_en) && (
                    <p className="text-xs text-[var(--tbc-ink-muted)]">
                      {language === 'hi' ? item.occasion_hi : item.occasion_en}
                    </p>
                  )}
                </footer>
              </blockquote>
            ))}
          </div>
        ) : (
          <div className="mt-8 rounded-2xl border border-dashed border-[var(--tbc-border)] bg-[var(--tbc-surface-alt)] px-6 py-10 text-center">
            <h3 className="font-editorial text-2xl font-medium text-[var(--tbc-ink)]">
              {t.testimonials.placeholderTitle}
            </h3>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[var(--tbc-ink-muted)]">
              {t.testimonials.placeholderBody}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
