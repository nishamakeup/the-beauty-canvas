import { DEFAULT_TIME_SLOTS } from '@beauty-canvas/shared-constants';
import type {
  BookingSubmissionResponse,
  CommunicationMethod,
  PublicAvailabilitySummary,
  ServiceItem,
} from '@beauty-canvas/shared-types';
import {
  doTimeRangesOverlap,
  minutesToTime,
  timeToMinutes,
  validateBookingRequest,
} from '@beauty-canvas/validation';
import { Calendar, CheckCircle2, Clock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { fetchPublicAvailability, submitBookingRequest } from '../lib/api';
import { isSupabaseConfigured } from '../lib/supabase';

interface BookingSectionProps {
  services: ServiceItem[];
  preselectedServiceId: string | null;
}

interface BookingFormState {
  customer_name: string;
  phone: string;
  email: string;
  service_id: string;
  preferred_date: string;
  preferred_time: string;
  event_date: string;
  event_location: string;
  additional_requirements: string;
  preferred_communication: CommunicationMethod;
  consent_to_contact: boolean;
  website_url: string;
}

const INITIAL_FORM_STATE: BookingFormState = {
  customer_name: '',
  phone: '',
  email: '',
  service_id: '',
  preferred_date: '',
  preferred_time: '',
  event_date: '',
  event_location: '',
  additional_requirements: '',
  preferred_communication: 'WHATSAPP',
  consent_to_contact: false,
  website_url: '',
};

export function BookingSection({ services, preselectedServiceId }: BookingSectionProps) {
  const { language, t } = useLanguage();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [form, setForm] = useState<BookingFormState>(INITIAL_FORM_STATE);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submissionResult, setSubmissionResult] = useState<BookingSubmissionResponse | null>(null);

  const [availability, setAvailability] = useState<PublicAvailabilitySummary | null>(null);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);

  const todayIso = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    if (preselectedServiceId) {
      setForm((prev) => ({ ...prev, service_id: preselectedServiceId }));
      setSubmissionResult(null);
      setStep(1);
    }
  }, [preselectedServiceId]);

  useEffect(() => {
    if (!form.preferred_date) {
      setAvailability(null);
      return;
    }
    let cancelled = false;
    setAvailabilityLoading(true);
    fetchPublicAvailability(form.preferred_date)
      .then((res) => {
        if (!cancelled) setAvailability(res);
      })
      .catch(() => {
        if (!cancelled) setAvailability(null);
      })
      .finally(() => {
        if (!cancelled) setAvailabilityLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [form.preferred_date]);

  const mapIssueMessage = (code: string): string => {
    switch (code) {
      case 'CUSTOMER_NAME_REQUIRED':
        return t.booking.validation.customerNameRequired;
      case 'PHONE_INVALID':
        return t.booking.validation.phoneInvalid;
      case 'EMAIL_INVALID':
      case 'EMAIL_REQUIRED_FOR_CHANNEL':
        return t.booking.validation.emailInvalid;
      case 'SERVICE_REQUIRED':
        return t.booking.validation.serviceRequired;
      case 'PREFERRED_DATE_REQUIRED':
        return t.booking.validation.preferredDateRequired;
      case 'PREFERRED_DATE_PAST':
        return t.booking.validation.preferredDatePast;
      case 'PREFERRED_TIME_REQUIRED':
        return t.booking.validation.preferredTimeRequired;
      case 'EVENT_LOCATION_REQUIRED':
        return t.booking.validation.eventLocationRequired;
      case 'CONSENT_REQUIRED':
        return t.booking.validation.consentRequired;
      default:
        return t.booking.validation.genericError;
    }
  };

  const isTimeBlocked = (hhmm: string): boolean => {
    if (!availability) return false;
    if (availability.is_full_day_blocked) return true;
    const endTime = minutesToTime(timeToMinutes(hhmm) + 60);
    return availability.blocked_slots.some((slot) =>
      doTimeRangesOverlap(hhmm, endTime, slot.start_time, slot.end_time)
    );
  };

  const validateStep = (targetStep: 1 | 2 | 3): boolean => {
    const fullCheck = validateBookingRequest(
      { ...form, language },
      { todayIso }
    );
    const errors: Record<string, string> = {};
    const stepFields: Record<1 | 2 | 3, string[]> = {
      1: ['service_id', 'preferred_date', 'preferred_time'],
      2: ['event_date', 'event_location', 'preferred_communication'],
      3: ['customer_name', 'phone', 'email', 'consent_to_contact'],
    };

    for (const issue of fullCheck.issues) {
      if (stepFields[targetStep].includes(issue.field)) {
        errors[issue.field] = mapIssueMessage(issue.code);
      }
    }

    if (targetStep === 1 && availability?.is_full_day_blocked) {
      errors.preferred_date = t.booking.availability.dayBlocked;
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleNext = () => {
    if (step === 1 && validateStep(1)) setStep(2);
    else if (step === 2 && validateStep(2)) setStep(3);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const check = validateBookingRequest({ ...form, language }, { todayIso });
    if (!check.valid || !check.data) {
      const errors: Record<string, string> = {};
      for (const issue of check.issues) {
        errors[issue.field] = mapIssueMessage(issue.code);
      }
      setFieldErrors(errors);
      return;
    }

    if (availability?.is_full_day_blocked) {
      setFieldErrors({ preferred_date: t.booking.availability.dayBlocked });
      setStep(1);
      return;
    }

    setSubmitting(true);
    try {
      const response = await submitBookingRequest(check.data);
      setSubmissionResult(response);
      setForm(INITIAL_FORM_STATE);
      setFieldErrors({});
      setStep(1);
    } catch (err) {
      const status = (err as Error & { status?: number }).status;
      if (err instanceof Error && err.message === 'SUPABASE_NOT_CONFIGURED') {
        setSubmitError(
          language === 'hi'
            ? 'लाइव सबमिशन के लिए Supabase बैकएंड कॉन्फ़िगरेशन अभी लंबित है।'
            : 'Live booking submission requires the studio Supabase configuration (.env) to be connected.'
        );
      } else if (status === 429) {
        setSubmitError(t.booking.validation.rateLimited);
      } else {
        setSubmitError(err instanceof Error ? err.message : t.booking.validation.genericError);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const selectedService = services.find((s) => s.id === form.service_id);

  const openSlotOptions =
    availability && availability.available_slots.length > 0
      ? availability.available_slots.map((slot) => slot.start_time)
      : [...DEFAULT_TIME_SLOTS];

  return (
    <section id="book" className="border-b border-[var(--tbc-border)] bg-[var(--tbc-bg)] py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-10">
        <div className="text-center">
          <p className="text-xs font-semibold tracking-[0.22em] text-[var(--tbc-rose)] uppercase">
            {t.booking.eyebrow}
          </p>
          <h2 className="font-editorial mt-2 text-3xl font-medium text-[var(--tbc-ink)] sm:text-4xl lg:text-5xl">
            {t.booking.heading}
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[var(--tbc-ink-muted)]">
            {t.booking.subtitle}
          </p>
        </div>

        {!isSupabaseConfigured && (
          <div className="mt-6 rounded-xl border border-[var(--tbc-rose)] bg-[var(--tbc-surface-alt)] px-4 py-3 text-center text-xs text-[var(--tbc-ink-muted)]">
            {language === 'hi'
              ? 'प्रीव्यू मोड: Supabase प्रोजेक्ट क्रेडेंशियल जुड़ने के बाद बुकिंग अनुरोध सीधे डेटाबेस में सेव होंगे।'
              : 'Preview mode: Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable live booking submissions.'}
          </div>
        )}

        {submissionResult ? (
          <div
            role="status"
            className="mt-10 rounded-2xl border border-[var(--tbc-border)] bg-[var(--tbc-surface)] p-6 shadow-sm sm:p-10"
          >
            <div className="flex flex-col items-center text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--tbc-success-bg)] text-[var(--tbc-success-text)]">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <h3 className="font-editorial mt-4 text-3xl font-medium text-[var(--tbc-ink)]">
                {t.booking.success.title}
              </h3>
              <p className="mt-3 max-w-xl text-base leading-relaxed text-[var(--tbc-ink)]">
                {t.booking.success.notice}
              </p>

              <div className="mt-6 w-full max-w-md rounded-xl border border-[var(--tbc-champagne)] bg-[var(--tbc-bg)] p-5 text-left">
                <p className="text-xs font-semibold tracking-wider text-[var(--tbc-ink-muted)] uppercase">
                  {t.booking.success.referenceLabel}
                </p>
                <p className="mt-1 font-mono text-xl font-bold tracking-wider text-[var(--tbc-ink)]">
                  {submissionResult.enquiry_code}
                </p>
                <div className="mt-4 border-t border-[var(--tbc-border)] pt-3 text-xs text-[var(--tbc-ink-muted)]">
                  <p>
                    <strong className="text-[var(--tbc-ink)]">{t.booking.success.summaryStatus}:</strong>{' '}
                    {t.booking.success.statusValue}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSubmissionResult(null)}
                className="mt-8 min-h-[44px] rounded-full border border-[var(--tbc-ink)] px-6 py-2.5 text-sm font-semibold text-[var(--tbc-ink)] transition-colors hover:bg-[var(--tbc-btn-bg)] hover:text-[var(--tbc-btn-text)]"
              >
                {t.booking.buttons.bookAnother}
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-10 rounded-2xl border border-[var(--tbc-border)] bg-[var(--tbc-surface)] p-6 shadow-sm sm:p-8 lg:p-10">
            {/* Step Indicator */}
            <div className="mb-8 grid grid-cols-3 gap-2 border-b border-[var(--tbc-champagne)] pb-6">
              {[
                { num: 1, label: t.booking.steps.step1 },
                { num: 2, label: t.booking.steps.step2 },
                { num: 3, label: t.booking.steps.step3 },
              ].map((s) => (
                <div
                  key={s.num}
                  className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-semibold sm:text-sm ${
                    step === s.num
                      ? 'bg-[var(--tbc-champagne)] text-[var(--tbc-ink)]'
                      : step > s.num
                        ? 'text-[var(--tbc-success-text)]'
                        : 'text-[var(--tbc-taupe)]'
                  }`}
                >
                  <span
                    className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs ${
                      step >= s.num
                        ? 'bg-[var(--tbc-btn-bg)] text-[var(--tbc-btn-text)]'
                        : 'border border-[var(--tbc-border)] text-[var(--tbc-taupe)]'
                    }`}
                  >
                    {s.num}
                  </span>
                  <span className="truncate">{s.label}</span>
                </div>
              ))}
            </div>

            <form onSubmit={handleSubmit} noValidate>
              {/* Honeypot spam trap — hidden from real visitors */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="website_url">Website</label>
                <input
                  id="website_url"
                  name="website_url"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={form.website_url}
                  onChange={(e) => setForm((p) => ({ ...p, website_url: e.target.value }))}
                />
              </div>

              {/* Step 1: Service, Date & Time */}
              {step === 1 && (
                <div className="space-y-6">
                  <div>
                    <label
                      htmlFor="service_id"
                      className="block text-sm font-semibold text-[var(--tbc-ink)]"
                    >
                      {t.booking.fields.serviceRequested} *
                    </label>
                    <select
                      id="service_id"
                      value={form.service_id}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, service_id: e.target.value }));
                        setFieldErrors((p) => ({ ...p, service_id: '' }));
                      }}
                      className="mt-2 min-h-[46px] w-full rounded-xl border border-[var(--tbc-border)] bg-[var(--tbc-surface-alt)] px-4 text-sm text-[var(--tbc-ink)] focus:border-[var(--tbc-ink)] focus:outline-none"
                    >
                      <option value="">{t.booking.fields.selectService}</option>
                      {services.map((svc) => (
                        <option key={svc.id} value={svc.id}>
                          {language === 'hi' ? svc.name_hi : svc.name_en}
                          {svc.starting_price !== null
                            ? ` (${t.services.startingFrom} ₹${svc.starting_price.toLocaleString('en-IN')})`
                            : ''}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.service_id && (
                      <p className="mt-1.5 text-xs text-[var(--tbc-error-text)]">{fieldErrors.service_id}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="preferred_date"
                      className="flex items-center gap-2 text-sm font-semibold text-[var(--tbc-ink)]"
                    >
                      <Calendar className="h-4 w-4 text-[var(--tbc-taupe)]" />
                      <span>{t.booking.fields.preferredDate} *</span>
                    </label>
                    <input
                      id="preferred_date"
                      type="date"
                      min={todayIso}
                      value={form.preferred_date}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, preferred_date: e.target.value }));
                        setFieldErrors((p) => ({ ...p, preferred_date: '' }));
                      }}
                      className="mt-2 min-h-[46px] w-full rounded-xl border border-[var(--tbc-border)] bg-[var(--tbc-surface-alt)] px-4 text-sm text-[var(--tbc-ink)] focus:border-[var(--tbc-ink)] focus:outline-none"
                    />
                    {fieldErrors.preferred_date && (
                      <p className="mt-1.5 text-xs text-[var(--tbc-error-text)]">{fieldErrors.preferred_date}</p>
                    )}
                  </div>

                  {form.preferred_date && (
                    <div className="rounded-xl border border-[var(--tbc-champagne)] bg-[var(--tbc-surface-alt)] p-4">
                      <p className="flex items-center gap-2 text-xs font-semibold tracking-wider text-[var(--tbc-ink-muted)] uppercase">
                        <Clock className="h-3.5 w-3.5" />
                        <span>{t.booking.availability.title}</span>
                      </p>

                      {availabilityLoading ? (
                        <p className="mt-2 text-xs text-[var(--tbc-ink-muted)]">
                          {t.booking.availability.loading}
                        </p>
                      ) : availability?.is_full_day_blocked ? (
                        <p className="mt-2 text-sm font-medium text-[var(--tbc-error-text)]">
                          {t.booking.availability.dayBlocked}
                        </p>
                      ) : (
                        <>
                          <p className="mt-2 text-xs text-[var(--tbc-ink-muted)]">
                            {availability && availability.available_slots.length > 0
                              ? t.booking.availability.openSlotsHint
                              : t.booking.availability.noPresetSlots}
                          </p>
                          <div className="mt-3 flex flex-wrap gap-2">
                            {openSlotOptions.map((slot) => {
                              const blocked = isTimeBlocked(slot);
                              const selected = form.preferred_time === slot;
                              return (
                                <button
                                  key={slot}
                                  type="button"
                                  disabled={blocked}
                                  onClick={() => {
                                    setForm((p) => ({ ...p, preferred_time: slot }));
                                    setFieldErrors((p) => ({ ...p, preferred_time: '' }));
                                  }}
                                  className={`min-h-[40px] rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                                    blocked
                                      ? 'cursor-not-allowed border border-[var(--tbc-border)] bg-[var(--tbc-bg)] text-[var(--tbc-taupe)] line-through'
                                      : selected
                                        ? 'bg-[var(--tbc-btn-bg)] text-[var(--tbc-btn-text)]'
                                        : 'border border-[var(--tbc-border)] bg-[var(--tbc-surface)] text-[var(--tbc-ink)] hover:border-[var(--tbc-ink)]'
                                  }`}
                                >
                                  {slot}
                                </button>
                              );
                            })}
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="preferred_time"
                      className="block text-sm font-semibold text-[var(--tbc-ink)]"
                    >
                      {t.booking.fields.preferredTime} *
                    </label>
                    <input
                      id="preferred_time"
                      type="time"
                      value={form.preferred_time}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, preferred_time: e.target.value }));
                        setFieldErrors((p) => ({ ...p, preferred_time: '' }));
                      }}
                      className="mt-2 min-h-[46px] w-full rounded-xl border border-[var(--tbc-border)] bg-[var(--tbc-surface-alt)] px-4 text-sm text-[var(--tbc-ink)] focus:border-[var(--tbc-ink)] focus:outline-none"
                    />
                    {fieldErrors.preferred_time && (
                      <p className="mt-1.5 text-xs text-[var(--tbc-error-text)]">{fieldErrors.preferred_time}</p>
                    )}
                  </div>
                </div>
              )}

              {/* Step 2: Event & Preferences */}
              {step === 2 && (
                <div className="space-y-6">
                  <div>
                    <label
                      htmlFor="event_date"
                      className="block text-sm font-semibold text-[var(--tbc-ink)]"
                    >
                      {t.booking.fields.eventDate}
                    </label>
                    <input
                      id="event_date"
                      type="date"
                      min={todayIso}
                      value={form.event_date}
                      onChange={(e) => setForm((p) => ({ ...p, event_date: e.target.value }))}
                      className="mt-2 min-h-[46px] w-full rounded-xl border border-[var(--tbc-border)] bg-[var(--tbc-surface-alt)] px-4 text-sm text-[var(--tbc-ink)] focus:border-[var(--tbc-ink)] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="event_location"
                      className="block text-sm font-semibold text-[var(--tbc-ink)]"
                    >
                      {t.booking.fields.eventLocation} *
                    </label>
                    <input
                      id="event_location"
                      type="text"
                      placeholder={t.booking.fields.eventLocationPlaceholder}
                      value={form.event_location}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, event_location: e.target.value }));
                        setFieldErrors((p) => ({ ...p, event_location: '' }));
                      }}
                      className="mt-2 min-h-[46px] w-full rounded-xl border border-[var(--tbc-border)] bg-[var(--tbc-surface-alt)] px-4 text-sm text-[var(--tbc-ink)] focus:border-[var(--tbc-ink)] focus:outline-none"
                    />
                    {fieldErrors.event_location && (
                      <p className="mt-1.5 text-xs text-[var(--tbc-error-text)]">{fieldErrors.event_location}</p>
                    )}
                  </div>

                  <div>
                    <span className="block text-sm font-semibold text-[var(--tbc-ink)]">
                      {t.booking.fields.preferredCommunication} *
                    </span>
                    <div className="mt-2 grid grid-cols-3 gap-2.5">
                      {(['WHATSAPP', 'PHONE', 'EMAIL'] as CommunicationMethod[]).map((method) => (
                        <button
                          key={method}
                          type="button"
                          onClick={() =>
                            setForm((p) => ({ ...p, preferred_communication: method }))
                          }
                          className={`min-h-[44px] rounded-xl border px-3 text-xs font-semibold transition-colors sm:text-sm ${
                            form.preferred_communication === method
                              ? 'border-[var(--tbc-btn-bg)] bg-[var(--tbc-btn-bg)] text-[var(--tbc-btn-text)]'
                              : 'border-[var(--tbc-border)] bg-[var(--tbc-surface-alt)] text-[var(--tbc-ink)] hover:border-[var(--tbc-ink)]'
                          }`}
                        >
                          {t.booking.communicationMethods[method]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="additional_requirements"
                      className="block text-sm font-semibold text-[var(--tbc-ink)]"
                    >
                      {t.booking.fields.additionalRequirements}
                    </label>
                    <textarea
                      id="additional_requirements"
                      rows={4}
                      placeholder={t.booking.fields.additionalRequirementsPlaceholder}
                      value={form.additional_requirements}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, additional_requirements: e.target.value }))
                      }
                      className="mt-2 w-full rounded-xl border border-[var(--tbc-border)] bg-[var(--tbc-surface-alt)] p-4 text-sm text-[var(--tbc-ink)] focus:border-[var(--tbc-ink)] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {/* Step 3: Contact Details & Consent */}
              {step === 3 && (
                <div className="space-y-6">
                  {selectedService && (
                    <div className="rounded-xl border border-[var(--tbc-champagne)] bg-[var(--tbc-bg)] p-4 text-xs text-[var(--tbc-ink-muted)]">
                      <span className="font-semibold text-[var(--tbc-ink)]">
                        {language === 'hi' ? selectedService.name_hi : selectedService.name_en}
                      </span>{' '}
                      • {form.preferred_date} • {form.preferred_time} • {form.event_location}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="customer_name"
                      className="block text-sm font-semibold text-[var(--tbc-ink)]"
                    >
                      {t.booking.fields.customerName} *
                    </label>
                    <input
                      id="customer_name"
                      type="text"
                      placeholder={t.booking.fields.customerNamePlaceholder}
                      value={form.customer_name}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, customer_name: e.target.value }));
                        setFieldErrors((p) => ({ ...p, customer_name: '' }));
                      }}
                      className="mt-2 min-h-[46px] w-full rounded-xl border border-[var(--tbc-border)] bg-[var(--tbc-surface-alt)] px-4 text-sm text-[var(--tbc-ink)] focus:border-[var(--tbc-ink)] focus:outline-none"
                    />
                    {fieldErrors.customer_name && (
                      <p className="mt-1.5 text-xs text-[var(--tbc-error-text)]">{fieldErrors.customer_name}</p>
                    )}
                  </div>

                  <div className="grid gap-6 sm:grid-cols-2">
                    <div>
                      <label htmlFor="phone" className="block text-sm font-semibold text-[var(--tbc-ink)]">
                        {t.booking.fields.phone} *
                      </label>
                      <input
                        id="phone"
                        type="tel"
                        placeholder={t.booking.fields.phonePlaceholder}
                        value={form.phone}
                        onChange={(e) => {
                          setForm((p) => ({ ...p, phone: e.target.value }));
                          setFieldErrors((p) => ({ ...p, phone: '' }));
                        }}
                        className="mt-2 min-h-[46px] w-full rounded-xl border border-[var(--tbc-border)] bg-[var(--tbc-surface-alt)] px-4 text-sm text-[var(--tbc-ink)] focus:border-[var(--tbc-ink)] focus:outline-none"
                      />
                      {fieldErrors.phone && (
                        <p className="mt-1.5 text-xs text-[var(--tbc-error-text)]">{fieldErrors.phone}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="email" className="block text-sm font-semibold text-[var(--tbc-ink)]">
                        {t.booking.fields.email}
                      </label>
                      <input
                        id="email"
                        type="email"
                        placeholder={t.booking.fields.emailPlaceholder}
                        value={form.email}
                        onChange={(e) => {
                          setForm((p) => ({ ...p, email: e.target.value }));
                          setFieldErrors((p) => ({ ...p, email: '' }));
                        }}
                        className="mt-2 min-h-[46px] w-full rounded-xl border border-[var(--tbc-border)] bg-[var(--tbc-surface-alt)] px-4 text-sm text-[var(--tbc-ink)] focus:border-[var(--tbc-ink)] focus:outline-none"
                      />
                      {fieldErrors.email && (
                        <p className="mt-1.5 text-xs text-[var(--tbc-error-text)]">{fieldErrors.email}</p>
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-[var(--tbc-champagne)] bg-[var(--tbc-surface-alt)] p-4">
                    <label className="flex cursor-pointer items-start gap-3">
                      <input
                        type="checkbox"
                        checked={form.consent_to_contact}
                        onChange={(e) => {
                          setForm((p) => ({ ...p, consent_to_contact: e.target.checked }));
                          setFieldErrors((p) => ({ ...p, consent_to_contact: '' }));
                        }}
                        className="mt-1 h-4 w-4 rounded border-[var(--tbc-taupe)] accent-[#493B36] dark:accent-[#E8D9C8]"
                      />
                      <span className="text-xs leading-relaxed text-[var(--tbc-ink)] sm:text-sm">
                        {t.booking.fields.consentLabel}
                      </span>
                    </label>
                    {fieldErrors.consent_to_contact && (
                      <p className="mt-2 text-xs text-[var(--tbc-error-text)]">
                        {fieldErrors.consent_to_contact}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {submitError && (
                <div
                  role="alert"
                  className="mt-6 rounded-xl border border-[var(--tbc-error-text)]/30 bg-[var(--tbc-error-bg)] px-4 py-3 text-sm text-[var(--tbc-error-text)]"
                >
                  {submitError}
                </div>
              )}

              <p className="mt-6 text-xs leading-relaxed text-[var(--tbc-ink-muted)]">{t.booking.disclaimer}</p>

              <div className="mt-6 flex items-center justify-between gap-4 border-t border-[var(--tbc-champagne)] pt-6">
                {step > 1 ? (
                  <button
                    type="button"
                    onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                    className="min-h-[46px] rounded-full border border-[var(--tbc-border)] px-6 py-2.5 text-sm font-semibold text-[var(--tbc-ink)] hover:border-[var(--tbc-ink)]"
                  >
                    {t.booking.buttons.back}
                  </button>
                ) : (
                  <span />
                )}

                {step < 3 ? (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="min-h-[46px] rounded-full bg-[var(--tbc-btn-bg)] px-8 py-2.5 text-sm font-semibold text-[var(--tbc-btn-text)] transition-colors hover:bg-[var(--tbc-btn-hover)]"
                  >
                    {t.booking.buttons.next}
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={submitting}
                    className="min-h-[46px] rounded-full bg-[var(--tbc-btn-bg)] px-8 py-2.5 text-sm font-semibold text-[var(--tbc-btn-text)] transition-colors hover:bg-[var(--tbc-btn-hover)] disabled:opacity-60"
                  >
                    {submitting ? t.booking.buttons.submitting : t.booking.buttons.submit}
                  </button>
                )}
              </div>
            </form>
          </div>
        )}
      </div>
    </section>
  );
}
