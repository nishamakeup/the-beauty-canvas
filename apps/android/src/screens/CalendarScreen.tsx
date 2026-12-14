import type { BrandPalette } from '@beauty-canvas/shared-constants';
import type { Appointment, AvailabilitySlot } from '@beauty-canvas/shared-types';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBadge } from '../components/StatusBadge';
import { useAppTheme } from '../context/AppThemeContext';
import {
  fetchAllAppointments,
  fetchAvailabilitySlots,
  rescheduleAppointment,
  updateAppointmentStatus,
} from '../lib/api';
import { supabase } from '../lib/supabase';

interface CalendarScreenProps {
  onOpenAvailability: (selectedDate: string) => void;
}

type CalendarViewMode = 'MONTH' | 'WEEK' | 'DAY';

export function CalendarScreen({ onOpenAvailability }: CalendarScreenProps) {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const [mode, setMode] = useState<CalendarViewMode>('MONTH');
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [cursorMonth, setCursorMonth] = useState(() => new Date());
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [availability, setAvailability] = useState<AvailabilitySlot[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const [activeAppt, setActiveAppt] = useState<Appointment | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleStart, setRescheduleStart] = useState('');
  const [rescheduleEnd, setRescheduleEnd] = useState('');

  const loadSchedule = useCallback(async () => {
    setRefreshing(true);
    try {
      const [appts, slots] = await Promise.all([
        fetchAllAppointments(),
        fetchAvailabilitySlots(),
      ]);
      setAppointments(appts);
      setAvailability(slots);
    } catch {
      // ignore
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadSchedule();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    try {
      channel = supabase
        .channel('calendar-realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'appointments' }, loadSchedule)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'availability' }, loadSchedule)
        .subscribe();
    } catch {
      // Realtime optional fallback
    }
    return () => {
      if (channel) {
        supabase.removeChannel(channel).catch(() => undefined);
      }
    };
  }, [loadSchedule]);

  const monthDays = useMemo(() => {
    const year = cursorMonth.getFullYear();
    const month = cursorMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ iso: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < startOffset; i++) cells.push({ iso: null, dayNum: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ iso, dayNum: d });
    }
    return cells;
  }, [cursorMonth]);

  const weekDates = useMemo(() => {
    const base = new Date(`${selectedDate}T00:00:00`);
    const dayOfWeek = base.getDay();
    const dates: string[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(base);
      d.setDate(base.getDate() - dayOfWeek + i);
      dates.push(d.toISOString().slice(0, 10));
    }
    return dates;
  }, [selectedDate]);

  const visibleAppointments = useMemo(() => {
    if (mode === 'WEEK') {
      return appointments.filter((a) => weekDates.includes(a.appointment_date));
    }
    return appointments.filter((a) => a.appointment_date === selectedDate);
  }, [appointments, mode, selectedDate, weekDates]);

  const dayAvailability = useMemo(
    () => availability.filter((s) => s.slot_date === selectedDate),
    [availability, selectedDate]
  );

  const openAppointmentDetail = (appt: Appointment) => {
    setActiveAppt(appt);
    setRescheduleDate(appt.appointment_date);
    setRescheduleStart(appt.start_time);
    setRescheduleEnd(appt.end_time);
  };

  const handleReschedule = async () => {
    if (!activeAppt) return;
    try {
      await rescheduleAppointment({
        enquiry_id: activeAppt.enquiry_id,
        appointment_id: activeAppt.id,
        appointment_date: rescheduleDate,
        start_time: rescheduleStart,
        end_time: rescheduleEnd,
      });
      setActiveAppt(null);
      await loadSchedule();
      Alert.alert('Rescheduled', 'Appointment rescheduled and customer notified.');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to reschedule.');
    }
  };

  const handleApptStatus = async (status: 'COMPLETED' | 'CANCELLED') => {
    if (!activeAppt) return;
    try {
      await updateAppointmentStatus(activeAppt.id, activeAppt.enquiry_id, status);
      setActiveAppt(null);
      await loadSchedule();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to update status.');
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadSchedule} />}
    >
      {/* View Switcher */}
      <View style={styles.modeRow}>
        {(['MONTH', 'WEEK', 'DAY'] as CalendarViewMode[]).map((m) => (
          <Pressable
            key={m}
            onPress={() => setMode(m)}
            style={[styles.modeBtn, mode === m && styles.modeBtnActive]}
          >
            <Text style={[styles.modeText, mode === m && styles.modeTextActive]}>{m}</Text>
          </Pressable>
        ))}
      </View>

      {/* Monthly Grid */}
      {mode === 'MONTH' && (
        <View style={styles.calendarCard}>
          <View style={styles.monthHeader}>
            <Pressable
              onPress={() =>
                setCursorMonth((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))
              }
              style={styles.navBtn}
            >
              <Text style={styles.navBtnText}>‹</Text>
            </Pressable>
            <Text style={styles.monthTitle}>
              {cursorMonth.toLocaleString('en-US', { month: 'long', year: 'numeric' })}
            </Text>
            <Pressable
              onPress={() =>
                setCursorMonth((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))
              }
              style={styles.navBtn}
            >
              <Text style={styles.navBtnText}>›</Text>
            </Pressable>
          </View>

          <View style={styles.weekLabels}>
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((l, idx) => (
              <Text key={idx} style={styles.weekLabel}>
                {l}
              </Text>
            ))}
          </View>

          <View style={styles.grid}>
            {monthDays.map((cell, idx) => {
              if (!cell.iso) return <View key={`blank-${idx}`} style={styles.dayCell} />;
              const isSelected = cell.iso === selectedDate;
              const hasAppt = appointments.some(
                (a) => a.appointment_date === cell.iso && a.status !== 'CANCELLED'
              );
              const hasBlock = availability.some(
                (s) => s.slot_date === cell.iso && s.slot_type === 'BLOCKED'
              );
              return (
                <Pressable
                  key={cell.iso}
                  onPress={() => setSelectedDate(cell.iso!)}
                  style={[styles.dayCell, isSelected && styles.dayCellSelected]}
                >
                  <Text style={[styles.dayNum, isSelected && { color: palette.white }]}>
                    {cell.dayNum}
                  </Text>
                  <View style={styles.dotRow}>
                    {hasAppt ? <View style={[styles.dot, { backgroundColor: palette.success }]} /> : null}
                    {hasBlock ? <View style={[styles.dot, { backgroundColor: palette.error }]} /> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      {/* Weekly Strip */}
      {mode === 'WEEK' && (
        <View style={styles.weekStrip}>
          {weekDates.map((iso) => {
            const active = iso === selectedDate;
            return (
              <Pressable
                key={iso}
                onPress={() => setSelectedDate(iso)}
                style={[styles.weekCell, active && styles.dayCellSelected]}
              >
                <Text style={[styles.weekCellText, active && { color: palette.white }]}>
                  {iso.slice(8)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {/* Daily Stepper */}
      {mode === 'DAY' && (
        <View style={styles.calendarCard}>
          <View style={[styles.monthHeader, { marginBottom: 0 }]}>
            <Pressable
              onPress={() => {
                const d = new Date(`${selectedDate}T00:00:00`);
                d.setDate(d.getDate() - 1);
                setSelectedDate(d.toISOString().slice(0, 10));
              }}
              style={styles.navBtn}
            >
              <Text style={styles.navBtnText}>‹</Text>
            </Pressable>
            <Text style={styles.monthTitle}>{selectedDate}</Text>
            <Pressable
              onPress={() => {
                const d = new Date(`${selectedDate}T00:00:00`);
                d.setDate(d.getDate() + 1);
                setSelectedDate(d.toISOString().slice(0, 10));
              }}
              style={styles.navBtn}
            >
              <Text style={styles.navBtnText}>›</Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* Selected Date Header + Availability Button */}
      <View style={styles.dateBar}>
        <Text style={styles.dateHeading}>Schedule • {selectedDate}</Text>
        <Pressable
          onPress={() => onOpenAvailability(selectedDate)}
          style={styles.availBtn}
        >
          <Text style={styles.availBtnText}>Manage Availability</Text>
        </Pressable>
      </View>

      {/* Availability Summary for Selected Date */}
      {dayAvailability.length > 0 && (
        <View style={styles.slotsBox}>
          {dayAvailability.map((slot) => (
            <View
              key={slot.id}
              style={[
                styles.slotPill,
                {
                  backgroundColor:
                    slot.slot_type === 'BLOCKED'
                      ? palette.errorBg
                      : palette.successBg,
                },
              ]}
            >
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '600',
                  color:
                    slot.slot_type === 'BLOCKED' ? palette.error : palette.success,
                }}
              >
                {slot.slot_type}: {slot.start_time} - {slot.end_time}
                {slot.reason ? ` (${slot.reason})` : ''}
              </Text>
            </View>
          ))}
        </View>
      )}

      {/* Appointments List */}
      {visibleAppointments.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>No confirmed appointments in this view.</Text>
        </View>
      ) : (
        visibleAppointments.map((appt) => (
          <Pressable
            key={appt.id}
            onPress={() => openAppointmentDetail(appt)}
            style={styles.apptCard}
          >
            <View style={styles.rowBetween}>
              <Text style={styles.apptTime}>
                {appt.appointment_date} • {appt.start_time} – {appt.end_time}
              </Text>
              <StatusBadge status={appt.status} kind="appointment" />
            </View>
            <Text style={styles.apptCustomer}>{appt.customer_name}</Text>
            <Text style={styles.apptService}>{appt.service_name}</Text>
            <Text style={styles.apptLoc}>{appt.event_location}</Text>
          </Pressable>
        ))
      )}

      {/* Appointment Detail / Reschedule Modal */}
      <Modal visible={Boolean(activeAppt)} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>
                {activeAppt?.customer_name} • {activeAppt?.service_name}
              </Text>
              <Text style={styles.modalSub}>{activeAppt?.event_location}</Text>
              {activeAppt?.phone ? (
                <Pressable
                  onPress={() => Linking.openURL(`tel:${activeAppt.phone}`)}
                  style={{ marginBottom: 6 }}
                >
                  <Text style={{ fontSize: 13, fontWeight: '700', color: palette.dustyRose }}>
                    Call Customer: {activeAppt.phone}
                  </Text>
                </Pressable>
              ) : null}
              {activeAppt?.email ? (
                <Text style={styles.modalSub}>Email: {activeAppt.email}</Text>
              ) : null}
              {activeAppt?.notes ? (
                <Text style={styles.modalSub}>Notes: {activeAppt.notes}</Text>
              ) : null}

              <Text style={styles.label}>Date (YYYY-MM-DD)</Text>
              <TextInput
                value={rescheduleDate}
                onChangeText={setRescheduleDate}
                placeholderTextColor={palette.softTaupe}
                style={styles.modalInput}
              />
              <Text style={styles.label}>Start Time (HH:MM)</Text>
              <TextInput
                value={rescheduleStart}
                onChangeText={setRescheduleStart}
                placeholderTextColor={palette.softTaupe}
                style={styles.modalInput}
              />
              <Text style={styles.label}>End Time (HH:MM)</Text>
              <TextInput
                value={rescheduleEnd}
                onChangeText={setRescheduleEnd}
                placeholderTextColor={palette.softTaupe}
                style={styles.modalInput}
              />

              <View style={styles.modalBtns}>
                <Pressable onPress={handleReschedule} style={styles.primaryBtn}>
                  <Text style={styles.primaryBtnText}>Save Reschedule</Text>
                </Pressable>
                <Pressable
                  onPress={() => handleApptStatus('COMPLETED')}
                  style={[styles.primaryBtn, { backgroundColor: palette.success }]}
                >
                  <Text style={styles.primaryBtnText}>Mark Completed</Text>
                </Pressable>
                <Pressable
                  onPress={() => handleApptStatus('CANCELLED')}
                  style={[styles.primaryBtn, { backgroundColor: palette.error }]}
                >
                  <Text style={styles.primaryBtnText}>Cancel Appointment</Text>
                </Pressable>
                <Pressable onPress={() => setActiveAppt(null)} style={styles.closeBtn}>
                  <Text style={styles.closeBtnText}>Close</Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </ScrollView>
  );
}

const createStyles = (palette: BrandPalette) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: palette.warmIvory },
    content: { padding: 16, paddingBottom: 36 },
    modeRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
    modeBtn: {
      flex: 1,
      minHeight: 38,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: palette.borderSubtle,
      backgroundColor: palette.white,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modeBtnActive: { backgroundColor: palette.deepBrown, borderColor: palette.deepBrown },
    modeText: { fontSize: 12, fontWeight: '700', color: palette.deepBrown },
    modeTextActive: { color: palette.white },
    calendarCard: {
      borderRadius: 18,
      borderWidth: 1,
      borderColor: palette.borderSubtle,
      backgroundColor: palette.white,
      padding: 14,
    },
    monthHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 10,
    },
    navBtn: { padding: 8 },
    navBtnText: { fontSize: 22, fontWeight: '700', color: palette.deepBrown },
    monthTitle: { fontSize: 16, fontWeight: '700', color: palette.deepBrown },
    weekLabels: { flexDirection: 'row', marginBottom: 6 },
    weekLabel: {
      width: '14.28%',
      textAlign: 'center',
      fontSize: 11,
      fontWeight: '700',
      color: palette.softTaupe,
    },
    grid: { flexDirection: 'row', flexWrap: 'wrap' },
    dayCell: {
      width: '14.28%',
      aspectRatio: 1,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 10,
    },
    dayCellSelected: { backgroundColor: palette.deepBrown },
    dayNum: { fontSize: 13, fontWeight: '600', color: palette.deepBrown },
    dotRow: { flexDirection: 'row', gap: 3, marginTop: 2 },
    dot: { width: 5, height: 5, borderRadius: 3 },
    weekStrip: {
      flexDirection: 'row',
      gap: 6,
      backgroundColor: palette.white,
      padding: 10,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: palette.borderSubtle,
    },
    weekCell: {
      flex: 1,
      minHeight: 44,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    weekCellText: { fontSize: 14, fontWeight: '700', color: palette.deepBrown },
    dateBar: {
      marginTop: 18,
      marginBottom: 10,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    dateHeading: { fontSize: 15, fontWeight: '700', color: palette.deepBrown },
    availBtn: {
      borderRadius: 999,
      backgroundColor: palette.champagneBeige,
      paddingHorizontal: 14,
      paddingVertical: 8,
    },
    availBtnText: { fontSize: 12, fontWeight: '700', color: palette.deepBrown },
    slotsBox: { gap: 6, marginBottom: 12 },
    slotPill: { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
    emptyCard: {
      borderRadius: 16,
      borderWidth: 1,
      borderColor: palette.borderSubtle,
      backgroundColor: palette.white,
      padding: 24,
      alignItems: 'center',
    },
    emptyText: { fontSize: 13, color: palette.deepBrownMuted },
    apptCard: {
      marginBottom: 10,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: palette.borderSubtle,
      backgroundColor: palette.white,
      padding: 14,
    },
    rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    apptTime: { fontSize: 12, fontWeight: '700', color: palette.dustyRose },
    apptCustomer: { marginTop: 4, fontSize: 16, fontWeight: '700', color: palette.deepBrown },
    apptService: { fontSize: 13, fontWeight: '600', color: palette.deepBrownMuted },
    apptLoc: { marginTop: 4, fontSize: 12, color: palette.softTaupe },
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(22,17,15,0.65)',
      justifyContent: 'center',
      padding: 20,
    },
    modalCard: { backgroundColor: palette.white, borderRadius: 20, padding: 20 },
    modalTitle: { fontSize: 17, fontWeight: '700', color: palette.deepBrown },
    modalSub: { fontSize: 12, color: palette.deepBrownMuted, marginBottom: 10 },
    label: { fontSize: 12, fontWeight: '700', color: palette.deepBrownMuted, marginTop: 10, marginBottom: 4 },
    modalInput: {
      minHeight: 42,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: palette.borderSubtle,
      backgroundColor: palette.ivorySurface,
      paddingHorizontal: 12,
      color: palette.deepBrown,
    },
    modalBtns: { marginTop: 16, gap: 8 },
    primaryBtn: {
      minHeight: 44,
      borderRadius: 999,
      backgroundColor: palette.deepBrown,
      alignItems: 'center',
      justifyContent: 'center',
    },
    primaryBtnText: { color: palette.white, fontSize: 13, fontWeight: '700' },
    closeBtn: { alignItems: 'center', paddingVertical: 10 },
    closeBtnText: { fontSize: 13, fontWeight: '600', color: palette.deepBrownMuted },
  });
