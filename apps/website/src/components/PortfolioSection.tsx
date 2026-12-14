import { SERVICE_CATEGORY_LABELS } from '@beauty-canvas/shared-constants';
import type { PortfolioItem, ServiceCategory } from '@beauty-canvas/shared-types';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';

interface PortfolioSectionProps {
  items: PortfolioItem[];
  loading: boolean;
  error: string | null;
}

export function PortfolioSection({ items, loading, error }: PortfolioSectionProps) {
  const { language, t } = useLanguage();
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | ServiceCategory>('ALL');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const availableCategories = useMemo(() => {
    const set = new Set<ServiceCategory>();
    items.forEach((item) => set.add(item.category));
    return Array.from(set);
  }, [items]);

  const filteredItems = useMemo(() => {
    if (selectedCategory === 'ALL') return items;
    return items.filter((item) => item.category === selectedCategory);
  }, [items, selectedCategory]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + filteredItems.length) % filteredItems.length
        );
      }
      if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % filteredItems.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIndex, filteredItems.length]);

  const activeItem = lightboxIndex !== null ? filteredItems[lightboxIndex] : null;

  return (
    <section
      id="portfolio"
      className="border-b border-[#DFD2C4] bg-[#FFFFFF] py-16 sm:py-20 lg:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.22em] text-[#C99C98] uppercase">
              {t.portfolio.eyebrow}
            </p>
            <h2 className="font-editorial mt-2 text-3xl font-medium text-[#493B36] sm:text-4xl lg:text-5xl">
              {t.portfolio.heading}
            </h2>
            <p className="mt-4 text-base leading-relaxed text-[#6E5B54]">
              {t.portfolio.subtitle}
            </p>
          </div>

          {availableCategories.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('ALL');
                  setLightboxIndex(null);
                }}
                className={`min-h-[40px] rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                  selectedCategory === 'ALL'
                    ? 'bg-[#493B36] text-[#FFFFFF]'
                    : 'border border-[#DFD2C4] bg-[#F7F3EE] text-[#493B36] hover:bg-[#E8D9C8]'
                }`}
              >
                {t.portfolio.allCategories}
              </button>
              {availableCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat);
                    setLightboxIndex(null);
                  }}
                  className={`min-h-[40px] rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                    selectedCategory === cat
                      ? 'bg-[#493B36] text-[#FFFFFF]'
                      : 'border border-[#DFD2C4] bg-[#F7F3EE] text-[#493B36] hover:bg-[#E8D9C8]'
                  }`}
                >
                  {SERVICE_CATEGORY_LABELS[cat]?.[language] ?? cat}
                </button>
              ))}
            </div>
          )}
        </div>

        {loading && (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="aspect-[4/5] animate-pulse rounded-2xl border border-[#DFD2C4] bg-[#F7F3EE]"
              />
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="mt-10 rounded-2xl border border-[#DFD2C4] bg-[#F7F3EE] p-6 text-sm text-[#9E4747]">
            {t.portfolio.error}
          </div>
        )}

        {!loading && !error && filteredItems.length === 0 && (
          <div className="mt-10 rounded-2xl border border-dashed border-[#A9978A] bg-[#F7F3EE] px-6 py-14 text-center">
            <h3 className="font-editorial text-2xl font-medium text-[#493B36]">
              {t.portfolio.emptyTitle}
            </h3>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-[#6E5B54]">
              {t.portfolio.emptyBody}
            </p>
          </div>
        )}

        {!loading && !error && filteredItems.length > 0 && (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredItems.map((item, idx) => {
              const title = language === 'hi' ? item.title_hi : item.title_en;
              const caption = language === 'hi' ? item.caption_hi : item.caption_en;
              const imgSrc = item.thumbnail_url || item.public_url || '';

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setLightboxIndex(idx)}
                  className="group overflow-hidden rounded-2xl border border-[#DFD2C4] bg-[#FCF9F6] text-left transition-shadow hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C99C98]"
                >
                  <div className="aspect-[4/5] w-full overflow-hidden bg-[#E8D9C8]">
                    <img
                      src={imgSrc}
                      alt={title}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="p-4">
                    <p className="text-[11px] font-semibold tracking-[0.16em] text-[#A9978A] uppercase">
                      {SERVICE_CATEGORY_LABELS[item.category]?.[language] ?? item.category}
                    </p>
                    <h3 className="font-editorial mt-1 text-xl font-medium text-[#493B36]">
                      {title}
                    </h3>
                    {caption && (
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#6E5B54]">
                        {caption}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Lightbox Modal */}
      {activeItem && lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={language === 'hi' ? activeItem.title_hi : activeItem.title_en}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#493B36]/90 p-4 backdrop-blur-sm"
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="relative w-full max-w-3xl overflow-hidden rounded-2xl bg-[#FFFFFF] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label={t.portfolio.closeLightbox}
              className="absolute top-3 right-3 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#FFFFFF]/90 text-[#493B36] shadow hover:bg-[#FFFFFF]"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="relative flex max-h-[70vh] items-center justify-center bg-[#F7F3EE]">
              <img
                src={activeItem.public_url || activeItem.thumbnail_url || ''}
                alt={language === 'hi' ? activeItem.title_hi : activeItem.title_en}
                className="max-h-[70vh] w-auto object-contain"
              />

              {filteredItems.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label={t.portfolio.previous}
                    onClick={() =>
                      setLightboxIndex(
                        (lightboxIndex - 1 + filteredItems.length) % filteredItems.length
                      )
                    }
                    className="absolute left-3 inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#FFFFFF]/90 text-[#493B36] shadow hover:bg-[#FFFFFF]"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    aria-label={t.portfolio.next}
                    onClick={() =>
                      setLightboxIndex((lightboxIndex + 1) % filteredItems.length)
                    }
                    className="absolute right-3 inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#FFFFFF]/90 text-[#493B36] shadow hover:bg-[#FFFFFF]"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>

            <div className="p-5 sm:p-6">
              <p className="text-xs font-semibold tracking-[0.16em] text-[#A9978A] uppercase">
                {SERVICE_CATEGORY_LABELS[activeItem.category]?.[language] ?? activeItem.category}
              </p>
              <h3 className="font-editorial mt-1 text-2xl font-medium text-[#493B36]">
                {language === 'hi' ? activeItem.title_hi : activeItem.title_en}
              </h3>
              {(language === 'hi' ? activeItem.caption_hi : activeItem.caption_en) && (
                <p className="mt-2 text-sm text-[#6E5B54]">
                  {language === 'hi' ? activeItem.caption_hi : activeItem.caption_en}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
