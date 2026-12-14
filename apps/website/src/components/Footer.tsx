import type { BusinessContactSettings } from '@beauty-canvas/shared-types';
import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

interface FooterProps {
  contact: BusinessContactSettings;
}

export function Footer({ contact }: FooterProps) {
  const { language, t } = useLanguage();
  const year = new Date().getFullYear();

  const whatsappDigits = contact.whatsapp_number.replace(/\D/g, '');
  const whatsappUrl = whatsappDigits ? `https://wa.me/${whatsappDigits}` : null;
  const instagramHref =
    contact.instagram_url ||
    (contact.instagram_handle
      ? `https://instagram.com/${contact.instagram_handle.replace(/^@/, '')}`
      : '');

  return (
    <footer className="bg-[#493B36] text-[#F7F3EE] dark:border-t dark:border-[#3E312B] dark:bg-[#100C0B]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-10 lg:py-16">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-1">
            <p className="font-editorial text-xl font-semibold tracking-[0.14em] text-[#FFFFFF]">
              {t.brand.name}
            </p>
            <p className="mt-1 text-xs tracking-[0.18em] text-[#E8D9C8] uppercase">
              {t.brand.subline}
            </p>
            <p className="mt-4 text-xs leading-relaxed text-[#E8D9C8]/90">{t.footer.tagline}</p>
          </div>

          <div>
            <h3 className="text-xs font-semibold tracking-[0.18em] text-[#C99C98] uppercase">
              {t.footer.quickLinks}
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#E8D9C8]">
              <li>
                <a href="/#about" className="hover:text-[#FFFFFF]">
                  {t.nav.about}
                </a>
              </li>
              <li>
                <a href="/#services" className="hover:text-[#FFFFFF]">
                  {t.nav.services}
                </a>
              </li>
              <li>
                <a href="/#portfolio" className="hover:text-[#FFFFFF]">
                  {t.nav.portfolio}
                </a>
              </li>
              <li>
                <a href="/#book" className="hover:text-[#FFFFFF]">
                  {t.nav.book}
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold tracking-[0.18em] text-[#C99C98] uppercase">
              {t.footer.connect}
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#E8D9C8]">
              <li>{language === 'hi' ? contact.location_hi : contact.location_en}</li>
              {contact.email && (
                <li>
                  <a href={`mailto:${contact.email}`} className="break-all hover:text-[#FFFFFF]">
                    {contact.email}
                  </a>
                </li>
              )}
              {contact.phone && (
                <li>
                  <a href={`tel:${contact.phone}`} className="hover:text-[#FFFFFF]">
                    {contact.phone}
                  </a>
                </li>
              )}
              {whatsappUrl && (
                <li>
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#FFFFFF]"
                  >
                    WhatsApp
                  </a>
                </li>
              )}
              {instagramHref && (
                <li>
                  <a
                    href={instagramHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#FFFFFF]"
                  >
                    {contact.instagram_handle || 'Instagram'}
                  </a>
                </li>
              )}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold tracking-[0.18em] text-[#C99C98] uppercase">
              {t.footer.legal}
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#E8D9C8]">
              <li>
                <Link to="/privacy-policy" className="hover:text-[#FFFFFF]">
                  {t.nav.privacy}
                </Link>
              </li>
            </ul>
            <p className="mt-4 text-xs leading-relaxed text-[#A9978A]">{t.footer.privacyNote}</p>
          </div>
        </div>

        <div className="mt-12 border-t border-[#6E5B54]/60 pt-6 text-center text-xs text-[#E8D9C8]/80">
          © {year} {t.footer.copyright}
        </div>
      </div>
    </footer>
  );
}
