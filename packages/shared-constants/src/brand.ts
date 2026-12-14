export const BRAND_PALETTE = {
  warmIvory: '#F7F3EE',
  champagneBeige: '#E8D9C8',
  dustyRose: '#C99C98',
  softTaupe: '#A9978A',
  deepBrown: '#493B36',
  white: '#FFFFFF',
  // Derived accessible shades for states & contrast
  deepBrownMuted: '#6E5B54',
  ivorySurface: '#FCF9F6',
  borderSubtle: '#DFD2C4',
  success: '#4B6B50',
  successBg: '#EEF4EF',
  warning: '#9A6B2F',
  warningBg: '#FBF4EA',
  error: '#9E4747',
  errorBg: '#FAEEEE',
  info: '#5C6F82',
  infoBg: '#EFF3F7',
} as const;

export const BRAND_IDENTITY = {
  name: 'THE BEAUTY CANVAS',
  subline: 'by Nisha Sharma',
  androidSubtitle: 'Nisha Sharma — Business Dashboard',
  city: 'Patna, Bihar, India',
  trainingAcademy: 'Lakmé Academy, Fraser Road, Patna',
} as const;

export const DEFAULT_CONTACT_PLACEHOLDERS = {
  business_name: 'THE BEAUTY CANVAS',
  artist_name: 'Nisha Sharma',
  phone: '',
  whatsapp_number: '',
  email: 'ns1447688@gmail.com',
  instagram_handle: '@_glambynisha',
  instagram_url: 'https://www.instagram.com/_glambynisha?bqrl=MXA4YWNmOGtmaHlsNg==',
  location_en: 'Patna, Bihar, India',
  location_hi: 'पटना, बिहार, भारत',
  studio_note_en: 'Appointments across Patna & travel bookings on request',
  studio_note_hi: 'पटना में अपॉइंटमेंट और अनुरोध पर वेन्यू विजिट उपलब्ध',
} as const;

export const DEFAULT_TIME_SLOTS = [
  '07:00',
  '09:00',
  '11:00',
  '13:00',
  '15:00',
  '17:00',
  '19:00',
] as const;
