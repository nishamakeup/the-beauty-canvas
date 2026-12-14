import { describe, expect, it } from 'vitest';
import {
  doTimeRangesOverlap,
  isValidStatusTransition,
  normalizePhone,
  validateAvailabilitySlotInput,
  validateBookingRequest,
  validatePortfolioFile,
  validateServiceInput,
} from './index';

describe('validation package', () => {
  const validServiceId = '550e8400-e29b-41d4-a716-446655440000';

  it('validates a complete booking request and normalizes Indian phone numbers', () => {
    const result = validateBookingRequest(
      {
        customer_name: 'Ananya Verma',
        phone: '9876543210',
        email: 'ananya@example.com',
        service_id: validServiceId,
        preferred_date: '2026-12-20',
        preferred_time: '10:30',
        event_location: 'Boring Road, Patna',
        preferred_communication: 'WHATSAPP',
        consent_to_contact: true,
        language: 'en',
      },
      { todayIso: '2026-12-14' }
    );

    expect(result.valid).toBe(true);
    expect(result.data?.phone).toBe('+919876543210');
    expect(normalizePhone('+91 98765 43210')).toBe('+919876543210');
  });

  it('rejects honeypot spam, past dates, missing consent, and email channel without email', () => {
    const result = validateBookingRequest(
      {
        customer_name: 'A',
        phone: '123',
        service_id: 'invalid-uuid',
        preferred_date: '2026-12-01',
        preferred_time: '25:99',
        event_location: '',
        preferred_communication: 'EMAIL',
        consent_to_contact: false,
        website_url: 'http://spam.example.com',
      },
      { todayIso: '2026-12-14' }
    );

    expect(result.valid).toBe(false);
    const codes = result.issues.map((i) => i.code);
    expect(codes).toContain('SPAM_DETECTED');
    expect(codes).toContain('CUSTOMER_NAME_REQUIRED');
    expect(codes).toContain('PHONE_INVALID');
    expect(codes).toContain('SERVICE_REQUIRED');
    expect(codes).toContain('PREFERRED_DATE_PAST');
    expect(codes).toContain('PREFERRED_TIME_REQUIRED');
    expect(codes).toContain('EVENT_LOCATION_REQUIRED');
    expect(codes).toContain('EMAIL_REQUIRED_FOR_CHANNEL');
    expect(codes).toContain('CONSENT_REQUIRED');
  });

  it('enforces valid enquiry status transitions', () => {
    expect(isValidStatusTransition('NEW', 'CONTACTED')).toBe(true);
    expect(isValidStatusTransition('CONFIRMED', 'COMPLETED')).toBe(true);
    expect(isValidStatusTransition('COMPLETED', 'NEW')).toBe(false);
    expect(isValidStatusTransition('NEW', 'COMPLETED')).toBe(false);
  });

  it('detects overlapping time windows accurately', () => {
    expect(doTimeRangesOverlap('10:00', '12:00', '11:00', '13:00')).toBe(true);
    expect(doTimeRangesOverlap('10:00', '12:00', '12:00', '14:00')).toBe(false);
  });

  it('validates availability slot time bounds', () => {
    const invalid = validateAvailabilitySlotInput({
      slot_date: '2026-12-25',
      start_time: '14:00',
      end_time: '13:00',
      slot_type: 'AVAILABLE',
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.issues[0].code).toBe('END_BEFORE_START');
  });

  it('allows null starting price and owner-defined custom categories', () => {
    const nullableOk = validateServiceInput({
      name_en: 'Airbrush Makeup',
      name_hi: 'एयरब्रश मेकअप',
      description_en: 'Lightweight airbrush bridal base artistry.',
      description_hi: 'हल्का एयरब्रश ब्राइडल बेस मेकअप।',
      category: 'AIRBRUSH_MAKEUP',
      starting_price: null,
      duration_minutes: 180,
    });
    expect(nullableOk.valid).toBe(true);

    const invalidCategory = validateServiceInput({
      name_en: 'Bridal Makeup',
      name_hi: 'ब्राइडल मेकअप',
      description_en: 'Bespoke bridal artistry with skin prep.',
      description_hi: 'स्किन प्रेप के साथ ब्राइडल मेकअप।',
      category: '!',
      starting_price: null,
      duration_minutes: 120,
    });
    expect(invalidCategory.valid).toBe(false);

    const negativePrice = validateServiceInput({
      name_en: 'Bridal Makeup',
      name_hi: 'ब्राइडल मेकअप',
      description_en: 'Bespoke bridal artistry with skin prep.',
      description_hi: 'स्किन प्रेप के साथ ब्राइडल मेकअप।',
      category: 'BRIDAL',
      starting_price: -500,
      duration_minutes: 180,
    });
    expect(negativePrice.valid).toBe(false);
  });

  it('validates portfolio file mime types and size limits', () => {
    expect(validatePortfolioFile({ mimeType: 'image/jpeg', sizeBytes: 102400 }).valid).toBe(true);
    expect(validatePortfolioFile({ mimeType: 'application/pdf', sizeBytes: 102400 }).valid).toBe(false);
    expect(validatePortfolioFile({ mimeType: 'image/png', sizeBytes: 6 * 1024 * 1024 }).valid).toBe(false);
  });
});
