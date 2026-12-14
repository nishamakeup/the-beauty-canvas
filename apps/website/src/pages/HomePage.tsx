import {
  DEFAULT_CONTACT_PLACEHOLDERS,
  mergeServiceCategories,
} from '@beauty-canvas/shared-constants';
import type {
  BusinessContactSettings,
  FaqItem,
  PortfolioItem,
  ServiceCategoryDefinition,
  ServiceItem,
  TestimonialItem,
} from '@beauty-canvas/shared-types';
import { useEffect, useState } from 'react';
import { AboutSection } from '../components/AboutSection';
import { BookingSection } from '../components/BookingSection';
import { ContactSection } from '../components/ContactSection';
import { FaqSection } from '../components/FaqSection';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { HeroSection } from '../components/HeroSection';
import { PortfolioSection } from '../components/PortfolioSection';
import { ServicesSection } from '../components/ServicesSection';
import { TestimonialsSection } from '../components/TestimonialsSection';
import {
  fetchActiveServices,
  fetchPublicContactSettings,
  fetchPublicFaqs,
  fetchPublicServiceCategories,
  fetchPublishedPortfolio,
  fetchPublishedTestimonials,
} from '../lib/api';

export function HomePage() {
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [servicesLoading, setServicesLoading] = useState(true);
  const [servicesError, setServicesError] = useState<string | null>(null);
  const [categories, setCategories] = useState<ServiceCategoryDefinition[]>(() =>
    mergeServiceCategories()
  );

  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([]);
  const [portfolioLoading, setPortfolioLoading] = useState(true);
  const [portfolioError, setPortfolioError] = useState<string | null>(null);

  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [testimonials, setTestimonials] = useState<TestimonialItem[]>([]);
  const [contact, setContact] = useState<BusinessContactSettings>({
    ...DEFAULT_CONTACT_PLACEHOLDERS,
  });

  const [preselectedServiceId, setPreselectedServiceId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    fetchActiveServices()
      .then((data) => active && setServices(data))
      .catch((err) => active && setServicesError(err.message))
      .finally(() => active && setServicesLoading(false));

    fetchPublishedPortfolio()
      .then((data) => active && setPortfolio(data))
      .catch((err) => active && setPortfolioError(err.message))
      .finally(() => active && setPortfolioLoading(false));

    fetchPublicFaqs()
      .then((data) => active && setFaqs(data))
      .catch(() => undefined);

    fetchPublishedTestimonials()
      .then((data) => active && setTestimonials(data))
      .catch(() => undefined);

    fetchPublicContactSettings()
      .then((data) => active && setContact(data))
      .catch(() => undefined);

    fetchPublicServiceCategories()
      .then((data) => active && setCategories(data))
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  const handleSelectService = (serviceId: string) => {
    setPreselectedServiceId(serviceId);
    const bookEl = document.querySelector('#book');
    if (bookEl) bookEl.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-[var(--tbc-bg)] text-[var(--tbc-ink)]">
      <Header />
      <main>
        <HeroSection />
        <AboutSection />
        <ServicesSection
          services={services}
          categories={categories}
          loading={servicesLoading}
          error={servicesError}
          onSelectService={handleSelectService}
        />
        <PortfolioSection
          items={portfolio}
          categories={categories}
          loading={portfolioLoading}
          error={portfolioError}
        />
        <BookingSection
          services={services}
          preselectedServiceId={preselectedServiceId}
        />
        <TestimonialsSection items={testimonials} />
        <FaqSection faqs={faqs} />
        <ContactSection contact={contact} />
      </main>
      <Footer contact={contact} />
    </div>
  );
}
