import { SERVICE_CATEGORY_LABELS, type BrandPalette } from '@beauty-canvas/shared-constants';
import type { ServiceCategory, ServiceItem } from '@beauty-canvas/shared-types';
import { validatePortfolioFile, validateServiceInput } from '@beauty-canvas/validation';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppLanguage } from '../context/AppLanguageContext';
import { useAppTheme } from '../context/AppThemeContext';
import { fetchAllServices, saveServiceItem, uploadServiceImage } from '../lib/api';

const CATEGORIES = Object.keys(SERVICE_CATEGORY_LABELS) as ServiceCategory[];

export function ServicesScreen() {
  const { language, t } = useAppLanguage();
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ServiceItem | null>(null);
  const [category, setCategory] = useState<ServiceCategory>('BRIDAL');
  const [nameEn, setNameEn] = useState('');
  const [nameHi, setNameHi] = useState('');
  const [descEn, setDescEn] = useState('');
  const [descHi, setDescHi] = useState('');
  const [priceStr, setPriceStr] = useState('');
  const [durationStr, setDurationStr] = useState('120');
  const [orderStr, setOrderStr] = useState('1');
  const [isActive, setIsActive] = useState(true);
  const [localImageUri, setLocalImageUri] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadServices = useCallback(async () => {
    setRefreshing(true);
    try {
      setServices(await fetchAllServices());
    } catch {
      // ignore
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  const openModal = (svc?: ServiceItem) => {
    if (svc) {
      setEditing(svc);
      setCategory(svc.category);
      setNameEn(svc.name_en);
      setNameHi(svc.name_hi);
      setDescEn(svc.description_en);
      setDescHi(svc.description_hi);
      setPriceStr(svc.starting_price !== null ? String(svc.starting_price) : '');
      setDurationStr(svc.duration_minutes ? String(svc.duration_minutes) : '');
      setOrderStr(String(svc.display_order));
      setIsActive(svc.is_active);
      setLocalImageUri(null);
    } else {
      setEditing(null);
      setCategory('BRIDAL');
      setNameEn('');
      setNameHi('');
      setDescEn('');
      setDescHi('');
      setPriceStr('');
      setDurationStr('120');
      setOrderStr(String(services.length + 1));
      setIsActive(true);
      setLocalImageUri(null);
    }
    setModalOpen(true);
  };

  const pickServiceImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Needed', 'Please allow photo library access to choose a service image.');
      return;
    }

    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
      allowsEditing: true,
    });
    if (!res.canceled && res.assets?.[0]) {
      const asset = res.assets[0];
      const check = validatePortfolioFile({
        mimeType: asset.mimeType || 'image/jpeg',
        sizeBytes: asset.fileSize ?? 1024 * 1024,
      });
      if (!check.valid) {
        Alert.alert('Invalid Image', check.issues[0]?.message || 'Unsupported image file.');
        return;
      }
      setLocalImageUri(asset.uri);
    }
  };

  const handleSave = async () => {
    const parsedPrice = priceStr.trim() === '' ? null : Number(priceStr.trim());
    const parsedDuration = durationStr.trim() === '' ? null : Number(durationStr.trim());

    const check = validateServiceInput({
      name_en: nameEn,
      name_hi: nameHi,
      description_en: descEn,
      description_hi: descHi,
      category,
      starting_price: parsedPrice,
      duration_minutes: parsedDuration,
    });

    if (!check.valid) {
      Alert.alert('Validation Error', check.issues[0]?.message || 'Check service fields.');
      return;
    }

    setSaving(true);
    try {
      const slug =
        editing?.slug ||
        nameEn
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');

      let imageFields: { image_path?: string; image_url?: string } = {};
      if (localImageUri) {
        imageFields = await uploadServiceImage(localImageUri, slug);
      }

      await saveServiceItem({
        id: editing?.id,
        slug,
        category,
        name_en: nameEn.trim(),
        name_hi: nameHi.trim(),
        description_en: descEn.trim(),
        description_hi: descHi.trim(),
        starting_price: parsedPrice,
        duration_minutes: parsedDuration,
        display_order: Number(orderStr) || 0,
        is_active: isActive,
        ...imageFields,
      });

      setModalOpen(false);
      await loadServices();
    } catch (err) {
      Alert.alert('Save Failed', err instanceof Error ? err.message : 'Unable to save service.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (svc: ServiceItem) => {
    try {
      await saveServiceItem({ id: svc.id, is_active: !svc.is_active });
      await loadServices();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Update failed.');
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <View style={styles.topBar}>
        <Text style={styles.heading}>Services & Pricing</Text>
        <Pressable onPress={() => openModal()} style={styles.addBtn}>
          <Text style={styles.addBtnText}>+ Add Service</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadServices} />}
      >
        {services.map((svc) => (
          <View key={svc.id} style={styles.card}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={styles.catLabel}>
                  #{svc.display_order} • {SERVICE_CATEGORY_LABELS[svc.category]?.[language] ?? svc.category}
                </Text>
                <Text style={styles.svcName}>
                  {language === 'hi' ? svc.name_hi : svc.name_en}
                </Text>
                <Text style={styles.priceText}>
                  {svc.starting_price !== null
                    ? `${t.services.startingFrom} ₹${svc.starting_price.toLocaleString('en-IN')}`
                    : t.services.contactForPricing}
                </Text>
              </View>
              <Switch
                value={svc.is_active}
                onValueChange={() => handleToggleActive(svc)}
                trackColor={{ true: palette.success, false: palette.borderSubtle }}
              />
            </View>
            <Text style={styles.desc} numberOfLines={2}>
              {language === 'hi' ? svc.description_hi : svc.description_en}
            </Text>
            <Pressable onPress={() => openModal(svc)} style={styles.editBtn}>
              <Text style={styles.editBtnText}>Edit Service & Price</Text>
            </Pressable>
          </View>
        ))}
      </ScrollView>

      <Modal visible={modalOpen} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <ScrollView contentContainerStyle={styles.modalScroll}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>
                {editing ? 'Edit Service' : 'Add Service'}
              </Text>

              <Text style={styles.label}>Category</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 6 }}>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {CATEGORIES.map((cat) => (
                    <Pressable
                      key={cat}
                      onPress={() => setCategory(cat)}
                      style={[styles.catChip, category === cat && styles.catChipActive]}
                    >
                      <Text
                        style={[
                          styles.catChipText,
                          category === cat && { color: palette.white },
                        ]}
                      >
                        {SERVICE_CATEGORY_LABELS[cat].en}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>

              <Text style={styles.label}>Service Name (English) *</Text>
              <TextInput
                value={nameEn}
                onChangeText={setNameEn}
                placeholderTextColor={palette.softTaupe}
                style={styles.input}
              />

              <Text style={styles.label}>Service Name (Hindi) *</Text>
              <TextInput
                value={nameHi}
                onChangeText={setNameHi}
                placeholderTextColor={palette.softTaupe}
                style={styles.input}
              />

              <Text style={styles.label}>Description (English) *</Text>
              <TextInput
                value={descEn}
                onChangeText={setDescEn}
                multiline
                placeholderTextColor={palette.softTaupe}
                style={styles.input}
              />

              <Text style={styles.label}>Description (Hindi) *</Text>
              <TextInput
                value={descHi}
                onChangeText={setDescHi}
                multiline
                placeholderTextColor={palette.softTaupe}
                style={styles.input}
              />

              <Text style={styles.label}>Starting Price in ₹ (leave blank for "Contact for pricing")</Text>
              <TextInput
                value={priceStr}
                onChangeText={setPriceStr}
                keyboardType="numeric"
                placeholder="Leave blank if quote-based"
                placeholderTextColor={palette.softTaupe}
                style={styles.input}
              />

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Duration (mins)</Text>
                  <TextInput
                    value={durationStr}
                    onChangeText={setDurationStr}
                    keyboardType="number-pad"
                    placeholderTextColor={palette.softTaupe}
                    style={styles.input}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Display Order</Text>
                  <TextInput
                    value={orderStr}
                    onChangeText={setOrderStr}
                    keyboardType="number-pad"
                    placeholderTextColor={palette.softTaupe}
                    style={styles.input}
                  />
                </View>
              </View>

              <Pressable onPress={pickServiceImage} style={styles.imgPickBtn}>
                <Text style={styles.editBtnText}>
                  {localImageUri ? 'New Image Selected ✓' : 'Upload Optional Service Image'}
                </Text>
              </Pressable>
              {(localImageUri || editing?.image_url) && (
                <Image
                  source={{ uri: localImageUri || editing?.image_url || undefined }}
                  style={{ width: '100%', height: 120, borderRadius: 10, marginTop: 8 }}
                />
              )}

              <View style={styles.modalActions}>
                <Pressable onPress={() => setModalOpen(false)} style={styles.cancelBtn}>
                  <Text style={styles.editBtnText}>Cancel</Text>
                </Pressable>
                <Pressable disabled={saving} onPress={handleSave} style={styles.saveBtn}>
                  <Text style={{ color: palette.white, fontWeight: '700' }}>
                    {saving ? 'Saving...' : 'Save Service'}
                  </Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const createStyles = (palette: BrandPalette) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: palette.warmIvory },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: palette.white,
      borderBottomWidth: 1,
      borderBottomColor: palette.borderSubtle,
      paddingHorizontal: 16,
      paddingVertical: 12,
    },
    heading: { fontSize: 17, fontWeight: '700', color: palette.deepBrown },
    addBtn: {
      borderRadius: 999,
      backgroundColor: palette.deepBrown,
      paddingHorizontal: 16,
      paddingVertical: 9,
    },
    addBtnText: { color: palette.white, fontSize: 12, fontWeight: '700' },
    listContent: { padding: 16, paddingBottom: 36 },
    card: {
      marginBottom: 12,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: palette.borderSubtle,
      backgroundColor: palette.white,
      padding: 14,
    },
    rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    catLabel: { fontSize: 11, fontWeight: '700', color: palette.softTaupe, textTransform: 'uppercase' },
    svcName: { marginTop: 2, fontSize: 16, fontWeight: '700', color: palette.deepBrown },
    priceText: { marginTop: 2, fontSize: 13, fontWeight: '700', color: palette.dustyRose },
    desc: { marginTop: 8, fontSize: 12, color: palette.deepBrownMuted, lineHeight: 18 },
    editBtn: {
      marginTop: 12,
      minHeight: 38,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: palette.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    editBtnText: { fontSize: 12, fontWeight: '700', color: palette.deepBrown },
    modalBackdrop: { flex: 1, backgroundColor: 'rgba(22,17,15,0.68)', padding: 16 },
    modalScroll: { flexGrow: 1, justifyContent: 'center' },
    modalCard: { backgroundColor: palette.white, borderRadius: 20, padding: 18 },
    modalTitle: { fontSize: 18, fontWeight: '700', color: palette.deepBrown, marginBottom: 8 },
    label: { fontSize: 12, fontWeight: '700', color: palette.deepBrownMuted, marginTop: 10, marginBottom: 4 },
    input: {
      minHeight: 42,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: palette.borderSubtle,
      backgroundColor: palette.ivorySurface,
      paddingHorizontal: 12,
      paddingVertical: 8,
      fontSize: 14,
      color: palette.deepBrown,
    },
    catChip: {
      borderRadius: 999,
      borderWidth: 1,
      borderColor: palette.borderSubtle,
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    catChipActive: { backgroundColor: palette.deepBrown, borderColor: palette.deepBrown },
    catChipText: { fontSize: 12, fontWeight: '600', color: palette.deepBrown },
    imgPickBtn: {
      marginTop: 12,
      minHeight: 40,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: palette.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalActions: { flexDirection: 'row', gap: 10, marginTop: 18 },
    cancelBtn: {
      flex: 1,
      minHeight: 44,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: palette.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    saveBtn: {
      flex: 1,
      minHeight: 44,
      borderRadius: 999,
      backgroundColor: palette.deepBrown,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
