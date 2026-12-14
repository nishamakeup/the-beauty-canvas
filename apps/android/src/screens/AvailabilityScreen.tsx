import { BRAND_PALETTE } from '@beauty-canvas/shared-constants';
import type { AvailabilitySlot, AvailabilityType } from '@beauty-canvas/shared-types';
import { validateAvailabilitySlotInput } from '@beauty-canvas/validation';
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAppLanguage } from '../context/AppLanguageContext';
import {
  createAvailabilitySlot,
  deleteAvailabilitySlot,
  fetchAvailabilitySlots,
  updateAvailabilitySlot,
} from '../lib/api';

export function AvailabilityScreen({ initialDate }: { initialDate?: string }) {
  const { t } = useAppLanguage();
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [slotDate, setSlotDate] = useState(
    initialDate || new Date().toISOString().slice(0, 10)
  );
  const [slotType, setSlotType] = useState<AvailabilityType>('AVAILABLE');
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('12:00');
  const [reason, setReason] = useState('');

  const loadSlots = useCallback(async () => {
    try {
      setSlots(await fetchAvailabilitySlots());
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadSlots();
  }, [loadSlots]);

  const handleSaveSlot = async () => {
    const check = validateAvailabilitySlotInput({
      slot_date: slotDate,
      start_time: startTime,
      end_time: endTime,
      slot_type: slotType,
      reason,
    });
    if (!check.valid || !check.data) {
      Alert.alert('Validation Error', check.issues[0]?.message || 'Check date/time inputs.');
      return;
    }

    try {
      if (editingId) {
        await updateAvailabilitySlot(editingId, check.data);
        setEditingId(null);
        Alert.alert('Updated', 'Availability slot updated.');
      } else {
        await createAvailabilitySlot(check.data);
        Alert.alert('Saved', 'Availability updated.');
      }
      setReason('');
      await loadSlots();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to save slot.');
    }
  };

  const handleStartEdit = (slot: AvailabilitySlot) => {
    setEditingId(slot.id);
    setSlotDate(slot.slot_date);
    setSlotType(slot.slot_type);
    setStartTime(slot.start_time.slice(0, 5));
    setEndTime(slot.end_time.slice(0, 5));
    setReason(slot.reason ?? '');
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setReason('');
  };

  const handleBlockFullDay = async () => {
    try {
      await createAvailabilitySlot({
        slot_date: slotDate,
        start_time: '00:00',
        end_time: '23:59',
        slot_type: 'BLOCKED',
        reason: reason || 'Unavailable all day',
      });
      setReason('');
      await loadSlots();
      Alert.alert('Blocked', `${slotDate} marked unavailable for the full day.`);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to block date.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteAvailabilitySlot(id);
      await loadSlots();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to remove slot.');
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <Text style={styles.title}>{t.android.availability.title}</Text>

        <View style={styles.typeRow}>
          {(['AVAILABLE', 'BLOCKED'] as AvailabilityType[]).map((tp) => (
            <Pressable
              key={tp}
              onPress={() => setSlotType(tp)}
              style={[styles.typeBtn, slotType === tp && styles.typeBtnActive]}
            >
              <Text style={[styles.typeText, slotType === tp && { color: BRAND_PALETTE.white }]}>
                {tp === 'AVAILABLE' ? t.android.availability.addAvailable : t.android.availability.blockSlot}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Date (YYYY-MM-DD)</Text>
        <TextInput value={slotDate} onChangeText={setSlotDate} style={styles.input} />

        <View style={styles.rowGap}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Start (HH:MM)</Text>
            <TextInput value={startTime} onChangeText={setStartTime} style={styles.input} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>End (HH:MM)</Text>
            <TextInput value={endTime} onChangeText={setEndTime} style={styles.input} />
          </View>
        </View>

        <Text style={styles.label}>Note / Reason (Optional)</Text>
        <TextInput
          value={reason}
          onChangeText={setReason}
          placeholder="e.g., Bridal booking / Personal off"
          style={styles.input}
        />

        <Pressable onPress={handleSaveSlot} style={styles.primaryBtn}>
          <Text style={styles.primaryBtnText}>
            {editingId ? 'Update Time Slot' : 'Save Time Slot'}
          </Text>
        </Pressable>

        {editingId ? (
          <Pressable onPress={handleCancelEdit} style={styles.cancelEditBtn}>
            <Text style={styles.cancelEditText}>Cancel Editing</Text>
          </Pressable>
        ) : null}

        <Pressable onPress={handleBlockFullDay} style={styles.secondaryBtn}>
          <Text style={styles.secondaryBtnText}>
            Mark {slotDate} Full Day Unavailable
          </Text>
        </Pressable>
      </View>

      <Text style={styles.sectionTitle}>Configured Availability & Blocked Windows</Text>
      {slots.map((s) => (
        <View key={s.id} style={styles.slotRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.slotDate}>
              {s.slot_date} • {s.start_time.slice(0, 5)} – {s.end_time.slice(0, 5)}
            </Text>
            <Text
              style={{
                fontSize: 12,
                fontWeight: '700',
                color: s.slot_type === 'BLOCKED' ? BRAND_PALETTE.error : BRAND_PALETTE.success,
              }}
            >
              {s.slot_type}
              {s.reason ? ` — ${s.reason}` : ''}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Pressable onPress={() => handleStartEdit(s)} style={styles.editBtn}>
              <Text style={styles.editText}>Edit</Text>
            </Pressable>
            <Pressable onPress={() => handleDelete(s.id)} style={styles.removeBtn}>
              <Text style={styles.removeText}>Remove</Text>
            </Pressable>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BRAND_PALETTE.warmIvory },
  content: { padding: 16, paddingBottom: 36 },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: BRAND_PALETTE.borderSubtle,
    backgroundColor: BRAND_PALETTE.white,
    padding: 16,
  },
  title: { fontSize: 18, fontWeight: '700', color: BRAND_PALETTE.deepBrown, marginBottom: 12 },
  typeRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  typeBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: BRAND_PALETTE.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeBtnActive: { backgroundColor: BRAND_PALETTE.deepBrown, borderColor: BRAND_PALETTE.deepBrown },
  typeText: { fontSize: 12, fontWeight: '700', color: BRAND_PALETTE.deepBrown },
  label: { fontSize: 12, fontWeight: '700', color: BRAND_PALETTE.deepBrownMuted, marginTop: 10, marginBottom: 4 },
  input: {
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: BRAND_PALETTE.borderSubtle,
    backgroundColor: BRAND_PALETTE.ivorySurface,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  rowGap: { flexDirection: 'row', gap: 10 },
  primaryBtn: {
    marginTop: 16,
    minHeight: 46,
    borderRadius: 999,
    backgroundColor: BRAND_PALETTE.deepBrown,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: BRAND_PALETTE.white, fontSize: 14, fontWeight: '700' },
  secondaryBtn: {
    marginTop: 10,
    minHeight: 44,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: BRAND_PALETTE.error,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { color: BRAND_PALETTE.error, fontSize: 13, fontWeight: '700' },
  sectionTitle: { marginTop: 20, marginBottom: 10, fontSize: 15, fontWeight: '700', color: BRAND_PALETTE.deepBrown },
  slotRow: {
    marginBottom: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BRAND_PALETTE.borderSubtle,
    backgroundColor: BRAND_PALETTE.white,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  slotDate: { fontSize: 14, fontWeight: '700', color: BRAND_PALETTE.deepBrown },
  editBtn: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: BRAND_PALETTE.borderSubtle,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  editText: { fontSize: 12, fontWeight: '700', color: BRAND_PALETTE.deepBrown },
  cancelEditBtn: {
    marginTop: 8,
    alignItems: 'center',
    paddingVertical: 6,
  },
  cancelEditText: { fontSize: 12, fontWeight: '600', color: BRAND_PALETTE.deepBrownMuted },
  removeBtn: {
    borderRadius: 999,
    backgroundColor: BRAND_PALETTE.errorBg,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  removeText: { fontSize: 12, fontWeight: '700', color: BRAND_PALETTE.error },
});
