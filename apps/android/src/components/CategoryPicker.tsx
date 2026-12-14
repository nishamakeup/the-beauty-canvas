import type { BrandPalette } from '@beauty-canvas/shared-constants';
import type { ServiceCategoryDefinition } from '@beauty-canvas/shared-types';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAppLanguage } from '../context/AppLanguageContext';
import { useAppTheme } from '../context/AppThemeContext';
import { addCustomServiceCategory } from '../lib/api';

interface CategoryPickerProps {
  categories: ServiceCategoryDefinition[];
  selectedCode: string;
  onSelectCode: (code: string) => void;
  onCategoryAdded: (updated: ServiceCategoryDefinition[], newCode: string) => void;
}

export function CategoryPicker({
  categories,
  selectedCode,
  onSelectCode,
  onCategoryAdded,
}: CategoryPickerProps) {
  const { language } = useAppLanguage();
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  const [adding, setAdding] = useState(false);
  const [newEn, setNewEn] = useState('');
  const [newHi, setNewHi] = useState('');
  const [saving, setSaving] = useState(false);

  const handleCreate = async () => {
    setSaving(true);
    try {
      const { categories: updated, created } = await addCustomServiceCategory(newEn, newHi);
      onCategoryAdded(updated, created.code);
      setNewEn('');
      setNewHi('');
      setAdding(false);
    } catch (err) {
      Alert.alert(
        'Cannot Add Category',
        err instanceof Error ? err.message : 'Unable to save new category.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 6 }}>
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
          {categories.map((cat) => {
            const active = selectedCode === cat.code;
            const label = language === 'hi' ? cat.label_hi || cat.label_en : cat.label_en;
            return (
              <Pressable
                key={cat.code}
                onPress={() => onSelectCode(cat.code)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && { color: palette.white }]}>
                  {label}
                </Text>
              </Pressable>
            );
          })}

          <Pressable
            onPress={() => setAdding((v) => !v)}
            style={[styles.chip, styles.addChip]}
          >
            <Text style={[styles.chipText, { color: palette.deepBrown }]}>
              {adding ? '× Cancel' : '+ New Category'}
            </Text>
          </Pressable>
        </View>
      </ScrollView>

      {adding && (
        <View style={styles.newBox}>
          <Text style={styles.newTitle}>Add New Service Category</Text>
          <TextInput
            value={newEn}
            onChangeText={setNewEn}
            placeholder="Category Name in English * (e.g. Airbrush Makeup)"
            placeholderTextColor={palette.softTaupe}
            style={styles.newInput}
          />
          <TextInput
            value={newHi}
            onChangeText={setNewHi}
            placeholder="Hindi Name (optional)"
            placeholderTextColor={palette.softTaupe}
            style={[styles.newInput, { marginTop: 8 }]}
          />
          <Pressable
            disabled={saving}
            onPress={handleCreate}
            style={styles.newSaveBtn}
          >
            {saving ? (
              <ActivityIndicator size="small" color={palette.white} />
            ) : (
              <Text style={styles.newSaveText}>Save Category</Text>
            )}
          </Pressable>
        </View>
      )}
    </View>
  );
}

const createStyles = (palette: BrandPalette) =>
  StyleSheet.create({
    chip: {
      borderRadius: 999,
      borderWidth: 1,
      borderColor: palette.borderSubtle,
      paddingHorizontal: 12,
      paddingVertical: 7,
    },
    chipActive: {
      backgroundColor: palette.deepBrown,
      borderColor: palette.deepBrown,
    },
    addChip: {
      borderStyle: 'dashed',
      borderColor: palette.dustyRose,
      backgroundColor: palette.ivorySurface,
    },
    chipText: {
      fontSize: 12,
      fontWeight: '600',
      color: palette.deepBrown,
    },
    newBox: {
      marginTop: 8,
      marginBottom: 4,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: palette.borderSubtle,
      backgroundColor: palette.ivorySurface,
      padding: 12,
    },
    newTitle: {
      fontSize: 12,
      fontWeight: '700',
      color: palette.deepBrown,
      marginBottom: 8,
    },
    newInput: {
      minHeight: 40,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: palette.borderSubtle,
      backgroundColor: palette.white,
      paddingHorizontal: 10,
      fontSize: 13,
      color: palette.deepBrown,
    },
    newSaveBtn: {
      marginTop: 10,
      minHeight: 38,
      borderRadius: 999,
      backgroundColor: palette.deepBrown,
      alignItems: 'center',
      justifyContent: 'center',
    },
    newSaveText: {
      fontSize: 12,
      fontWeight: '700',
      color: palette.white,
    },
  });
