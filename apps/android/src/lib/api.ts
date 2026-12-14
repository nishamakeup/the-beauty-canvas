import {
  mergeServiceCategories,
  toServiceCategoryCode,
} from '@beauty-canvas/shared-constants';
import type {
  Appointment,
  AvailabilitySlot,
  BusinessContactSettings,
  Enquiry,
  EnquiryStatus,
  EnquiryStatusHistory,
  FaqItem,
  NotificationPreferences,
  PortfolioItem,
  ServiceCategoryDefinition,
  ServiceItem,
  SyncLog,
} from '@beauty-canvas/shared-types';
import * as FileSystem from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import { supabase } from './supabase';

async function invokeAdminFunction<T>(functionName: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(functionName, { body });
  if (error) {
    throw new Error(error.message || `Edge Function ${functionName} failed`);
  }
  return data as T;
}

export async function fetchAllEnquiries(): Promise<Enquiry[]> {
  const { data, error } = await supabase
    .from('enquiries')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Enquiry[];
}

export async function fetchEnquiryHistory(enquiryId: string): Promise<EnquiryStatusHistory[]> {
  const { data, error } = await supabase
    .from('enquiry_status_history')
    .select('*')
    .eq('enquiry_id', enquiryId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as EnquiryStatusHistory[];
}

export async function updateEnquiryStatusOrNotes(params: {
  enquiry_id: string;
  new_status?: EnquiryStatus;
  internal_notes?: string;
}): Promise<{ enquiry: Enquiry }> {
  return invokeAdminFunction('update-enquiry-status', params);
}

export async function confirmEnquiryAppointment(params: {
  enquiry_id: string;
  appointment_date: string;
  start_time: string;
  end_time: string;
  notes?: string;
  override_conflict?: boolean;
}): Promise<{
  result: 'CONFIRMED' | 'ALREADY_CONFIRMED' | 'CONFLICT';
  conflict_type?: string;
  conflict_detail?: Record<string, unknown>;
  appointment?: Appointment;
  enquiry?: Enquiry;
}> {
  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
  const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

  const res = await fetch(`${supabaseUrl}/functions/v1/confirm-enquiry`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: anonKey,
      Authorization: `Bearer ${accessToken ?? ''}`,
    },
    body: JSON.stringify(params),
  });

  const payload = await res.json();
  if (!res.ok && res.status !== 409) {
    throw new Error(payload?.error || 'Could not confirm appointment');
  }
  return payload;
}

export async function rescheduleAppointment(params: {
  enquiry_id: string;
  appointment_id: string;
  appointment_date: string;
  start_time: string;
  end_time: string;
}): Promise<{ enquiry: Enquiry; appointment: Appointment }> {
  return invokeAdminFunction('update-enquiry-status', {
    enquiry_id: params.enquiry_id,
    reschedule: {
      appointment_id: params.appointment_id,
      appointment_date: params.appointment_date,
      start_time: params.start_time,
      end_time: params.end_time,
    },
  });
}

export async function fetchAllAppointments(): Promise<Appointment[]> {
  const { data, error } = await supabase
    .from('appointments')
    .select('*')
    .order('appointment_date', { ascending: true })
    .order('start_time', { ascending: true });
  if (error) throw error;
  return (data ?? []) as Appointment[];
}

export async function updateAppointmentStatus(
  appointmentId: string,
  enquiryId: string,
  status: 'COMPLETED' | 'CANCELLED'
): Promise<void> {
  await invokeAdminFunction('update-enquiry-status', {
    enquiry_id: enquiryId,
    new_status: status,
  });
  await supabase.from('appointments').update({ status }).eq('id', appointmentId);
}

export async function fetchAvailabilitySlots(): Promise<AvailabilitySlot[]> {
  const { data, error } = await supabase
    .from('availability')
    .select('*')
    .order('slot_date', { ascending: true })
    .order('start_time', { ascending: true });
  if (error) throw error;
  return (data ?? []) as AvailabilitySlot[];
}

export async function createAvailabilitySlot(
  slot: Omit<AvailabilitySlot, 'id' | 'created_at' | 'updated_at' | 'created_by'>
): Promise<AvailabilitySlot> {
  const { data, error } = await supabase
    .from('availability')
    .insert(slot)
    .select('*')
    .single();
  if (error) throw error;
  return data as AvailabilitySlot;
}

export async function updateAvailabilitySlot(
  id: string,
  slot: Partial<Omit<AvailabilitySlot, 'id' | 'created_at' | 'updated_at' | 'created_by'>>
): Promise<AvailabilitySlot> {
  const { data, error } = await supabase
    .from('availability')
    .update(slot)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw error;
  return data as AvailabilitySlot;
}

export async function deleteAvailabilitySlot(id: string): Promise<void> {
  const { error } = await supabase.from('availability').delete().eq('id', id);
  if (error) throw error;
}

export async function fetchAllServices(): Promise<ServiceItem[]> {
  const { data, error } = await supabase
    .from('services')
    .select('*')
    .order('display_order', { ascending: true });
  if (error) throw error;
  return (data ?? []) as ServiceItem[];
}

export async function saveServiceItem(
  service: Partial<ServiceItem> & { id?: string }
): Promise<ServiceItem> {
  let saved: ServiceItem;
  if (service.id) {
    const { data, error } = await supabase
      .from('services')
      .update(service)
      .eq('id', service.id)
      .select('*')
      .single();
    if (error) throw error;
    saved = data as ServiceItem;
  } else {
    const { data, error } = await supabase
      .from('services')
      .insert(service)
      .select('*')
      .single();
    if (error) throw error;
    saved = data as ServiceItem;
  }
  supabase.functions.invoke('sheets-sync', { body: { mode: 'services' } }).catch(() => undefined);
  return saved;
}

export async function uploadServiceImage(localUri: string, serviceSlug: string): Promise<{
  image_path: string;
  image_url: string;
}> {
  const manipulated = await ImageManipulator.manipulateAsync(
    localUri,
    [{ resize: { width: 1200 } }],
    { compress: 0.82, format: ImageManipulator.SaveFormat.JPEG }
  );
  const base64 = await FileSystem.readAsStringAsync(manipulated.uri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  const bytes = base64ToUint8Array(base64);
  const path = `${serviceSlug}-${Date.now()}.jpg`;
  const { error } = await supabase.storage.from('service-images').upload(path, bytes, {
    contentType: 'image/jpeg',
    upsert: true,
  });
  if (error) throw error;
  const { data: urlData } = supabase.storage.from('service-images').getPublicUrl(path);
  return { image_path: path, image_url: urlData.publicUrl };
}

export async function fetchAllPortfolioItems(): Promise<PortfolioItem[]> {
  const { data, error } = await supabase
    .from('portfolio_items')
    .select('*')
    .order('display_order', { ascending: true })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as PortfolioItem[];
}

export async function uploadPortfolioPhoto(params: {
  localUri: string;
  category: PortfolioItem['category'];
  title_en: string;
  title_hi: string;
  caption_en: string;
  caption_hi: string;
  display_order: number;
  is_published: boolean;
  onProgress?: (pct: number) => void;
}): Promise<PortfolioItem> {
  params.onProgress?.(15);

  const mainImg = await ImageManipulator.manipulateAsync(
    params.localUri,
    [{ resize: { width: 1440 } }],
    { compress: 0.84, format: ImageManipulator.SaveFormat.JPEG }
  );
  params.onProgress?.(35);

  const thumbImg = await ImageManipulator.manipulateAsync(
    params.localUri,
    [{ resize: { width: 640 } }],
    { compress: 0.78, format: ImageManipulator.SaveFormat.JPEG }
  );
  params.onProgress?.(55);

  const mainBase64 = await FileSystem.readAsStringAsync(mainImg.uri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  const thumbBase64 = await FileSystem.readAsStringAsync(thumbImg.uri, {
    encoding: FileSystem.EncodingType.Base64,
  });

  const fileKey = `${params.category.toLowerCase()}/${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}.jpg`;
  const thumbKey = `${params.category.toLowerCase()}/thumb-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}.jpg`;

  const mainBytes = base64ToUint8Array(mainBase64);
  const thumbBytes = base64ToUint8Array(thumbBase64);

  // Always store master copy in private bucket
  const { error: privErr } = await supabase.storage
    .from('portfolio-private')
    .upload(fileKey, mainBytes, { contentType: 'image/jpeg', upsert: false });
  if (privErr) throw privErr;

  const { error: privThumbErr } = await supabase.storage
    .from('portfolio-private')
    .upload(thumbKey, thumbBytes, { contentType: 'image/jpeg', upsert: false });
  if (privThumbErr) throw privThumbErr;

  params.onProgress?.(75);

  let publicUrl: string | null = null;
  let thumbnailUrl: string | null = null;

  // Only copy into public bucket when published
  if (params.is_published) {
    const { error: pubErr } = await supabase.storage
      .from('portfolio-public')
      .upload(fileKey, mainBytes, { contentType: 'image/jpeg', upsert: true });
    if (pubErr) throw pubErr;

    const { error: pubThumbErr } = await supabase.storage
      .from('portfolio-public')
      .upload(thumbKey, thumbBytes, { contentType: 'image/jpeg', upsert: true });
    if (pubThumbErr) throw pubThumbErr;

    publicUrl = supabase.storage.from('portfolio-public').getPublicUrl(fileKey).data.publicUrl;
    thumbnailUrl = supabase.storage.from('portfolio-public').getPublicUrl(thumbKey).data.publicUrl;
  }

  params.onProgress?.(90);

  const { data, error } = await supabase
    .from('portfolio_items')
    .insert({
      category: params.category,
      title_en: params.title_en,
      title_hi: params.title_hi,
      caption_en: params.caption_en,
      caption_hi: params.caption_hi,
      storage_path: fileKey,
      thumbnail_path: thumbKey,
      public_url: publicUrl,
      thumbnail_url: thumbnailUrl,
      display_order: params.display_order,
      is_published: params.is_published,
    })
    .select('*')
    .single();

  if (error) throw error;
  params.onProgress?.(100);
  return data as PortfolioItem;
}

export async function togglePortfolioPublish(item: PortfolioItem): Promise<PortfolioItem> {
  const nextPublished = !item.is_published;
  let publicUrl: string | null = null;
  let thumbnailUrl: string | null = null;

  if (nextPublished) {
    const { data: blob, error: dlErr } = await supabase.storage
      .from('portfolio-private')
      .download(item.storage_path);
    if (dlErr || !blob) throw dlErr ?? new Error('Unable to read private master image');

    const { error: pubErr } = await supabase.storage
      .from('portfolio-public')
      .upload(item.storage_path, blob, { contentType: 'image/jpeg', upsert: true });
    if (pubErr) throw pubErr;

    publicUrl = supabase.storage
      .from('portfolio-public')
      .getPublicUrl(item.storage_path).data.publicUrl;

    if (item.thumbnail_path) {
      const { data: thumbBlob } = await supabase.storage
        .from('portfolio-private')
        .download(item.thumbnail_path);
      if (thumbBlob) {
        await supabase.storage
          .from('portfolio-public')
          .upload(item.thumbnail_path, thumbBlob, { contentType: 'image/jpeg', upsert: true });
        thumbnailUrl = supabase.storage
          .from('portfolio-public')
          .getPublicUrl(item.thumbnail_path).data.publicUrl;
      }
    }
  } else {
    // Remove from public bucket immediately when unpublished
    const pathsToRemove = [item.storage_path, item.thumbnail_path].filter(Boolean) as string[];
    if (pathsToRemove.length > 0) {
      await supabase.storage.from('portfolio-public').remove(pathsToRemove);
    }
  }

  const { data, error } = await supabase
    .from('portfolio_items')
    .update({
      is_published: nextPublished,
      public_url: publicUrl,
      thumbnail_url: thumbnailUrl,
    })
    .eq('id', item.id)
    .select('*')
    .single();
  if (error) throw error;
  return data as PortfolioItem;
}

export async function updatePortfolioItemDetails(
  id: string,
  updates: Partial<
    Pick<PortfolioItem, 'title_en' | 'title_hi' | 'caption_en' | 'caption_hi' | 'category' | 'display_order'>
  >
): Promise<PortfolioItem> {
  const { data, error } = await supabase
    .from('portfolio_items')
    .update(updates)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw error;
  return data as PortfolioItem;
}

export async function deletePortfolioItem(item: PortfolioItem): Promise<void> {
  const paths = [item.storage_path, item.thumbnail_path].filter(Boolean) as string[];
  if (paths.length > 0) {
    await supabase.storage.from('portfolio-public').remove(paths);
    await supabase.storage.from('portfolio-private').remove(paths);
  }
  const { error } = await supabase.from('portfolio_items').delete().eq('id', item.id);
  if (error) throw error;
}

export async function fetchStudioSettings(): Promise<{
  contact: BusinessContactSettings;
  notifications: NotificationPreferences;
}> {
  const { data, error } = await supabase.from('app_settings').select('key, value');
  if (error) throw error;
  const map = new Map<string, unknown>();
  for (const row of data ?? []) {
    map.set(row.key, row.value);
  }
  return {
    contact: (map.get('contact_info') ?? {}) as BusinessContactSettings,
    notifications: (map.get('notification_preferences') ?? {}) as NotificationPreferences,
  };
}

export async function saveStudioSetting(
  key: 'contact_info' | 'notification_preferences' | 'service_categories',
  value: unknown,
  isPublic: boolean
): Promise<void> {
  const { error } = await supabase
    .from('app_settings')
    .upsert({ key, value, is_public: isPublic }, { onConflict: 'key' });
  if (error) throw error;
}

export async function fetchServiceCategories(): Promise<ServiceCategoryDefinition[]> {
  const { data, error } = await supabase
    .from('app_settings')
    .select('value')
    .eq('key', 'service_categories')
    .maybeSingle();

  if (error || !Array.isArray(data?.value)) {
    return mergeServiceCategories();
  }
  return mergeServiceCategories(data.value as ServiceCategoryDefinition[]);
}

export async function addCustomServiceCategory(
  labelEn: string,
  labelHi?: string
): Promise<{ categories: ServiceCategoryDefinition[]; created: ServiceCategoryDefinition }> {
  const trimmedEn = labelEn.trim();
  const code = toServiceCategoryCode(trimmedEn);
  if (trimmedEn.length < 2 || code.length < 2) {
    throw new Error('Please enter a valid English category name (at least 2 letters/numbers).');
  }

  const current = await fetchServiceCategories();
  if (current.some((c) => c.code === code)) {
    throw new Error('This category already exists.');
  }

  const created: ServiceCategoryDefinition = {
    code,
    label_en: trimmedEn,
    label_hi: (labelHi?.trim() || trimmedEn),
  };
  const updated = mergeServiceCategories([...current, created]);
  await saveStudioSetting('service_categories', updated, true);
  return { categories: updated, created };
}

export async function fetchAllFaqs(): Promise<FaqItem[]> {
  const { data, error } = await supabase
    .from('faqs')
    .select('*')
    .order('display_order', { ascending: true });
  if (error) throw error;
  return (data ?? []) as FaqItem[];
}

export async function saveFaqItem(faq: Partial<FaqItem>): Promise<void> {
  if (faq.id) {
    const { error } = await supabase.from('faqs').update(faq).eq('id', faq.id);
    if (error) throw error;
    return;
  }
  const { error } = await supabase.from('faqs').insert(faq);
  if (error) throw error;
}

export async function fetchSyncLogs(): Promise<SyncLog[]> {
  const { data, error } = await supabase
    .from('sync_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(30);
  if (error) throw error;
  return (data ?? []) as SyncLog[];
}

export async function triggerManualSheetsSync(): Promise<{
  enquiries_synced: number;
  servicesResult: { status: string; details: string };
}> {
  return invokeAdminFunction('sheets-sync', { mode: 'full' });
}

function base64ToUint8Array(base64: string): Uint8Array {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const lookup = new Uint8Array(256);
  for (let i = 0; i < chars.length; i++) {
    lookup[chars.charCodeAt(i)] = i;
  }
  const len = base64.length;
  let bufferLength = len * 0.75;
  if (base64[len - 1] === '=') bufferLength--;
  if (base64[len - 2] === '=') bufferLength--;

  const bytes = new Uint8Array(bufferLength);
  let p = 0;
  for (let i = 0; i < len; i += 4) {
    const encoded1 = lookup[base64.charCodeAt(i)];
    const encoded2 = lookup[base64.charCodeAt(i + 1)];
    const encoded3 = lookup[base64.charCodeAt(i + 2)];
    const encoded4 = lookup[base64.charCodeAt(i + 3)];

    bytes[p++] = (encoded1 << 2) | (encoded2 >> 4);
    if (p < bufferLength) bytes[p++] = ((encoded2 & 15) << 4) | (encoded3 >> 2);
    if (p < bufferLength) bytes[p++] = ((encoded3 & 3) << 6) | (encoded4 & 63);
  }
  return bytes;
}
