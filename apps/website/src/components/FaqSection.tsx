import type { FaqItem } from '@beauty-canvas/shared-types';
import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { useLanguage } from '../context/LanguageContext';

interface FaqSectionProps {
  faqs: FaqItem[];
}

export function FaqSection({ faqs }: FaqSectionProps) {
  const { language, t } = useLanguage();
  const [openId, setOpenId] = useState<string | null>(faqs[0]?.id ?? null);

  return (
    <section id="faqs" className="border-b border-[var(--tbc-border)] bg-[var(--tbc-bg)] py-16 sm:py-20">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-10">
        <div className="text-center">
          <p className="text-xs font-semibold tracking-[0.22em] text-[var(--tbc-rose)] uppercase">
            {t.faqs.eyebrow}
          </p>
          <h2 className="font-editorial mt-2 text-3xl font-medium text-[var(--tbc-ink)] sm:text-4xl">
            {t.faqs.heading}
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[var(--tbc-ink-muted)] sm:text-base">
            {t.faqs.subtitle}
          </p>
        </div>

        {faqs.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-[var(--tbc-border)] bg-[var(--tbc-surface)] p-6 text-center text-sm text-[var(--tbc-ink-muted)]">
            {t.faqs.empty}
          </div>
        ) : (
          <div className="mt-10 space-y-3">
            {faqs.map((faq) => {
              const isOpen = openId === faq.id;
              const question = language === 'hi' ? faq.question_hi : faq.question_en;
              const answer = language === 'hi' ? faq.answer_hi : faq.answer_en;

              return (
                <div
                  key={faq.id}
                  className="overflow-hidden rounded-2xl border border-[var(--tbc-border)] bg-[var(--tbc-surface)]"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenId(isOpen ? null : faq.id)}
                    className="flex min-h-[56px] w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-[var(--tbc-ink)] sm:px-6 sm:text-base"
                  >
                    <span>{question}</span>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-[var(--tbc-taupe)] transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-[var(--tbc-champagne)] px-5 py-4 text-sm leading-relaxed text-[var(--tbc-ink-muted)] sm:px-6">
                      {answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
