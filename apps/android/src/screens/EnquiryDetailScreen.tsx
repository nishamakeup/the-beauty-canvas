import {
  ALLOWED_ENQUIRY_TRANSITIONS,
  BRAND_PALETTE,
  ENQUIRY_STATUS_META,
} from '@beauty-canvas/shared-constants';
import type { Enquiry, EnquiryStatus, EnquiryStatusHistory } from '@beauty-canvas/shared-types';
import { minutesToTime, timeToMinutes } from '@beauty-canvas/validation';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBadge } from '../components/StatusBadge';
import { useAppLanguage } from '../context/AppLanguageContext';
import {
  confirmEnquiryAppointment,
  fetchEnquiryHistory,
  updateEnquiryStatusOrNotes,
} from '../lib/api';

interface EnquiryDetailScreenProps {
  enquiry: Enquiry;
  onUpdated: (updated: Enquiry) => void;
}

export function EnquiryDetailScreen({ enquiry: initialEnquiry, onUpdated }: EnquiryDetailScreenProps) {
  const { language, t } = useAppLanguage();
  const [enquiry, setEnquiry] = useState<Enquiry>(initialEnquiry);
  const [notes, setNotes] = useState(initialEnquiry.internal_notes ?? '');
  const [history, setHistory] = useState<EnquiryStatusHistory[]>([]);
  const [busy, setBusy] = useState(false);

  const [confirmModalVisible, setConfirmModalVisible] = useState(false);
  const [apptDate, setApptDate] = useState(initialEnquiry.preferred_date);
  const [startTime, setStartTime] = useState(initialEnquiry.preferred_time);
  const [endTime, setEndTime] = useState(() =>
    minutesToTime(timeToMinutes(initialEnquiry.preferred_time || '10:00') + 120)
  );

  const loadHistory = async () => {
    try {
      setHistory(await fetchEnquiryHistory(enquiry.id));
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadHistory();
  }, [enquiry.id]);

  const handleCall = () => {
    Linking.openURL(`tel:${enquiry.phone}`);
  };

  const handleWhatsApp = () => {
    const digits = enquiry.phone.replace(/\D/g, '');
    const msg = encodeURIComponent(
      `Hello ${enquiry.customer_name}, this is Nisha Sharma from THE BEAUTY CANVAS regarding your booking enquiry (${enquiry.enquiry_code}) for ${enquiry.service_name_snapshot}.`
    );
    Linking.openURL(`https://wa.me/${digits}?text=${msg}`);
  };

  const handleSaveNotes = async () => {
    setBusy(true);
    try {
      const res = await updateEnquiryStatusOrNotes({
        enquiry_id: enquiry.id,
        internal_notes: notes,
      });
      setEnquiry(res.enquiry);
      onUpdated(res.enquiry);
      Alert.alert('Saved', 'Internal notes updated.');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to save notes.');
    } finally {
      setBusy(false);
    }
  };

  const handleStatusChange = async (nextStatus: EnquiryStatus) => {
    if (nextStatus === 'CONFIRMED') {
      setConfirmModalVisible(true);
      return;
    }
    setBusy(true);
    try {
      const res = await updateEnquiryStatusOrNotes({
        enquiry_id: enquiry.id,
        new_status: nextStatus,
        internal_notes: notes,
      });
      setEnquiry(res.enquiry);
      onUpdated(res.enquiry);
      await loadHistory();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setBusy(false);
    }
  };

  const submitConfirmation = async (overrideConflict: boolean) => {
    setBusy(true);
    try {
      const res = await confirmEnquiryAppointment({
        enquiry_id: enquiry.id,
        appointment_date: apptDate,
        start_time: startTime,
        end_time: endTime,
        notes,
        override_conflict: overrideConflict,
      });

      if (res.result === 'CONFLICT') {
        setBusy(false);
        Alert.alert(
          'Schedule Conflict',
          `${t.android.enquiries.conflictWarning}\n\nDetails: ${JSON.stringify(res.conflict_detail ?? {})}`,
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: t.android.enquiries.overrideConfirm,
              style: 'destructive',
              onPress: () => submitConfirmation(true),
            },
          ]
        );
        return;
      }

      if (res.enquiry) {
        setEnquiry(res.enquiry);
        onUpdated(res.enquiry);
      }
      setConfirmModalVisible(false);
      await loadHistory();
      Alert.alert('Confirmed', 'Appointment confirmed and synced.');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to confirm appointment.');
    } finally {
      setBusy(false);
    }
  };

  const allowedTransitions = ALLOWED_ENQUIRY_TRANSITIONS[enquiry.status] ?? [];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.code}>{enquiry.enquiry_code}</Text>
          <StatusBadge status={enquiry.status} />
        </View>
        <Text style={styles.name}>{enquiry.customer_name}</Text>
        <Text style={styles.service}>{enquiry.service_name_snapshot}</Text>

        <View style={styles.contactBtns}>
          <Pressable onPress={handleWhatsApp} style={styles.contactBtn}>
            <Ionicons name="logo-whatsapp" size={16} color={BRAND_PALETTE.white} />
            <Text style={styles.contactBtnText}>{t.android.enquiries.openWhatsApp}</Text>
          </Pressable>
          <Pressable onPress={handleCall} style={[styles.contactBtn, styles.callBtn]}>
            <Ionicons name="call-outline" size={16} color={BRAND_PALETTE.deepBrown} />
            <Text style={[styles.contactBtnText, { color: BRAND_PALETTE.deepBrown }]}>
              {t.android.enquiries.callCustomer}
            </Text>
          </Pressable>
        </View>

        <View style={styles.detailGrid}>
          <DetailRow label="Phone" value={enquiry.phone} />
          <DetailRow label="Email" value={enquiry.email || 'Not provided'} />
          <DetailRow label="Preferred Date" value={enquiry.preferred_date} />
          <DetailRow label="Preferred Time" value={enquiry.preferred_time} />
          <DetailRow label="Event Date" value={enquiry.event_date || 'Same as preferred date'} />
          <DetailRow label="Location / Venue" value={enquiry.event_location} />
          <DetailRow label="Preferred Channel" value={enquiry.preferred_communication} />
          <DetailRow label="Submitted At" value={new Date(enquiry.created_at).toLocaleString()} />
          <DetailRow
            label="Requirements"
            value={enquiry.additional_requirements || 'None specified'}
          />
        </View>
      </View>

      {/* Internal Notes */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>{t.android.enquiries.internalNotes}</Text>
        <TextInput
          value={notes}
          onChangeText={setNotes}
          multiline
          numberOfLines={4}
          placeholder="Add quotation details, skin notes, travel fee or follow-up reminders..."
          placeholderTextColor={BRAND_PALETTE.softTaupe}
          style={styles.notesInput}
        />
        <Pressable onPress={handleSaveNotes} disabled={busy} style={styles.secondaryBtn}>
          <Text style={styles.secondaryBtnText}>{t.android.enquiries.saveNotes}</Text>
        </Pressable>
      </View>

      {/* Actions & Status Transitions */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Workflow Actions</Text>
        {busy ? <ActivityIndicator color={BRAND_PALETTE.deepBrown} style={{ marginVertical: 10 }} /> : null}

        <View style={styles.actionStack}>
          {allowedTransitions.map((nextSt) => {
            const isConfirm = nextSt === 'CONFIRMED';
            const isCancel = nextSt === 'CANCELLED';
            const meta = ENQUIRY_STATUS_META[nextSt];
            return (
              <Pressable
                key={nextSt}
                disabled={busy}
                onPress={() => handleStatusChange(nextSt)}
                style={[
                  styles.statusBtn,
                  isConfirm && styles.confirmBtn,
                  isCancel && styles.cancelBtn,
                ]}
              >
                <Text
                  style={[
                    styles.statusBtnText,
                    (isConfirm || isCancel) && { color: BRAND_PALETTE.white },
                  ]}
                >
                  {isConfirm
                    ? t.android.enquiries.confirmAppointment
                    : isCancel
                      ? t.android.enquiries.cancelEnquiry
                      : `Mark as ${language === 'hi' ? meta.labelHi : meta.labelEn}`}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Status History */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>{t.android.enquiries.statusHistory}</Text>
        {history.length === 0 ? (
          <Text style={styles.mutedText}>No transitions recorded yet.</Text>
        ) : (
          history.map((h) => (
            <View key={h.id} style={styles.historyItem}>
              <Text style={styles.historyTitle}>
                {h.previous_status ? `${h.previous_status} → ${h.new_status}` : h.new_status}
              </Text>
              <Text style={styles.historyMeta}>
                {h.changed_by_source} • {new Date(h.created_at).toLocaleString()}
              </Text>
              {h.note ? <Text style={styles.historyNote}>{h.note}</Text> : null}
            </View>
          ))
        )}
      </View>

      {/* Confirm Appointment Modal */}
      <Modal visible={confirmModalVisible} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{t.android.enquiries.confirmAppointment}</Text>
            <Text style={styles.label}>Appointment Date (YYYY-MM-DD)</Text>
            <TextInput
              value={apptDate}
              onChangeText={setApptDate}
              style={styles.modalInput}
              placeholder="2026-12-20"
            />
            <Text style={styles.label}>Start Time (HH:MM)</Text>
            <TextInput
              value={startTime}
              onChangeText={setStartTime}
              style={styles.modalInput}
              placeholder="10:00"
            />
            <Text style={styles.label}>End Time (HH:MM)</Text>
            <TextInput
              value={endTime}
              onChangeText={setEndTime}
              style={styles.modalInput}
              placeholder="12:00"
            />
            <View style={styles.modalActions}>
              <Pressable
                onPress={() => setConfirmModalVisible(false)}
                style={styles.secondaryBtn}
              >
                <Text style={styles.secondaryBtnText}>Close</Text>
              </Pressable>
              <Pressable
                disabled={busy}
                onPress={() => submitConfirmation(false)}
                style={styles.confirmModalBtn}
              >
                <Text style={{ color: BRAND_PALETTE.white, fontWeight: '700' }}>
                  {busy ? 'Confirming...' : 'Confirm Slot'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BRAND_PALETTE.warmIvory },
  content: { padding: 16, paddingBottom: 40 },
  card: {
    marginBottom: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: BRAND_PALETTE.borderSubtle,
    backgroundColor: BRAND_PALETTE.white,
    padding: 16,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  code: { fontSize: 12, fontWeight: '700', color: BRAND_PALETTE.softTaupe },
  name: { marginTop: 8, fontSize: 22, fontWeight: '700', color: BRAND_PALETTE.deepBrown },
  service: { marginTop: 2, fontSize: 14, fontWeight: '600', color: BRAND_PALETTE.dustyRose },
  contactBtns: { flexDirection: 'row', gap: 10, marginTop: 14, marginBottom: 14 },
  contactBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 999,
    backgroundColor: '#256D4B',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  callBtn: {
    backgroundColor: BRAND_PALETTE.champagneBeige,
  },
  contactBtnText: { color: BRAND_PALETTE.white, fontSize: 13, fontWeight: '700' },
  detailGrid: { borderTopWidth: 1, borderTopColor: BRAND_PALETTE.borderSubtle, paddingTop: 12, gap: 10 },
  detailRow: {},
  detailLabel: { fontSize: 11, fontWeight: '700', color: BRAND_PALETTE.softTaupe, textTransform: 'uppercase' },
  detailValue: { marginTop: 2, fontSize: 14, color: BRAND_PALETTE.deepBrown },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: BRAND_PALETTE.deepBrown, marginBottom: 10 },
  notesInput: {
    minHeight: 90,
    textAlignVertical: 'top',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BRAND_PALETTE.borderSubtle,
    backgroundColor: BRAND_PALETTE.ivorySurface,
    padding: 12,
    fontSize: 14,
    color: BRAND_PALETTE.deepBrown,
  },
  secondaryBtn: {
    marginTop: 10,
    minHeight: 42,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: BRAND_PALETTE.deepBrown,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  secondaryBtnText: { fontSize: 13, fontWeight: '700', color: BRAND_PALETTE.deepBrown },
  actionStack: { gap: 10 },
  statusBtn: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BRAND_PALETTE.borderSubtle,
    backgroundColor: BRAND_PALETTE.ivorySurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtn: {
    backgroundColor: BRAND_PALETTE.success,
    borderColor: BRAND_PALETTE.success,
  },
  cancelBtn: {
    backgroundColor: BRAND_PALETTE.error,
    borderColor: BRAND_PALETTE.error,
  },
  statusBtnText: { fontSize: 14, fontWeight: '700', color: BRAND_PALETTE.deepBrown },
  historyItem: {
    borderLeftWidth: 2,
    borderLeftColor: BRAND_PALETTE.dustyRose,
    paddingLeft: 10,
    marginBottom: 10,
  },
  historyTitle: { fontSize: 13, fontWeight: '700', color: BRAND_PALETTE.deepBrown },
  historyMeta: { fontSize: 11, color: BRAND_PALETTE.softTaupe, marginTop: 2 },
  historyNote: { fontSize: 12, color: BRAND_PALETTE.deepBrownMuted, marginTop: 3 },
  mutedText: { fontSize: 13, color: BRAND_PALETTE.deepBrownMuted },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(73, 59, 54, 0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: BRAND_PALETTE.white,
    borderRadius: 20,
    padding: 20,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: BRAND_PALETTE.deepBrown, marginBottom: 14 },
  label: { fontSize: 12, fontWeight: '700', color: BRAND_PALETTE.deepBrownMuted, marginTop: 10, marginBottom: 4 },
  modalInput: {
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: BRAND_PALETTE.borderSubtle,
    backgroundColor: BRAND_PALETTE.ivorySurface,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 18,
  },
  confirmModalBtn: {
    marginTop: 10,
    minHeight: 42,
    borderRadius: 999,
    backgroundColor: BRAND_PALETTE.deepBrown,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
