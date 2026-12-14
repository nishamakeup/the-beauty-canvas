import {
  DEFAULT_CONTACT_PLACEHOLDERS,
  mergeServiceCategories,
} from '@beauty-canvas/shared-constants';
import type {
  BookingRequestInput,
  BookingSubmissionResponse,
  BusinessContactSettings,
  FaqItem,
  PortfolioItem,
  PublicAvailabilitySummary,
  ServiceCategoryDefinition,
  ServiceItem,
  TestimonialItem,
} from '@beauty-canvas/shared-types';
import { isSupabaseConfigured, supabase } from './supabase';

// Fallback service metadata used ONLY when Supabase environment variables are not yet configured locally.
// Matches migration 0001 seed exactly, with starting_price = null (never invented).
const UNCONFIGURED_PREVIEW_SERVICES: ServiceItem[] = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    slug: 'bridal-makeup',
    category: 'BRIDAL',
    name_en: 'Bridal Makeup',
    name_hi: 'ब्राइडल मेकअप',
    description_en:
      'Personalised bridal artistry tailored to your attire, lighting and skin needs, including attentive skin preparation.',
    description_hi:
      'आपकी पोशाक, रोशनी और त्वचा के अनुसार व्यक्तिगत ब्राइडल मेकअप, जिसमें त्वचा की संपूर्ण तैयारी शामिल है।',
    starting_price: null,
    price_note_en: null,
    price_note_hi: null,
    duration_minutes: 180,
    image_path: null,
    image_url: null,
    is_active: true,
    display_order: 1,
    created_at: '',
    updated_at: '',
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    slug: 'party-makeup',
    category: 'PARTY',
    name_en: 'Party Makeup',
    name_hi: 'पार्टी मेकअप',
    description_en:
      'Refined, camera-ready makeup designed for receptions, family celebrations and evening gatherings.',
    description_hi:
      'रिसेप्शन, पारिवारिक समारोह और शाम के कार्यक्रमों के लिए सुंदर व आकर्षक पार्टी मेकअप।',
    starting_price: null,
    price_note_en: null,
    price_note_hi: null,
    duration_minutes: 90,
    image_path: null,
    image_url: null,
    is_active: true,
    display_order: 2,
    created_at: '',
    updated_at: '',
  },
  {
    id: '00000000-0000-4000-8000-000000000003',
    slug: 'engagement-makeup',
    category: 'ENGAGEMENT',
    name_en: 'Engagement Makeup',
    name_hi: 'सगाई मेकअप',
    description_en:
      'Balanced, luminous artistry crafted to complement engagement outfits and close-up photography.',
    description_hi:
      'सगाई के परिधान और फोटोग्राफी के अनुरूप संतुलित व चमकदार सगाई मेकअप।',
    starting_price: null,
    price_note_en: null,
    price_note_hi: null,
    duration_minutes: 120,
    image_path: null,
    image_url: null,
    is_active: true,
    display_order: 3,
    created_at: '',
    updated_at: '',
  },
  {
    id: '00000000-0000-4000-8000-000000000004',
    slug: 'haldi-makeup',
    category: 'HALDI',
    name_en: 'Haldi Makeup',
    name_hi: 'हल्दी मेकअप',
    description_en:
      'Fresh, lightweight and breathable makeup created for daytime Haldi and Mehendi ceremonies.',
    description_hi:
      'दिन के हल्दी और मेहंदी समारोहों के लिए ताज़गी भरा, हल्का और टिकाऊ मेकअप।',
    starting_price: null,
    price_note_en: null,
    price_note_hi: null,
    duration_minutes: 90,
    image_path: null,
    image_url: null,
    is_active: true,
    display_order: 4,
    created_at: '',
    updated_at: '',
  },
  {
    id: '00000000-0000-4000-8000-000000000005',
    slug: 'global-trend-makeup',
    category: 'GLOBAL_TREND',
    name_en: 'Global Trend Makeup',
    name_hi: 'ग्लोबल ट्रेंड मेकअप',
    description_en:
      'Modern international beauty techniques adapted harmoniously to Indian skin tones and facial features.',
    description_hi:
      'भारतीय त्वचा और चेहरे की बनावट के अनुरूप आधुनिक अंतरराष्ट्रीय मेकअप तकनीकें।',
    starting_price: null,
    price_note_en: null,
    price_note_hi: null,
    duration_minutes: 120,
    image_path: null,
    image_url: null,
    is_active: true,
    display_order: 5,
    created_at: '',
    updated_at: '',
  },
  {
    id: '00000000-0000-4000-8000-000000000006',
    slug: 'glass-skin-makeup',
    category: 'GLASS_SKIN',
    name_en: 'Glass Skin Makeup',
    name_hi: 'ग्लास स्किन मेकअप',
    description_en:
      'Hydration-focused complexion artistry delivering a smooth, dewy, light-reflecting finish.',
    description_hi:
      'हाइड्रेशन-आधारित मेकअप तकनीक जो त्वचा को चिकना, प्राकृतिक और दमकता हुआ रूप देती है।',
    starting_price: null,
    price_note_en: null,
    price_note_hi: null,
    duration_minutes: 120,
    image_path: null,
    image_url: null,
    is_active: true,
    display_order: 6,
    created_at: '',
    updated_at: '',
  },
  {
    id: '00000000-0000-4000-8000-000000000007',
    slug: 'eyelash-extensions',
    category: 'EYELASH_EXTENSIONS',
    name_en: 'Eyelash Extensions',
    name_hi: 'आईलैश एक्सटेंशन',
    description_en:
      'Carefully placed eyelash extensions customised for natural lift, comfort and balanced eye framing.',
    description_hi:
      'आँखों को प्राकृतिक उभार और संतुलित सुंदरता देने के लिए कस्टमाइज़्ड आईलैश एक्सटेंशन।',
    starting_price: null,
    price_note_en: null,
    price_note_hi: null,
    duration_minutes: 90,
    image_path: null,
    image_url: null,
    is_active: true,
    display_order: 7,
    created_at: '',
    updated_at: '',
  },
  {
    id: '00000000-0000-4000-8000-000000000008',
    slug: 'skin-preparation',
    category: 'SKIN_PREPARATION',
    name_en: 'Skin Preparation',
    name_hi: 'स्किन प्रिपरेशन',
    description_en:
      'Targeted pre-makeup cleansing, hydration and barrier prep so makeup sits smoothly and comfortably.',
    description_hi:
      'मेकअप से पहले त्वचा की सफाई, हाइड्रेशन और सही तैयारी ताकि मेकअप सहज और लंबे समय तक टिका रहे।',
    starting_price: null,
    price_note_en: null,
    price_note_hi: null,
    duration_minutes: 45,
    image_path: null,
    image_url: null,
    is_active: true,
    display_order: 8,
    created_at: '',
    updated_at: '',
  },
  {
    id: '00000000-0000-4000-8000-000000000009',
    slug: 'basic-hair-styling',
    category: 'HAIR_STYLING',
    name_en: 'Basic Hair Styling',
    name_hi: 'बेसिक हेयर स्टाइलिंग',
    description_en:
      'Clean, occasion-ready hair styling including soft waves, sleek buns and neat pinning to complete your look.',
    description_hi:
      'आपके लुक को पूर्ण करने के लिए सॉफ्ट वेव्स, बन और सलीकेदार पिनिंग सहित बेसिक हेयर स्टाइलिंग।',
    starting_price: null,
    price_note_en: null,
    price_note_hi: null,
    duration_minutes: 60,
    image_path: null,
    image_url: null,
    is_active: true,
    display_order: 9,
    created_at: '',
    updated_at: '',
  },
];

const UNCONFIGURED_PREVIEW_FAQS: FaqItem[] = [
  {
    id: 'faq-1',
    question_en: 'How does the booking request process work?',
    question_hi: 'बुकिंग अनुरोध प्रक्रिया कैसे काम करती है?',
    answer_en:
      'Submit your preferred service, date, time and venue details using the booking form. Submitting a request does not immediately confirm the slot—Nisha reviews availability personally and contacts you to confirm.',
    answer_hi:
      'बुकिंग फ़ॉर्म में अपनी वांछित सेवा, तिथि, समय और स्थान का विवरण भेजें। अनुरोध भेजने से तुरंत पुष्टि नहीं होती—निशा व्यक्तिगत रूप से उपलब्धता देखकर आपसे संपर्क करेंगी।',
    display_order: 1,
    is_published: true,
    created_at: '',
    updated_at: '',
  },
  {
    id: 'faq-2',
    question_en: 'When is an appointment considered confirmed?',
    question_hi: 'अपॉइंटमेंट कन्फर्म कब माना जाता है?',
    answer_en:
      'An appointment is confirmed only after Nisha Sharma reviews your request, discusses details with you and sends a confirmation update.',
    answer_hi:
      'अपॉइंटमेंट तभी कन्फर्म माना जाता है जब निशा शर्मा आपके अनुरोध की समीक्षा कर आपसे चर्चा के बाद पुष्टि संदेश भेजती हैं।',
    display_order: 2,
    is_published: true,
    created_at: '',
    updated_at: '',
  },
  {
    id: 'faq-3',
    question_en: 'How can I know exact pricing for my occasion?',
    question_hi: 'मेरे अवसर के लिए सटीक शुल्क की जानकारी कैसे मिलेगी?',
    answer_en:
      'Where starting prices are not listed, please submit an enquiry with your occasion details and venue so Nisha can share a tailored quotation.',
    answer_hi:
      'जहाँ शुरुआती शुल्क प्रदर्शित नहीं है, कृपया अपने कार्यक्रम और स्थान के विवरण के साथ अनुरोध भेजें ताकि निशा आपको उपयुक्त कोटेशन साझा कर सकें।',
    display_order: 3,
    is_published: true,
    created_at: '',
    updated_at: '',
  },
  {
    id: 'faq-4',
    question_en: 'Does Nisha travel to event venues in Patna?',
    question_hi: 'क्या निशा पटना में कार्यक्रम स्थल (वेन्यू) पर सेवा प्रदान करती हैं?',
    answer_en:
      'Yes, venue requirements can be mentioned in your booking request. Travel details and feasibility are confirmed directly during your consultation.',
    answer_hi:
      'जी हाँ, आप अपने बुकिंग अनुरोध में वेन्यू का विवरण लिख सकती हैं। ट्रैवल और समय से जुड़ी जानकारी परामर्श के दौरान तय की जाती है।',
    display_order: 4,
    is_published: true,
    created_at: '',
    updated_at: '',
  },
];

export async function fetchActiveServices(): Promise<ServiceItem[]> {
  if (!supabase) return UNCONFIGURED_PREVIEW_SERVICES;
  const { data, error } = await supabase
    .from('services')
    .select('*')
    .eq('is_active', true)
    .order('display_order', { ascending: true });
  if (error) throw error;
  return (data ?? []) as ServiceItem[];
}

export async function fetchPublishedPortfolio(): Promise<PortfolioItem[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('portfolio_items')
    .select('*')
    .eq('is_published', true)
    .order('display_order', { ascending: true })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as PortfolioItem[];
}

export async function fetchPublicAvailability(
  dateIso: string
): Promise<PublicAvailabilitySummary> {
  if (!supabase) {
    return {
      slot_date: dateIso,
      available_slots: [],
      blocked_slots: [],
      is_full_day_blocked: false,
    };
  }
  const { data, error } = await supabase.rpc('get_public_availability', {
    p_date: dateIso,
  });
  if (error) throw error;
  return data as PublicAvailabilitySummary;
}

export async function fetchPublicFaqs(): Promise<FaqItem[]> {
  if (!supabase) return UNCONFIGURED_PREVIEW_FAQS;
  const { data, error } = await supabase
    .from('faqs')
    .select('*')
    .eq('is_published', true)
    .order('display_order', { ascending: true });
  if (error) throw error;
  return (data ?? []) as FaqItem[];
}

export async function fetchPublishedTestimonials(): Promise<TestimonialItem[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('testimonials')
    .select('*')
    .eq('is_published', true)
    .order('display_order', { ascending: true });
  if (error) throw error;
  return (data ?? []) as TestimonialItem[];
}

export async function fetchPublicContactSettings(): Promise<BusinessContactSettings> {
  const envFallback: BusinessContactSettings = {
    ...DEFAULT_CONTACT_PLACEHOLDERS,
    phone: (import.meta.env.VITE_BUSINESS_PHONE as string) || '',
    email: (import.meta.env.VITE_BUSINESS_EMAIL as string) || '',
    whatsapp_number: (import.meta.env.VITE_BUSINESS_WHATSAPP as string) || '',
    instagram_handle: (import.meta.env.VITE_BUSINESS_INSTAGRAM as string) || '',
  };

  if (!supabase) return envFallback;

  const { data, error } = await supabase
    .from('app_settings')
    .select('value')
    .eq('key', 'contact_info')
    .eq('is_public', true)
    .maybeSingle();

  if (error || !data?.value) return envFallback;
  return {
    ...envFallback,
    ...(data.value as Partial<BusinessContactSettings>),
  };
}

export async function fetchPublicServiceCategories(): Promise<ServiceCategoryDefinition[]> {
  if (!supabase) return mergeServiceCategories();
  const { data, error } = await supabase
    .from('app_settings')
    .select('value')
    .eq('key', 'service_categories')
    .eq('is_public', true)
    .maybeSingle();

  if (error || !Array.isArray(data?.value)) {
    return mergeServiceCategories();
  }
  return mergeServiceCategories(data.value as ServiceCategoryDefinition[]);
}

export async function submitBookingRequest(
  payload: BookingRequestInput
): Promise<BookingSubmissionResponse> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('SUPABASE_NOT_CONFIGURED');
  }

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
  const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    apikey: supabaseAnonKey,
  };
  if (supabaseAnonKey.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${supabaseAnonKey}`;
  }

  const response = await fetch(`${supabaseUrl}/functions/v1/submit-booking`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  const data = (await response.json()) as BookingSubmissionResponse & { error?: string };
  if (!response.ok) {
    const err = new Error(data.error || 'Booking submission failed') as Error & {
      status?: number;
    };
    err.status = response.status;
    throw err;
  }

  return data;
}
