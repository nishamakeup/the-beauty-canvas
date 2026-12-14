import { ALLOWED_ENQUIRY_TRANSITIONS } from '@beauty-canvas/shared-constants';
import type {
  AvailabilityType,
  BookingRequestInput,
  CommunicationMethod,
  EnquiryStatus,
  ServiceCategory,
} from '@beauty-canvas/shared-types';

export interface ValidationIssue {
  field: string;
  code: string;
  message: string;
}

export interface ValidationResult<T> {
  valid: boolean;
  data?: T;
  issues: ValidationIssue[];
}

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const MAX_PORTFOLIO_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export function sanitizeText(value: string | undefined | null, maxLength = 500): string {
  if (!value) return '';
  return value.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, maxLength);
}

export function normalizePhone(raw: string): string {
  const trimmed = raw.trim();
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';
  if (hasPlus) return `+${digits}`;
  if (digits.length === 10) return `+91${digits}`;
  return `+${digits}`;
}

export function isValidPhone(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_REGEX.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

export function isDateOnOrAfterToday(value: string, todayIso?: string): boolean {
  if (!isValidIsoDate(value)) return false;
  const today = todayIso ?? new Date().toISOString().slice(0, 10);
  return value >= today;
}

export function isValidTime24(value: string): boolean {
  return TIME_24H_REGEX.test(value.trim());
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function minutesToTime(minutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, minutes));
  const h = Math.floor(clamped / 60)
    .toString()
    .padStart(2, '0');
  const m = (clamped % 60).toString().padStart(2, '0');
  return `${h}:${m}`;
}

export function doTimeRangesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  return (
    timeToMinutes(startA) < timeToMinutes(endB) &&
    timeToMinutes(startB) < timeToMinutes(endA)
  );
}

export function isValidStatusTransition(
  currentStatus: EnquiryStatus,
  nextStatus: EnquiryStatus
): boolean {
  if (currentStatus === nextStatus) return true;
  return ALLOWED_ENQUIRY_TRANSITIONS[currentStatus]?.includes(nextStatus) ?? false;
}

export function validateBookingRequest(
  input: Partial<BookingRequestInput>,
  options: { todayIso?: string } = {}
): ValidationResult<BookingRequestInput> {
  const issues: ValidationIssue[] = [];

  if (input.website_url && input.website_url.trim().length > 0) {
    issues.push({
      field: 'website_url',
      code: 'SPAM_DETECTED',
      message: 'Spam check failed.',
    });
  }

  const customerName = sanitizeText(input.customer_name, 120);
  if (customerName.length < 2) {
    issues.push({
      field: 'customer_name',
      code: 'CUSTOMER_NAME_REQUIRED',
      message: 'Customer name must be at least 2 characters.',
    });
  }

  const rawPhone = sanitizeText(input.phone, 24);
  if (!isValidPhone(rawPhone)) {
    issues.push({
      field: 'phone',
      code: 'PHONE_INVALID',
      message: 'Phone number must contain 10 to 15 digits.',
    });
  }

  const email = sanitizeText(input.email, 160);
  if (email.length > 0 && !EMAIL_REGEX.test(email)) {
    issues.push({
      field: 'email',
      code: 'EMAIL_INVALID',
      message: 'Email address format is invalid.',
    });
  }

  const serviceId = sanitizeText(input.service_id, 64);
  if (!serviceId || !UUID_REGEX.test(serviceId)) {
    issues.push({
      field: 'service_id',
      code: 'SERVICE_REQUIRED',
      message: 'A valid service must be selected.',
    });
  }

  const preferredDate = sanitizeText(input.preferred_date, 10);
  if (!isValidIsoDate(preferredDate)) {
    issues.push({
      field: 'preferred_date',
      code: 'PREFERRED_DATE_REQUIRED',
      message: 'Preferred date must be a valid YYYY-MM-DD date.',
    });
  } else if (!isDateOnOrAfterToday(preferredDate, options.todayIso)) {
    issues.push({
      field: 'preferred_date',
      code: 'PREFERRED_DATE_PAST',
      message: 'Preferred date cannot be in the past.',
    });
  }

  const preferredTime = sanitizeText(input.preferred_time, 10);
  if (!isValidTime24(preferredTime)) {
    issues.push({
      field: 'preferred_time',
      code: 'PREFERRED_TIME_REQUIRED',
      message: 'Preferred time must be in HH:MM 24-hour format.',
    });
  }

  const eventDate = sanitizeText(input.event_date, 10);
  if (eventDate.length > 0 && !isValidIsoDate(eventDate)) {
    issues.push({
      field: 'event_date',
      code: 'EVENT_DATE_INVALID',
      message: 'Event date must be a valid YYYY-MM-DD date.',
    });
  }

  const eventLocation = sanitizeText(input.event_location, 200);
  if (eventLocation.length < 2) {
    issues.push({
      field: 'event_location',
      code: 'EVENT_LOCATION_REQUIRED',
      message: 'Event location or venue is required.',
    });
  }

  const allowedMethods: CommunicationMethod[] = ['WHATSAPP', 'PHONE', 'EMAIL'];
  const preferredCommunication = input.preferred_communication ?? 'WHATSAPP';
  if (!allowedMethods.includes(preferredCommunication)) {
    issues.push({
      field: 'preferred_communication',
      code: 'COMMUNICATION_INVALID',
      message: 'Preferred communication method is invalid.',
    });
  }

  if (preferredCommunication === 'EMAIL' && email.length === 0) {
    issues.push({
      field: 'email',
      code: 'EMAIL_REQUIRED_FOR_CHANNEL',
      message: 'Email address is required when Email is selected as preferred communication.',
    });
  }

  if (input.consent_to_contact !== true) {
    issues.push({
      field: 'consent_to_contact',
      code: 'CONSENT_REQUIRED',
      message: 'Consent to be contacted is required.',
    });
  }

  if (issues.length > 0) {
    return { valid: false, issues };
  }

  return {
    valid: true,
    issues: [],
    data: {
      customer_name: customerName,
      phone: normalizePhone(rawPhone),
      email: email || undefined,
      service_id: serviceId,
      preferred_date: preferredDate,
      preferred_time: preferredTime,
      event_date: eventDate || undefined,
      event_location: eventLocation,
      additional_requirements: sanitizeText(input.additional_requirements, 1000) || undefined,
      preferred_communication: preferredCommunication,
      consent_to_contact: true,
      language: input.language === 'hi' ? 'hi' : 'en',
      turnstile_token: sanitizeText(input.turnstile_token, 2048) || undefined,
    },
  };
}

export function validateAvailabilitySlotInput(input: {
  slot_date: string;
  start_time: string;
  end_time: string;
  slot_type: AvailabilityType;
  reason?: string | null;
}): ValidationResult<{
  slot_date: string;
  start_time: string;
  end_time: string;
  slot_type: AvailabilityType;
  reason: string | null;
}> {
  const issues: ValidationIssue[] = [];
  if (!isValidIsoDate(input.slot_date)) {
    issues.push({ field: 'slot_date', code: 'INVALID_DATE', message: 'Invalid slot date.' });
  }
  if (!isValidTime24(input.start_time)) {
    issues.push({ field: 'start_time', code: 'INVALID_START', message: 'Invalid start time.' });
  }
  if (!isValidTime24(input.end_time)) {
    issues.push({ field: 'end_time', code: 'INVALID_END', message: 'Invalid end time.' });
  }
  if (
    isValidTime24(input.start_time) &&
    isValidTime24(input.end_time) &&
    timeToMinutes(input.end_time) <= timeToMinutes(input.start_time)
  ) {
    issues.push({
      field: 'end_time',
      code: 'END_BEFORE_START',
      message: 'End time must be after start time.',
    });
  }
  if (input.slot_type !== 'AVAILABLE' && input.slot_type !== 'BLOCKED') {
    issues.push({ field: 'slot_type', code: 'INVALID_TYPE', message: 'Invalid slot type.' });
  }

  if (issues.length > 0) {
    return { valid: false, issues };
  }
  return {
    valid: true,
    issues: [],
    data: {
      slot_date: input.slot_date,
      start_time: input.start_time,
      end_time: input.end_time,
      slot_type: input.slot_type,
      reason: sanitizeText(input.reason, 200) || null,
    },
  };
}

export function validateServiceInput(input: {
  name_en: string;
  name_hi: string;
  description_en: string;
  description_hi: string;
  category: ServiceCategory;
  starting_price: number | null;
  duration_minutes: number | null;
}): ValidationResult<typeof input> {
  const issues: ValidationIssue[] = [];
  const cleanCategory = sanitizeText(input.category, 40).toUpperCase();
  if (!/^[A-Z0-9_]{2,40}$/.test(cleanCategory)) {
    issues.push({ field: 'category', code: 'CATEGORY_REQUIRED', message: 'Please select a valid category.' });
  }
  if (sanitizeText(input.name_en, 120).length < 2) {
    issues.push({ field: 'name_en', code: 'NAME_EN_REQUIRED', message: 'English service name is required.' });
  }
  if (sanitizeText(input.name_hi, 120).length < 2) {
    issues.push({ field: 'name_hi', code: 'NAME_HI_REQUIRED', message: 'Hindi service name is required.' });
  }
  if (sanitizeText(input.description_en, 1000).length < 10) {
    issues.push({
      field: 'description_en',
      code: 'DESC_EN_REQUIRED',
      message: 'English description must be at least 10 characters.',
    });
  }
  if (
    input.starting_price !== null &&
    (!Number.isFinite(input.starting_price) || input.starting_price < 0)
  ) {
    issues.push({
      field: 'starting_price',
      code: 'INVALID_PRICE',
      message: 'Starting price must be empty or a non-negative number.',
    });
  }
  if (
    input.duration_minutes !== null &&
    (!Number.isInteger(input.duration_minutes) || input.duration_minutes < 15)
  ) {
    issues.push({
      field: 'duration_minutes',
      code: 'INVALID_DURATION',
      message: 'Duration must be at least 15 minutes.',
    });
  }

  return issues.length > 0
    ? { valid: false, issues }
    : { valid: true, issues: [], data: input };
}

export function validatePortfolioFile(file: {
  mimeType: string;
  sizeBytes: number;
}): ValidationResult<{ mimeType: string; sizeBytes: number }> {
  const issues: ValidationIssue[] = [];
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.mimeType as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
    issues.push({
      field: 'file',
      code: 'UNSUPPORTED_FILE_TYPE',
      message: 'Only JPEG, PNG and WebP images are permitted.',
    });
  }
  if (file.sizeBytes <= 0 || file.sizeBytes > MAX_PORTFOLIO_IMAGE_BYTES) {
    issues.push({
      field: 'file',
      code: 'FILE_TOO_LARGE',
      message: 'Image size must be between 1 byte and 5 MB.',
    });
  }
  return issues.length > 0 ? { valid: false, issues } : { valid: true, issues: [], data: file };
}
