import { getServiceCategoryLabel } from '@beauty-canvas/shared-constants';
import type { ServiceCategoryDefinition, ServiceItem } from '@beauty-canvas/shared-types';
import { ArrowUpRight } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

interface ServicesSectionProps {
  services: ServiceItem[];
  categories?: ServiceCategoryDefinition[];
  loading: boolean;
  error: string | null;
  onSelectService: (serviceId: string) => void;
}

export function ServicesSection({
  services,
  categories,
  loading,
  error,
  onSelectService,
}: ServicesSectionProps) {
  const { language, t } = useLanguage();

  return (
    <section id="services" className="border-b border-[var(--tbc-border)] bg-[var(--tbc-bg)] py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.22em] text-[var(--tbc-rose)] uppercase">
            {t.services.eyebrow}
          </p>
          <h2 className="font-editorial mt-2 text-3xl font-medium text-[var(--tbc-ink)] sm:text-4xl lg:text-5xl">
            {t.services.heading}
          </h2>
          <p className="mt-4 text-base leading-relaxed text-[var(--tbc-ink-muted)]">
            {t.services.subtitle}
          </p>
        </div>

        {loading && (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-56 animate-pulse rounded-2xl border border-[var(--tbc-border)] bg-[var(--tbc-surface)] p-6"
              />
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="mt-10 rounded-2xl border border-[var(--tbc-border)] bg-[var(--tbc-surface)] p-6 text-sm text-[var(--tbc-error-text)]">
            {t.services.error}
          </div>
        )}

        {!loading && !error && services.length === 0 && (
          <div className="mt-10 rounded-2xl border border-[var(--tbc-border)] bg-[var(--tbc-surface)] p-8 text-center text-sm text-[var(--tbc-ink-muted)]">
            {t.services.empty}
          </div>
        )}

        {!loading && !error && services.length > 0 && (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service) => {
              const name = language === 'hi' ? service.name_hi : service.name_en;
              const desc = language === 'hi' ? service.description_hi : service.description_en;
              const categoryLabel = getServiceCategoryLabel(
                service.category,
                language,
                categories
              );
              const priceLabel =
                service.starting_price !== null
                  ? `${t.services.startingFrom} ₹${service.starting_price.toLocaleString('en-IN')}`
                  : t.services.contactForPricing;

              return (
                <article
                  key={service.id}
                  className="flex flex-col justify-between rounded-2xl border border-[var(--tbc-border)] bg-[var(--tbc-surface)] p-6 transition-shadow hover:shadow-md"
                >
                  <div>
                    {service.image_url && (
                      <div className="mb-5 aspect-[16/10] overflow-hidden rounded-xl bg-[var(--tbc-champagne)]">
                        <img
                          src={service.image_url}
                          alt={name}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold tracking-[0.16em] text-[var(--tbc-taupe)] uppercase">
                        {categoryLabel}
                      </span>
                      {service.duration_minutes && (
                        <span className="text-xs text-[var(--tbc-ink-muted)]">
                          {service.duration_minutes} {t.services.durationUnit}
                        </span>
                      )}
                    </div>

                    <h3 className="font-editorial mt-2 text-2xl font-medium text-[var(--tbc-ink)]">
                      {name}
                    </h3>

                    <p className="mt-3 text-sm leading-relaxed text-[var(--tbc-ink-muted)]">{desc}</p>
                  </div>

                  <div className="mt-6 border-t border-[var(--tbc-champagne)] pt-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-semibold text-[var(--tbc-ink)]">{priceLabel}</p>
                      <button
                        type="button"
                        onClick={() => onSelectService(service.id)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[var(--tbc-border)] px-4 py-1.5 text-xs font-semibold text-[var(--tbc-ink)] transition-colors hover:border-[var(--tbc-ink)] hover:bg-[var(--tbc-champagne)]"
                      >
                        <span>{t.services.bookThisService}</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
