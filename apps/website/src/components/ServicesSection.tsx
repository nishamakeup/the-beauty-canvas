import { SERVICE_CATEGORY_LABELS } from '@beauty-canvas/shared-constants';
import type { ServiceItem } from '@beauty-canvas/shared-types';
import { ArrowUpRight } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

interface ServicesSectionProps {
  services: ServiceItem[];
  loading: boolean;
  error: string | null;
  onSelectService: (serviceId: string) => void;
}

export function ServicesSection({
  services,
  loading,
  error,
  onSelectService,
}: ServicesSectionProps) {
  const { language, t } = useLanguage();

  return (
    <section id="services" className="border-b border-[#DFD2C4] bg-[#F7F3EE] py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.22em] text-[#C99C98] uppercase">
            {t.services.eyebrow}
          </p>
          <h2 className="font-editorial mt-2 text-3xl font-medium text-[#493B36] sm:text-4xl lg:text-5xl">
            {t.services.heading}
          </h2>
          <p className="mt-4 text-base leading-relaxed text-[#6E5B54]">
            {t.services.subtitle}
          </p>
        </div>

        {loading && (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-56 animate-pulse rounded-2xl border border-[#DFD2C4] bg-[#FFFFFF] p-6"
              />
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="mt-10 rounded-2xl border border-[#DFD2C4] bg-[#FFFFFF] p-6 text-sm text-[#9E4747]">
            {t.services.error}
          </div>
        )}

        {!loading && !error && services.length === 0 && (
          <div className="mt-10 rounded-2xl border border-[#DFD2C4] bg-[#FFFFFF] p-8 text-center text-sm text-[#6E5B54]">
            {t.services.empty}
          </div>
        )}

        {!loading && !error && services.length > 0 && (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service) => {
              const name = language === 'hi' ? service.name_hi : service.name_en;
              const desc = language === 'hi' ? service.description_hi : service.description_en;
              const categoryLabel =
                SERVICE_CATEGORY_LABELS[service.category]?.[language] ?? service.category;
              const priceLabel =
                service.starting_price !== null
                  ? `${t.services.startingFrom} ₹${service.starting_price.toLocaleString('en-IN')}`
                  : t.services.contactForPricing;

              return (
                <article
                  key={service.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#DFD2C4] bg-[#FFFFFF] p-6 transition-shadow hover:shadow-md"
                >
                  <div>
                    {service.image_url && (
                      <div className="mb-5 aspect-[16/10] overflow-hidden rounded-xl bg-[#E8D9C8]">
                        <img
                          src={service.image_url}
                          alt={name}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold tracking-[0.16em] text-[#A9978A] uppercase">
                        {categoryLabel}
                      </span>
                      {service.duration_minutes && (
                        <span className="text-xs text-[#6E5B54]">
                          {service.duration_minutes} {t.services.durationUnit}
                        </span>
                      )}
                    </div>

                    <h3 className="font-editorial mt-2 text-2xl font-medium text-[#493B36]">
                      {name}
                    </h3>

                    <p className="mt-3 text-sm leading-relaxed text-[#6E5B54]">{desc}</p>
                  </div>

                  <div className="mt-6 border-t border-[#E8D9C8] pt-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-semibold text-[#493B36]">{priceLabel}</p>
                      <button
                        type="button"
                        onClick={() => onSelectService(service.id)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#493B36]/30 px-4 py-1.5 text-xs font-semibold text-[#493B36] transition-colors hover:border-[#493B36] hover:bg-[#E8D9C8]/50"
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
