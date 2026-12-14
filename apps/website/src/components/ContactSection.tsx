import type { BusinessContactSettings } from '@beauty-canvas/shared-types';
import { Instagram, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

interface ContactSectionProps {
  contact: BusinessContactSettings;
}

export function ContactSection({ contact }: ContactSectionProps) {
  const { language, t } = useLanguage();

  const whatsappDigits = contact.whatsapp_number.replace(/\D/g, '');
  const whatsappUrl = whatsappDigits
    ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
        'Hello Nisha, I would like to enquire about a makeup appointment with THE BEAUTY CANVAS.'
      )}`
    : null;

  const instagramHref =
    contact.instagram_url ||
    (contact.instagram_handle
      ? `https://instagram.com/${contact.instagram_handle.replace(/^@/, '')}`
      : '');

  const hasPhone = Boolean(contact.phone.trim());
  const visibleCardCount = 3 + (hasPhone ? 1 : 0);

  return (
    <section id="contact" className="border-b border-[#DFD2C4] bg-[#FFFFFF] py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold tracking-[0.22em] text-[#C99C98] uppercase">
              {t.contact.eyebrow}
            </p>
            <h2 className="font-editorial mt-2 text-3xl font-medium text-[#493B36] sm:text-4xl">
              {t.contact.heading}
            </h2>
            <p className="mt-4 text-base leading-relaxed text-[#6E5B54]">
              {t.contact.subtitle}
            </p>

            {(whatsappUrl || instagramHref) && (
              <div className="mt-7 flex flex-wrap gap-3">
                {whatsappUrl && (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[48px] items-center gap-2.5 rounded-full bg-[#493B36] px-6 py-3 text-sm font-semibold text-[#FFFFFF] transition-colors hover:bg-[#3A2E2A]"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>{t.contact.whatsappCta}</span>
                  </a>
                )}
                {instagramHref && (
                  <a
                    href={instagramHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex min-h-[48px] items-center gap-2.5 rounded-full px-6 py-3 text-sm font-semibold transition-colors ${
                      whatsappUrl
                        ? 'border border-[#493B36] text-[#493B36] hover:bg-[#F7F3EE]'
                        : 'bg-[#493B36] text-[#FFFFFF] hover:bg-[#3A2E2A]'
                    }`}
                  >
                    <Instagram className="h-4 w-4" />
                    <span>{contact.instagram_handle || 'Instagram'}</span>
                  </a>
                )}
              </div>
            )}
          </div>

          <div
            className={`grid gap-4 lg:col-span-7 ${
              visibleCardCount === 4 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'
            }`}
          >
            {hasPhone && (
              <div className="rounded-2xl border border-[#DFD2C4] bg-[#FCF9F6] p-5">
                <Phone className="h-5 w-5 text-[#C99C98]" />
                <p className="mt-3 text-xs font-semibold tracking-wider text-[#A9978A] uppercase">
                  {t.contact.phoneLabel}
                </p>
                <a
                  href={`tel:${contact.phone}`}
                  className="mt-1 block text-sm font-semibold text-[#493B36] hover:underline"
                >
                  {contact.phone}
                </a>
              </div>
            )}

            <div className="rounded-2xl border border-[#DFD2C4] bg-[#FCF9F6] p-5">
              <Mail className="h-5 w-5 text-[#C99C98]" />
              <p className="mt-3 text-xs font-semibold tracking-wider text-[#A9978A] uppercase">
                {t.contact.emailLabel}
              </p>
              {contact.email ? (
                <a
                  href={`mailto:${contact.email}`}
                  className="mt-1 block break-all text-sm font-semibold text-[#493B36] hover:underline"
                >
                  {contact.email}
                </a>
              ) : (
                <p className="mt-1 text-sm text-[#6E5B54]">{t.contact.notConfigured}</p>
              )}
            </div>

            <div className="rounded-2xl border border-[#DFD2C4] bg-[#FCF9F6] p-5">
              <Instagram className="h-5 w-5 text-[#C99C98]" />
              <p className="mt-3 text-xs font-semibold tracking-wider text-[#A9978A] uppercase">
                {t.contact.instagramLabel}
              </p>
              {instagramHref ? (
                <a
                  href={instagramHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 block break-words text-sm font-semibold text-[#493B36] hover:underline"
                >
                  {contact.instagram_handle || instagramHref}
                </a>
              ) : (
                <p className="mt-1 text-sm text-[#6E5B54]">{t.contact.notConfigured}</p>
              )}
            </div>

            <div className="rounded-2xl border border-[#DFD2C4] bg-[#FCF9F6] p-5">
              <MapPin className="h-5 w-5 text-[#C99C98]" />
              <p className="mt-3 text-xs font-semibold tracking-wider text-[#A9978A] uppercase">
                {t.contact.locationLabel}
              </p>
              <p className="mt-1 text-sm font-semibold text-[#493B36]">
                {language === 'hi' ? contact.location_hi : contact.location_en}
              </p>
              <p className="mt-1 text-xs text-[#6E5B54]">
                {language === 'hi' ? contact.studio_note_hi : contact.studio_note_en}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
