import type {
  AppointmentStatus,
  EnquiryStatus,
  ServiceCategory,
} from '@beauty-canvas/shared-types';

export const ENQUIRY_STATUSES: readonly EnquiryStatus[] = [
  'NEW',
  'CONTACTED',
  'QUOTATION_SENT',
  'AWAITING_CONFIRMATION',
  'CONFIRMED',
  'COMPLETED',
  'CANCELLED',
] as const;

export const ALLOWED_ENQUIRY_TRANSITIONS: Record<
  EnquiryStatus,
  readonly EnquiryStatus[]
> = {
  NEW: ['CONTACTED', 'QUOTATION_SENT', 'AWAITING_CONFIRMATION', 'CONFIRMED', 'CANCELLED'],
  CONTACTED: ['QUOTATION_SENT', 'AWAITING_CONFIRMATION', 'CONFIRMED', 'CANCELLED'],
  QUOTATION_SENT: ['AWAITING_CONFIRMATION', 'CONFIRMED', 'CONTACTED', 'CANCELLED'],
  AWAITING_CONFIRMATION: ['CONFIRMED', 'QUOTATION_SENT', 'CANCELLED'],
  CONFIRMED: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: ['NEW', 'CONTACTED'],
};

export const ENQUIRY_STATUS_META: Record<
  EnquiryStatus,
  {
    labelEn: string;
    labelHi: string;
    bgColor: string;
    textColor: string;
  }
> = {
  NEW: {
    labelEn: 'New',
    labelHi: 'नया अनुरोध',
    bgColor: '#FBF4EA',
    textColor: '#9A6B2F',
  },
  CONTACTED: {
    labelEn: 'Contacted',
    labelHi: 'संपर्क किया गया',
    bgColor: '#EFF3F7',
    textColor: '#4A6278',
  },
  QUOTATION_SENT: {
    labelEn: 'Quotation Sent',
    labelHi: 'कोटेशन भेजा गया',
    bgColor: '#F4EEF6',
    textColor: '#6F4E7C',
  },
  AWAITING_CONFIRMATION: {
    labelEn: 'Awaiting Confirmation',
    labelHi: 'पुष्टि की प्रतीक्षा',
    bgColor: '#F7EFE8',
    textColor: '#8B5E3C',
  },
  CONFIRMED: {
    labelEn: 'Confirmed',
    labelHi: 'पुष्ट (कन्फर्म)',
    bgColor: '#EEF4EF',
    textColor: '#3F6245',
  },
  COMPLETED: {
    labelEn: 'Completed',
    labelHi: 'पूर्ण',
    bgColor: '#E8D9C8',
    textColor: '#493B36',
  },
  CANCELLED: {
    labelEn: 'Cancelled',
    labelHi: 'रद्द',
    bgColor: '#FAEEEE',
    textColor: '#9E4747',
  },
};

export const APPOINTMENT_STATUS_META: Record<
  AppointmentStatus,
  {
    labelEn: string;
    labelHi: string;
    bgColor: string;
    textColor: string;
  }
> = {
  CONFIRMED: {
    labelEn: 'Confirmed',
    labelHi: 'कन्फर्म',
    bgColor: '#EEF4EF',
    textColor: '#3F6245',
  },
  RESCHEDULED: {
    labelEn: 'Rescheduled',
    labelHi: 'पुनर्निर्धारित',
    bgColor: '#EFF3F7',
    textColor: '#4A6278',
  },
  COMPLETED: {
    labelEn: 'Completed',
    labelHi: 'पूर्ण',
    bgColor: '#E8D9C8',
    textColor: '#493B36',
  },
  CANCELLED: {
    labelEn: 'Cancelled',
    labelHi: 'रद्द',
    bgColor: '#FAEEEE',
    textColor: '#9E4747',
  },
};

export const SERVICE_CATEGORY_LABELS: Record<
  ServiceCategory,
  { en: string; hi: string }
> = {
  BRIDAL: { en: 'Bridal Makeup', hi: 'ब्राइडल मेकअप' },
  PARTY: { en: 'Party Makeup', hi: 'पार्टी मेकअप' },
  ENGAGEMENT: { en: 'Engagement Makeup', hi: 'सगाई मेकअप' },
  HALDI: { en: 'Haldi Makeup', hi: 'हल्दी मेकअप' },
  GLOBAL_TREND: { en: 'Global Trend Makeup', hi: 'ग्लोबल ट्रेंड मेकअप' },
  GLASS_SKIN: { en: 'Glass Skin Makeup', hi: 'ग्लास स्किन मेकअप' },
  EYELASH_EXTENSIONS: { en: 'Eyelash Extensions', hi: 'आईलैश एक्सटेंशन' },
  SKIN_PREPARATION: { en: 'Skin Preparation', hi: 'स्किन प्रिपरेशन' },
  HAIR_STYLING: { en: 'Basic Hair Styling', hi: 'बेसिक हेयर स्टाइलिंग' },
};
