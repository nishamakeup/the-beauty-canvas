import { getServiceCategoryLabel } from '@beauty-canvas/shared-constants';
import type {
  PortfolioItem,
  ServiceCategory,
  ServiceCategoryDefinition,
} from '@beauty-canvas/shared-types';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';

interface PortfolioSectionProps {
  items: PortfolioItem[];
  categories?: ServiceCategoryDefinition[];
  loading: boolean;
  error: string | null;
}

export function PortfolioSection({ items, categories, loading, error }: PortfolioSectionProps) {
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
      className="border-b border-[var(--tbc-border)] bg-[var(--tbc-surface)] py-16 sm:py-20 lg:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.22em] text-[var(--tbc-rose)] uppercase">
              {t.portfolio.eyebrow}
            </p>
            <h2 className="font-editorial mt-2 text-3xl font-medium text-[var(--tbc-ink)] sm:text-4xl lg:text-5xl">
              {t.portfolio.heading}
            </h2>
            <p className="mt-4 text-base leading-relaxed text-[var(--tbc-ink-muted)]">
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
                    ? 'bg-[var(--tbc-btn-bg)] text-[var(--tbc-btn-text)]'
                    : 'border border-[var(--tbc-border)] bg-[var(--tbc-bg)] text-[var(--tbc-ink)] hover:bg-[var(--tbc-champagne)]'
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
                      ? 'bg-[var(--tbc-btn-bg)] text-[var(--tbc-btn-text)]'
                      : 'border border-[var(--tbc-border)] bg-[var(--tbc-bg)] text-[var(--tbc-ink)] hover:bg-[var(--tbc-champagne)]'
                  }`}
                >
                  {getServiceCategoryLabel(cat, language, categories)}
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
                className="aspect-[4/5] animate-pulse rounded-2xl border border-[var(--tbc-border)] bg-[var(--tbc-bg)]"
              />
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="mt-10 rounded-2xl border border-[var(--tbc-border)] bg-[var(--tbc-bg)] p-6 text-sm text-[var(--tbc-error-text)]">
            {t.portfolio.error}
          </div>
        )}

        {!loading && !error && filteredItems.length === 0 && (
          <div className="mt-10 rounded-2xl border border-dashed border-[var(--tbc-taupe)] bg-[var(--tbc-bg)] px-6 py-14 text-center">
            <h3 className="font-editorial text-2xl font-medium text-[var(--tbc-ink)]">
              {t.portfolio.emptyTitle}
            </h3>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-[var(--tbc-ink-muted)]">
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
                  className="group overflow-hidden rounded-2xl border border-[var(--tbc-border)] bg-[var(--tbc-surface-alt)] text-left transition-shadow hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tbc-rose)]"
                >
                  <div className="aspect-[4/5] w-full overflow-hidden bg-[var(--tbc-champagne)]">
                    <img
                      src={imgSrc}
                      alt={title}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="p-4">
                    <p className="text-[11px] font-semibold tracking-[0.16em] text-[var(--tbc-taupe)] uppercase">
                      {getServiceCategoryLabel(item.category, language, categories)}
                    </p>
                    <h3 className="font-editorial mt-1 text-xl font-medium text-[var(--tbc-ink)]">
                      {title}
                    </h3>
                    {caption && (
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--tbc-ink-muted)]">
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#16110F]/88 p-4 backdrop-blur-sm"
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="relative w-full max-w-3xl overflow-hidden rounded-2xl border border-[var(--tbc-border)] bg-[var(--tbc-surface)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label={t.portfolio.closeLightbox}
              className="absolute top-3 right-3 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--tbc-surface)]/95 text-[var(--tbc-ink)] shadow hover:bg-[var(--tbc-surface)]"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="relative flex max-h-[70vh] items-center justify-center bg-[var(--tbc-bg)]">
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
                    className="absolute left-3 inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--tbc-surface)]/95 text-[var(--tbc-ink)] shadow hover:bg-[var(--tbc-surface)]"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    aria-label={t.portfolio.next}
                    onClick={() =>
                      setLightboxIndex((lightboxIndex + 1) % filteredItems.length)
                    }
                    className="absolute right-3 inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--tbc-surface)]/95 text-[var(--tbc-ink)] shadow hover:bg-[var(--tbc-surface)]"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>

            <div className="p-5 sm:p-6">
              <p className="text-xs font-semibold tracking-[0.16em] text-[var(--tbc-taupe)] uppercase">
                {getServiceCategoryLabel(activeItem.category, language, categories)}
              </p>
              <h3 className="font-editorial mt-1 text-2xl font-medium text-[var(--tbc-ink)]">
                {language === 'hi' ? activeItem.title_hi : activeItem.title_en}
              </h3>
              {(language === 'hi' ? activeItem.caption_hi : activeItem.caption_en) && (
                <p className="mt-2 text-sm text-[var(--tbc-ink-muted)]">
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
