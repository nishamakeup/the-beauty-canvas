import { SERVICE_CATEGORY_LABELS, type BrandPalette } from '@beauty-canvas/shared-constants';
import type { PortfolioItem, ServiceCategory } from '@beauty-canvas/shared-types';
import { validatePortfolioFile } from '@beauty-canvas/validation';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
import {
  deletePortfolioItem,
  fetchAllPortfolioItems,
  togglePortfolioPublish,
  updatePortfolioItemDetails,
  uploadPortfolioPhoto,
} from '../lib/api';

const CATEGORIES = Object.keys(SERVICE_CATEGORY_LABELS) as ServiceCategory[];

export function PortfolioScreen() {
  const { language } = useAppLanguage();
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const [items, setItems] = useState<PortfolioItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [pickedUri, setPickedUri] = useState<string | null>(null);
  const [category, setCategory] = useState<ServiceCategory>('BRIDAL');
  const [titleEn, setTitleEn] = useState('');
  const [titleHi, setTitleHi] = useState('');
  const [captionEn, setCaptionEn] = useState('');
  const [captionHi, setCaptionHi] = useState('');
  const [displayOrder, setDisplayOrder] = useState('1');
  const [publishNow, setPublishNow] = useState(true);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading] = useState(false);

  const [editingItem, setEditingItem] = useState<PortfolioItem | null>(null);
  const [previewItem, setPreviewItem] = useState<PortfolioItem | null>(null);

  const loadItems = useCallback(async () => {
    setRefreshing(true);
    try {
      setItems(await fetchAllPortfolioItems());
    } catch {
      // ignore
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const handlePickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Needed', 'Please allow photo library access to upload portfolio looks.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.9,
      allowsEditing: true,
      aspect: [4, 5],
    });

    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    const mimeType = asset.mimeType || 'image/jpeg';
    const sizeBytes = asset.fileSize ?? 1024 * 1024;
    const check = validatePortfolioFile({ mimeType, sizeBytes });
    if (!check.valid) {
      Alert.alert('Invalid Image', check.issues[0]?.message || 'Unsupported image file.');
      return;
    }

    setPickedUri(asset.uri);
    setEditingItem(null);
    setTitleEn('');
    setTitleHi('');
    setCaptionEn('');
    setCaptionHi('');
    setDisplayOrder(String(items.length + 1));
    setPublishNow(true);
    setUploadProgress(0);
    setUploadModalOpen(true);
  };

  const handleSaveUploadOrEdit = async () => {
    if (!titleEn.trim() || !titleHi.trim()) {
      Alert.alert('Required Fields', 'Please enter titles in both English and Hindi.');
      return;
    }

    if (editingItem) {
      try {
        await updatePortfolioItemDetails(editingItem.id, {
          category,
          title_en: titleEn.trim(),
          title_hi: titleHi.trim(),
          caption_en: captionEn.trim(),
          caption_hi: captionHi.trim(),
          display_order: Number(displayOrder) || 0,
        });
        setUploadModalOpen(false);
        setEditingItem(null);
        await loadItems();
      } catch (err) {
        Alert.alert('Error', err instanceof Error ? err.message : 'Unable to update item.');
      }
      return;
    }

    if (!pickedUri) return;
    setUploading(true);
    try {
      await uploadPortfolioPhoto({
        localUri: pickedUri,
        category,
        title_en: titleEn.trim(),
        title_hi: titleHi.trim(),
        caption_en: captionEn.trim(),
        caption_hi: captionHi.trim(),
        display_order: Number(displayOrder) || 0,
        is_published: publishNow,
        onProgress: setUploadProgress,
      });
      setUploadModalOpen(false);
      setPickedUri(null);
      await loadItems();
      Alert.alert('Uploaded', 'Portfolio photograph saved successfully.');
    } catch (err) {
      Alert.alert('Upload Failed', err instanceof Error ? err.message : 'Could not upload photo.');
    } finally {
      setUploading(false);
    }
  };

  const openEditModal = (item: PortfolioItem) => {
    setEditingItem(item);
    setPickedUri(null);
    setCategory(item.category);
    setTitleEn(item.title_en);
    setTitleHi(item.title_hi);
    setCaptionEn(item.caption_en);
    setCaptionHi(item.caption_hi);
    setDisplayOrder(String(item.display_order));
    setUploadModalOpen(true);
  };

  const handleTogglePublish = async (item: PortfolioItem) => {
    try {
      await togglePortfolioPublish(item);
      await loadItems();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to change visibility.');
    }
  };

  const handleDelete = (item: PortfolioItem) => {
    Alert.alert('Delete Photograph', `Remove "${item.title_en}" permanently?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deletePortfolioItem(item);
            await loadItems();
          } catch (err) {
            Alert.alert('Error', err instanceof Error ? err.message : 'Delete failed.');
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <View style={styles.topBar}>
        <Text style={styles.heading}>Portfolio Manager</Text>
        <Pressable onPress={handlePickImage} style={styles.uploadBtn}>
          <Text style={styles.uploadBtnText}>+ Upload Look</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadItems} />}
      >
        {items.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              No portfolio photographs uploaded yet. Tap "+ Upload Look" to publish real client looks to your website.
            </Text>
          </View>
        ) : (
          items.map((item) => (
            <View key={item.id} style={styles.card}>
              <View style={styles.cardRow}>
                {item.thumbnail_url || item.public_url ? (
                  <Image
                    source={{ uri: item.thumbnail_url || item.public_url || undefined }}
                    style={styles.thumb}
                  />
                ) : (
                  <View style={[styles.thumb, styles.privateThumb]}>
                    <Text style={styles.privateThumbText}>DRAFT</Text>
                  </View>
                )}

                <View style={{ flex: 1 }}>
                  <Text style={styles.catLabel}>
                    {SERVICE_CATEGORY_LABELS[item.category]?.[language] ?? item.category} • #{item.display_order}
                  </Text>
                  <Text style={styles.itemTitle}>
                    {language === 'hi' ? item.title_hi : item.title_en}
                  </Text>
                  <Text style={styles.itemCaption} numberOfLines={2}>
                    {language === 'hi' ? item.caption_hi : item.caption_en}
                  </Text>
                  <View style={styles.publishRow}>
                    <Text style={styles.publishLabel}>
                      {item.is_published ? 'Published on Website' : 'Unpublished (Private)'}
                    </Text>
                    <Switch
                      value={item.is_published}
                      onValueChange={() => handleTogglePublish(item)}
                      trackColor={{ true: palette.success, false: palette.borderSubtle }}
                    />
                  </View>
                </View>
              </View>

              <View style={styles.actionsRow}>
                <Pressable onPress={() => setPreviewItem(item)} style={styles.smallBtn}>
                  <Text style={styles.smallBtnText}>Website Preview</Text>
                </Pressable>
                <Pressable onPress={() => openEditModal(item)} style={styles.smallBtn}>
                  <Text style={styles.smallBtnText}>Edit</Text>
                </Pressable>
                <Pressable
                  onPress={() => handleDelete(item)}
                  style={[styles.smallBtn, { borderColor: palette.error }]}
                >
                  <Text style={[styles.smallBtnText, { color: palette.error }]}>Delete</Text>
                </Pressable>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* Upload / Edit Modal */}
      <Modal visible={uploadModalOpen} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <ScrollView contentContainerStyle={styles.modalScroll}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>
                {editingItem ? 'Edit Portfolio Details' : 'Upload Portfolio Photograph'}
              </Text>

              {pickedUri ? <Image source={{ uri: pickedUri }} style={styles.previewImg} /> : null}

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

              <Text style={styles.label}>Title (English) *</Text>
              <TextInput
                value={titleEn}
                onChangeText={setTitleEn}
                placeholderTextColor={palette.softTaupe}
                style={styles.input}
              />

              <Text style={styles.label}>Title (Hindi) *</Text>
              <TextInput
                value={titleHi}
                onChangeText={setTitleHi}
                placeholderTextColor={palette.softTaupe}
                style={styles.input}
              />

              <Text style={styles.label}>Caption (English)</Text>
              <TextInput
                value={captionEn}
                onChangeText={setCaptionEn}
                multiline
                placeholderTextColor={palette.softTaupe}
                style={styles.input}
              />

              <Text style={styles.label}>Caption (Hindi)</Text>
              <TextInput
                value={captionHi}
                onChangeText={setCaptionHi}
                multiline
                placeholderTextColor={palette.softTaupe}
                style={styles.input}
              />

              <Text style={styles.label}>Display Order</Text>
              <TextInput
                value={displayOrder}
                onChangeText={setDisplayOrder}
                keyboardType="number-pad"
                placeholderTextColor={palette.softTaupe}
                style={styles.input}
              />

              {!editingItem && (
                <View style={[styles.publishRow, { marginTop: 14 }]}>
                  <Text style={styles.publishLabel}>Publish immediately on website</Text>
                  <Switch value={publishNow} onValueChange={setPublishNow} />
                </View>
              )}

              {uploading && (
                <View style={{ marginTop: 12 }}>
                  <ActivityIndicator color={palette.deepBrown} />
                  <Text style={{ textAlign: 'center', fontSize: 12, marginTop: 4, color: palette.deepBrownMuted }}>
                    Optimising & uploading... {uploadProgress}%
                  </Text>
                </View>
              )}

              <View style={styles.modalActions}>
                <Pressable
                  onPress={() => {
                    setUploadModalOpen(false);
                    setEditingItem(null);
                  }}
                  style={styles.cancelModalBtn}
                >
                  <Text style={styles.cancelModalText}>Cancel</Text>
                </Pressable>
                <Pressable
                  disabled={uploading}
                  onPress={handleSaveUploadOrEdit}
                  style={styles.saveModalBtn}
                >
                  <Text style={styles.saveModalText}>
                    {uploading ? 'Uploading...' : 'Save'}
                  </Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Website Card Preview Modal */}
      <Modal visible={Boolean(previewItem)} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Public Website Preview</Text>
            {previewItem && (
              <View style={styles.webPreviewCard}>
                {previewItem.public_url || previewItem.thumbnail_url ? (
                  <Image
                    source={{ uri: previewItem.public_url || previewItem.thumbnail_url || undefined }}
                    style={styles.webPreviewImg}
                  />
                ) : (
                  <View style={[styles.webPreviewImg, styles.privateThumb]}>
                    <Text style={styles.privateThumbText}>Hidden until published</Text>
                  </View>
                )}
                <View style={{ padding: 12 }}>
                  <Text style={styles.catLabel}>
                    {SERVICE_CATEGORY_LABELS[previewItem.category].en}
                  </Text>
                  <Text style={styles.itemTitle}>{previewItem.title_en}</Text>
                  <Text style={styles.itemCaption}>{previewItem.caption_en}</Text>
                </View>
              </View>
            )}
            <Pressable
              onPress={() => setPreviewItem(null)}
              style={[styles.saveModalBtn, { marginTop: 14 }]}
            >
              <Text style={styles.saveModalText}>Close Preview</Text>
            </Pressable>
          </View>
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
    uploadBtn: {
      borderRadius: 999,
      backgroundColor: palette.deepBrown,
      paddingHorizontal: 16,
      paddingVertical: 9,
    },
    uploadBtnText: { color: palette.white, fontSize: 12, fontWeight: '700' },
    listContent: { padding: 16, paddingBottom: 36 },
    emptyCard: {
      borderRadius: 16,
      borderWidth: 1,
      borderColor: palette.borderSubtle,
      backgroundColor: palette.white,
      padding: 24,
    },
    emptyText: { textAlign: 'center', fontSize: 13, lineHeight: 20, color: palette.deepBrownMuted },
    card: {
      marginBottom: 12,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: palette.borderSubtle,
      backgroundColor: palette.white,
      padding: 14,
    },
    cardRow: { flexDirection: 'row', gap: 12 },
    thumb: { width: 84, height: 105, borderRadius: 12, backgroundColor: palette.champagneBeige },
    privateThumb: { alignItems: 'center', justifyContent: 'center' },
    privateThumbText: { fontSize: 11, fontWeight: '700', color: palette.deepBrownMuted },
    catLabel: { fontSize: 11, fontWeight: '700', color: palette.softTaupe, textTransform: 'uppercase' },
    itemTitle: { marginTop: 2, fontSize: 15, fontWeight: '700', color: palette.deepBrown },
    itemCaption: { marginTop: 2, fontSize: 12, color: palette.deepBrownMuted },
    publishRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
    publishLabel: { fontSize: 12, fontWeight: '600', color: palette.deepBrown },
    actionsRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
    smallBtn: {
      flex: 1,
      minHeight: 36,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: palette.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    smallBtnText: { fontSize: 12, fontWeight: '600', color: palette.deepBrown },
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(22,17,15,0.68)',
      justifyContent: 'center',
      padding: 16,
    },
    modalScroll: { flexGrow: 1, justifyContent: 'center' },
    modalCard: { backgroundColor: palette.white, borderRadius: 20, padding: 18 },
    modalTitle: { fontSize: 18, fontWeight: '700', color: palette.deepBrown, marginBottom: 12 },
    previewImg: { width: '100%', height: 180, borderRadius: 12, marginBottom: 10 },
    label: { fontSize: 12, fontWeight: '700', color: palette.deepBrownMuted, marginTop: 8, marginBottom: 4 },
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
    modalActions: { flexDirection: 'row', gap: 10, marginTop: 18 },
    cancelModalBtn: {
      flex: 1,
      minHeight: 44,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: palette.borderSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cancelModalText: { fontSize: 13, fontWeight: '700', color: palette.deepBrown },
    saveModalBtn: {
      flex: 1,
      minHeight: 44,
      borderRadius: 999,
      backgroundColor: palette.deepBrown,
      alignItems: 'center',
      justifyContent: 'center',
    },
    saveModalText: { fontSize: 13, fontWeight: '700', color: palette.white },
    webPreviewCard: {
      borderRadius: 16,
      borderWidth: 1,
      borderColor: palette.borderSubtle,
      backgroundColor: palette.ivorySurface,
      overflow: 'hidden',
    },
    webPreviewImg: { width: '100%', height: 260, backgroundColor: palette.champagneBeige },
  });
