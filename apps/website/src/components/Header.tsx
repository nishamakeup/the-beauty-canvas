import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

export function Header() {
  const { language, toggleLanguage, t } = useLanguage();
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
    <header className="sticky top-0 z-40 border-b border-[#DFD2C4]/80 bg-[#F7F3EE]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-10">
        <Link
          to="/"
          className="group flex flex-col focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C99C98]"
        >
          <span className="font-editorial text-lg font-semibold tracking-[0.14em] text-[#493B36] sm:text-xl">
            {t.brand.name}
          </span>
          <span className="text-[11px] tracking-[0.18em] text-[#6E5B54] uppercase">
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
              className="text-sm font-medium tracking-wide text-[#493B36] transition-colors hover:text-[#9E6B66] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C99C98]"
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={toggleLanguage}
            aria-label={language === 'en' ? 'Switch language to Hindi' : 'Switch language to English'}
            className="min-h-[40px] rounded-full border border-[#A9978A]/60 bg-[#FFFFFF] px-3.5 py-1.5 text-xs font-semibold tracking-wider text-[#493B36] transition-colors hover:border-[#493B36] hover:bg-[#E8D9C8]/40"
          >
            {t.nav.languageLabel}
          </button>

          <button
            type="button"
            onClick={() => handleNavClick('#book')}
            className="hidden min-h-[40px] rounded-full bg-[#493B36] px-5 py-2 text-xs font-semibold tracking-wider text-[#FFFFFF] uppercase transition-colors hover:bg-[#3A2E2A] sm:inline-flex sm:items-center"
          >
            {t.nav.book}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[#DFD2C4] bg-[#FFFFFF] text-[#493B36] lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-[#DFD2C4] bg-[#FCF9F6] px-4 py-4 lg:hidden"
        >
          <div className="flex flex-col gap-2">
            {navItems.map((item) => (
              <button
                key={item.href}
                type="button"
                onClick={() => handleNavClick(item.href)}
                className="min-h-[44px] w-full rounded-lg px-3 text-left text-sm font-medium text-[#493B36] hover:bg-[#E8D9C8]/50"
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleNavClick('#book')}
              className="mt-2 min-h-[44px] w-full rounded-full bg-[#493B36] px-5 py-2.5 text-center text-xs font-semibold tracking-wider text-[#FFFFFF] uppercase"
            >
              {t.nav.book}
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}
