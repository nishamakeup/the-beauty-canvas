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
import { supabase, supabaseAnonKey, supabaseUrl } from './supabase';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB Supabase bucket limit
const MAX_RAW_PICK_BYTES = 35 * 1024 * 1024; // 35 MB pre-compression limit

/**
 * Pre-compression check for gallery images (allows camera HEIC/high-res files
 * since prepareCompressedJpeg resizes & converts to <= 5 MB JPEG before upload).
 */
export function validatePickedImageAsset(asset: {
  mimeType?: string | null;
  fileSize?: number | null;
}): string | null {
  if (asset.mimeType && !asset.mimeType.toLowerCase().startsWith('image/')) {
    return 'Please select an image file.';
  }
  if (typeof asset.fileSize === 'number' && asset.fileSize > MAX_RAW_PICK_BYTES) {
    return 'Selected photo is larger than 35 MB. Please choose a smaller photograph.';
  }
  return null;
}

function encodeStoragePath(objectPath: string): string {
  return objectPath
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

async function getActiveAccessToken(): Promise<string> {
  const { data: sessionData, error } = await supabase.auth.getSession();
  if (error) {
    throw new Error(error.message || 'Authentication check failed.');
  }
  if (sessionData.session?.access_token) {
    return sessionData.session.access_token;
  }
  const { data: refreshed, error: refreshErr } = await supabase.auth.refreshSession();
  if (refreshErr || !refreshed.session?.access_token) {
    throw new Error('Your login session expired. Please sign in again.');
  }
  return refreshed.session.access_token;
}

/**
 * Uses Expo's native OkHttp binary upload instead of JS Blob/FormData,
 * avoiding React Native's "Network request failed" bug in @supabase/storage-js.
 */
async function uploadLocalJpegToBucket(
  bucket: 'portfolio-private' | 'portfolio-public' | 'service-images',
  objectPath: string,
  localUri: string,
  upsert = true
): Promise<void> {
  const baseUrl = supabaseUrl.replace(/\/+$/, '');
  if (!baseUrl || !supabaseAnonKey) {
    throw new Error('Supabase configuration is missing.');
  }

  const accessToken = await getActiveAccessToken();
  const targetUrl = `${baseUrl}/storage/v1/object/${bucket}/${encodeStoragePath(objectPath)}`;

  const result = await FileSystem.uploadAsync(targetUrl, localUri, {
    httpMethod: 'POST',
    uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
    headers: {
      apikey: supabaseAnonKey,
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'image/jpeg',
      'x-upsert': upsert ? 'true' : 'false',
      'cache-control': 'max-age=3600',
    },
  });

  if (result.status < 200 || result.status >= 300) {
    let detail = result.body || `HTTP ${result.status}`;
    try {
      const parsed = JSON.parse(result.body);
      detail = parsed?.message || parsed?.error || detail;
    } catch {
      // keep raw text
    }
    throw new Error(`Storage upload failed (${result.status}): ${detail}`);
  }
}

async function prepareCompressedJpeg(
  sourceUri: string,
  maxWidth: number,
  initialQuality: number
): Promise<string> {
  const firstPass = await ImageManipulator.manipulateAsync(
    sourceUri,
    [{ resize: { width: maxWidth } }],
    { compress: initialQuality, format: ImageManipulator.SaveFormat.JPEG }
  );

  const info = await FileSystem.getInfoAsync(firstPass.uri);
  if (info.exists && 'size' in info && info.size <= MAX_UPLOAD_BYTES) {
    return firstPass.uri;
  }

  // Fallback tighter compression if a huge raw image stays above 5 MB
  const secondPass = await ImageManipulator.manipulateAsync(
    firstPass.uri,
    [{ resize: { width: Math.min(maxWidth, 1080) } }],
    { compress: 0.65, format: ImageManipulator.SaveFormat.JPEG }
  );
  await FileSystem.deleteAsync(firstPass.uri, { idempotent: true }).catch(() => undefined);

  const secondInfo = await FileSystem.getInfoAsync(secondPass.uri);
  if (secondInfo.exists && 'size' in secondInfo && secondInfo.size > MAX_UPLOAD_BYTES) {
    await FileSystem.deleteAsync(secondPass.uri, { idempotent: true }).catch(() => undefined);
    throw new Error('Compressed image is still larger than 5 MB. Please choose a smaller photograph.');
  }
  return secondPass.uri;
}

async function copyPrivateObjectToPublic(objectPath: string): Promise<string> {
  const tempRoot = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
  if (!tempRoot) {
    throw new Error('Local cache directory unavailable on this device.');
  }

  const { data: signedData, error: signErr } = await supabase.storage
    .from('portfolio-private')
    .createSignedUrl(objectPath, 120);

  if (signErr || !signedData?.signedUrl) {
    throw new Error(
      signErr?.message ||
        'Master photograph could not be read from private storage. Please delete this draft and re-upload it.'
    );
  }

  const tempUri = `${tempRoot}pub-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  try {
    const dlRes = await FileSystem.downloadAsync(signedData.signedUrl, tempUri);
    if (dlRes.status < 200 || dlRes.status >= 300) {
      throw new Error(
        `Private master photograph is missing (HTTP ${dlRes.status}). Please delete this draft and re-upload it.`
      );
    }
    await uploadLocalJpegToBucket('portfolio-public', objectPath, dlRes.uri, true);
    return supabase.storage.from('portfolio-public').getPublicUrl(objectPath).data.publicUrl;
  } finally {
    await FileSystem.deleteAsync(tempUri, { idempotent: true }).catch(() => undefined);
  }
}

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
  const compressedUri = await prepareCompressedJpeg(localUri, 1200, 0.82);
  const path = `${serviceSlug}-${Date.now()}.jpg`;
  try {
    await uploadLocalJpegToBucket('service-images', path, compressedUri, true);
  } finally {
    await FileSystem.deleteAsync(compressedUri, { idempotent: true }).catch(() => undefined);
  }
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

  const mainUri = await prepareCompressedJpeg(params.localUri, 1440, 0.84);
  params.onProgress?.(35);

  const thumbUri = await prepareCompressedJpeg(params.localUri, 640, 0.78);
  params.onProgress?.(55);

  const slug = params.category.toLowerCase().replace(/[^a-z0-9_-]/g, '-');
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const fileKey = `${slug}/${stamp}.jpg`;
  const thumbKey = `${slug}/thumb-${stamp}.jpg`;

  let publicUrl: string | null = null;
  let thumbnailUrl: string | null = null;

  try {
    // Always store master copy in private bucket
    await uploadLocalJpegToBucket('portfolio-private', fileKey, mainUri, false);
    await uploadLocalJpegToBucket('portfolio-private', thumbKey, thumbUri, false);
    params.onProgress?.(75);

    // Only copy into public bucket when published
    if (params.is_published) {
      await uploadLocalJpegToBucket('portfolio-public', fileKey, mainUri, true);
      await uploadLocalJpegToBucket('portfolio-public', thumbKey, thumbUri, true);
      publicUrl = supabase.storage.from('portfolio-public').getPublicUrl(fileKey).data.publicUrl;
      thumbnailUrl = supabase.storage.from('portfolio-public').getPublicUrl(thumbKey).data.publicUrl;
    }
  } finally {
    await FileSystem.deleteAsync(mainUri, { idempotent: true }).catch(() => undefined);
    await FileSystem.deleteAsync(thumbUri, { idempotent: true }).catch(() => undefined);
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

  if (error) {
    // Roll back orphan storage files if DB insert fails
    await supabase.storage.from('portfolio-private').remove([fileKey, thumbKey]).catch(() => undefined);
    if (params.is_published) {
      await supabase.storage.from('portfolio-public').remove([fileKey, thumbKey]).catch(() => undefined);
    }
    throw error;
  }
  params.onProgress?.(100);
  return data as PortfolioItem;
}

export async function togglePortfolioPublish(item: PortfolioItem): Promise<PortfolioItem> {
  const nextPublished = !item.is_published;
  let publicUrl: string | null = null;
  let thumbnailUrl: string | null = null;

  if (nextPublished) {
    publicUrl = await copyPrivateObjectToPublic(item.storage_path);
    if (item.thumbnail_path) {
      try {
        thumbnailUrl = await copyPrivateObjectToPublic(item.thumbnail_path);
      } catch {
        thumbnailUrl = publicUrl;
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
