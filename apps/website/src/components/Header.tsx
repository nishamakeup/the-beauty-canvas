import { Menu, Moon, Sun, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';

export function Header() {
  const { language, toggleLanguage, t } = useLanguage();
  const { isDark, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const navItems = [
    { href: '#about', label: t.nav.about },
    { href: '#services', label: t.nav.services },
    { href: '#portfolio', label: t.nav.portfolio },
    { href: '#faqs', label: t.nav.faqs },
    { href: '#contact', label: t.nav.contact },
  ];

  const handleNavClick = (hash: string) => {
    setMobileOpen(false);
    if (location.pathname !== '/') {
      navigate(`/${hash}`);
      return;
    }
    const target = document.querySelector(hash);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--tbc-border)] bg-[#F7F3EE]/95 backdrop-blur-md dark:bg-[#16110F]/95">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-10">
        <Link
          to="/"
          className="group flex flex-col focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tbc-rose)]"
        >
          <span className="font-editorial text-lg font-semibold tracking-[0.14em] text-[var(--tbc-ink)] sm:text-xl">
            {t.brand.name}
          </span>
          <span className="text-[11px] tracking-[0.18em] text-[var(--tbc-ink-muted)] uppercase">
            {t.brand.subline}
          </span>
        </Link>

        {/* Desktop navigation */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-7 lg:flex">
          {navItems.map((item) => (
            <button
              key={item.href}
              type="button"
              onClick={() => handleNavClick(item.href)}
              className="text-sm font-medium tracking-wide text-[var(--tbc-ink)] transition-colors hover:text-[var(--tbc-rose-strong)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tbc-rose)]"
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? t.nav.switchToLight : t.nav.switchToDark}
            title={isDark ? t.nav.switchToLight : t.nav.switchToDark}
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full border border-[var(--tbc-border)] bg-[var(--tbc-surface)] text-[var(--tbc-ink)] transition-colors hover:border-[var(--tbc-ink)] hover:bg-[var(--tbc-champagne)]"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={toggleLanguage}
            aria-label={language === 'en' ? 'Switch language to Hindi' : 'Switch language to English'}
            className="min-h-[40px] rounded-full border border-[var(--tbc-border)] bg-[var(--tbc-surface)] px-3.5 py-1.5 text-xs font-semibold tracking-wider text-[var(--tbc-ink)] transition-colors hover:border-[var(--tbc-ink)] hover:bg-[var(--tbc-champagne)]"
          >
            {t.nav.languageLabel}
          </button>

          <button
            type="button"
            onClick={() => handleNavClick('#book')}
            className="hidden min-h-[40px] rounded-full bg-[var(--tbc-btn-bg)] px-5 py-2 text-xs font-semibold tracking-wider text-[var(--tbc-btn-text)] uppercase transition-colors hover:bg-[var(--tbc-btn-hover)] sm:inline-flex sm:items-center"
          >
            {t.nav.book}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[var(--tbc-border)] bg-[var(--tbc-surface)] text-[var(--tbc-ink)] lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-[var(--tbc-border)] bg-[var(--tbc-surface-alt)] px-4 py-4 lg:hidden"
        >
          <div className="flex flex-col gap-2">
            {navItems.map((item) => (
              <button
                key={item.href}
                type="button"
                onClick={() => handleNavClick(item.href)}
                className="min-h-[44px] w-full rounded-lg px-3 text-left text-sm font-medium text-[var(--tbc-ink)] hover:bg-[var(--tbc-champagne)]"
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleNavClick('#book')}
              className="mt-2 min-h-[44px] w-full rounded-full bg-[var(--tbc-btn-bg)] px-5 py-2.5 text-center text-xs font-semibold tracking-wider text-[var(--tbc-btn-text)] uppercase"
            >
              {t.nav.book}
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}
