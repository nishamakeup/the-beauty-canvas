export type LanguageCode = 'en' | 'hi';

export type EnquiryStatus =
  | 'NEW'
  | 'CONTACTED'
  | 'QUOTATION_SENT'
  | 'AWAITING_CONFIRMATION'
  | 'CONFIRMED'
  | 'COMPLETED'
  | 'CANCELLED';

export type AppointmentStatus =
  | 'CONFIRMED'
  | 'RESCHEDULED'
  | 'COMPLETED'
  | 'CANCELLED';

export type CommunicationMethod = 'WHATSAPP' | 'PHONE' | 'EMAIL';

export type AvailabilityType = 'AVAILABLE' | 'BLOCKED';

export type NotificationChannel = 'PUSH' | 'EMAIL' | 'WHATSAPP';

export type NotificationDeliveryStatus =
  | 'PENDING'
  | 'SENT'
  | 'FAILED'
  | 'AWAITING_CONFIGURATION'
  | 'SKIPPED_NO_CONSENT';

export type SyncDirection = 'SUPABASE_TO_SHEETS' | 'SHEETS_TO_SUPABASE';

export type SyncStatus =
  | 'SUCCESS'
  | 'FAILED'
  | 'CONFLICT'
  | 'AWAITING_CONFIGURATION';

export type DefaultServiceCategory =
  | 'BRIDAL'
  | 'PARTY'
  | 'ENGAGEMENT'
  | 'HALDI'
  | 'GLOBAL_TREND'
  | 'GLASS_SKIN'
  | 'EYELASH_EXTENSIONS'
  | 'SKIN_PREPARATION'
  | 'HAIR_STYLING';

export type ServiceCategory = DefaultServiceCategory | (string & {});

export interface ServiceCategoryDefinition {
  code: string;
  label_en: string;
  label_hi: string;
}

export interface AdminUser {
  id: string;
  auth_user_id: string;
  email: string;
  full_name: string;
  role: 'OWNER' | 'ADMIN';
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ServiceItem {
  id: string;
  slug: string;
  category: ServiceCategory;
  name_en: string;
  name_hi: string;
  description_en: string;
  description_hi: string;
  /**
   * Starting price in INR. Must remain null until Nisha enters an actual price.
   */
  starting_price: number | null;
  price_note_en: string | null;
  price_note_hi: string | null;
  duration_minutes: number | null;
  image_path: string | null;
  image_url: string | null;
  is_active: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface Enquiry {
  id: string;
  /** Human-readable unique reference ID shared with Google Sheets (e.g., TBC-20261214-A1B2) */
  enquiry_code: string;
  customer_name: string;
  phone: string;
  email: string | null;
  service_id: string | null;
  service_name_snapshot: string;
  preferred_date: string;
  preferred_time: string;
  event_date: string | null;
  event_location: string;
  additional_requirements: string | null;
  preferred_communication: CommunicationMethod;
  consent_to_contact: boolean;
  status: EnquiryStatus;
  internal_notes: string | null;
  source: 'WEBSITE' | 'ADMIN';
  version: number;
  sheets_last_synced_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface EnquiryStatusHistory {
  id: string;
  enquiry_id: string;
  previous_status: EnquiryStatus | null;
  new_status: EnquiryStatus;
  changed_by_user_id: string | null;
  changed_by_source: 'ANDROID_APP' | 'GOOGLE_SHEETS' | 'SYSTEM' | 'WEBSITE';
  note: string | null;
  created_at: string;
}

export interface Appointment {
  id: string;
  enquiry_id: string;
  enquiry_code: string;
  customer_name: string;
  phone: string;
  email: string | null;
  service_id: string | null;
  service_name: string;
  appointment_date: string;
  start_time: string;
  end_time: string;
  event_location: string;
  status: AppointmentStatus;
  notes: string | null;
  conflict_overridden: boolean;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface AvailabilitySlot {
  id: string;
  slot_date: string;
  start_time: string;
  end_time: string;
  slot_type: AvailabilityType;
  reason: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface PortfolioItem {
  id: string;
  category: ServiceCategory;
  title_en: string;
  title_hi: string;
  caption_en: string;
  caption_hi: string;
  storage_path: string;
  thumbnail_path: string | null;
  public_url: string | null;
  thumbnail_url: string | null;
  aspect_ratio: string | null;
  display_order: number;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export interface NotificationLog {
  id: string;
  enquiry_id: string | null;
  appointment_id: string | null;
  channel: NotificationChannel;
  recipient_type: 'OWNER' | 'CUSTOMER';
  recipient_target: string;
  event_type: string;
  status: NotificationDeliveryStatus;
  provider_message_id: string | null;
  error_message: string | null;
  payload_summary: Record<string, unknown> | null;
  created_at: string;
}

export interface PushSubscription {
  id: string;
  admin_user_id: string;
  device_token: string;
  platform: 'android' | 'ios';
  device_name: string | null;
  app_version: string | null;
  is_active: boolean;
  last_seen_at: string;
  created_at: string;
  updated_at: string;
}

export interface BusinessContactSettings {
  business_name: string;
  artist_name: string;
  phone: string;
  whatsapp_number: string;
  email: string;
  instagram_handle: string;
  instagram_url: string;
  location_en: string;
  location_hi: string;
  studio_note_en: string;
  studio_note_hi: string;
}

export interface NotificationPreferences {
  push_new_enquiry: boolean;
  push_booking_updates: boolean;
  push_upcoming_reminders: boolean;
  email_owner_alerts: boolean;
  email_customer_updates: boolean;
  whatsapp_owner_alerts: boolean;
  whatsapp_customer_updates: boolean;
}

export interface AppSettingRow<T = Record<string, unknown>> {
  key: string;
  value: T;
  is_public: boolean;
  updated_by: string | null;
  updated_at: string;
}

export interface SyncLog {
  id: string;
  enquiry_id: string | null;
  enquiry_code: string | null;
  direction: SyncDirection;
  status: SyncStatus;
  details: string | null;
  conflict_payload: Record<string, unknown> | null;
  attempts: number;
  created_at: string;
}

export interface FaqItem {
  id: string;
  question_en: string;
  question_hi: string;
  answer_en: string;
  answer_hi: string;
  display_order: number;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export interface TestimonialItem {
  id: string;
  client_name: string;
  occasion_en: string;
  occasion_hi: string;
  quote_en: string;
  quote_hi: string;
  is_published: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface BookingRequestInput {
  customer_name: string;
  phone: string;
  email?: string;
  service_id: string;
  preferred_date: string;
  preferred_time: string;
  event_date?: string;
  event_location: string;
  additional_requirements?: string;
  preferred_communication: CommunicationMethod;
  consent_to_contact: boolean;
  language: LanguageCode;
  /** Honeypot anti-spam field — must remain empty */
  website_url?: string;
  turnstile_token?: string;
}

export interface BookingSubmissionResponse {
  success: boolean;
  enquiry_id: string;
  enquiry_code: string;
  status: EnquiryStatus;
  submitted_at: string;
  message: string;
}

export interface PublicAvailabilitySummary {
  slot_date: string;
  available_slots: Array<{
    id: string;
    start_time: string;
    end_time: string;
  }>;
  blocked_slots: Array<{
    id: string;
    start_time: string;
    end_time: string;
  }>;
  is_full_day_blocked: boolean;
}
