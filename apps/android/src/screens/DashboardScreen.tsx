import { BRAND_PALETTE } from '@beauty-canvas/shared-constants';
import type { Appointment, Enquiry } from '@beauty-canvas/shared-types';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandHeader } from '../components/BrandHeader';
import { StatusBadge } from '../components/StatusBadge';
import { useAppLanguage } from '../context/AppLanguageContext';
import { useAuth } from '../context/AuthContext';
import { fetchAllAppointments, fetchAllEnquiries } from '../lib/api';
import { supabase } from '../lib/supabase';

interface DashboardScreenProps {
  onNavigateTab: (tab: 'Enquiries' | 'Calendar' | 'Portfolio' | 'Services', filter?: string) => void;
  onOpenAvailability: () => void;
  onOpenEnquiry: (enquiry: Enquiry) => void;
}

export function DashboardScreen({
  onNavigateTab,
  onOpenAvailability,
  onOpenEnquiry,
}: DashboardScreenProps) {
  const { t } = useAppLanguage();
  const { pushNotice } = useAuth();
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    setRefreshing(true);
    try {
      const [enqData, apptData] = await Promise.all([
        fetchAllEnquiries(),
        fetchAllAppointments(),
      ]);
      setEnquiries(enqData);
      setAppointments(apptData);
    } catch {
      // Handled gracefully
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;
    try {
      channel = supabase
        .channel('dashboard-realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'enquiries' }, loadData)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'appointments' }, loadData)
        .subscribe();
    } catch {
      // Realtime optional fallback
    }

    return () => {
      if (channel) {
        supabase.removeChannel(channel).catch(() => undefined);
      }
    };
  }, [loadData]);

  const todayIso = new Date().toISOString().slice(0, 10);
  const totalEnquiries = enquiries.length;
  const newEnquiries = enquiries.filter((e) => e.status === 'NEW').length;
  const pendingEnquiries = enquiries.filter((e) =>
    ['NEW', 'CONTACTED', 'QUOTATION_SENT', 'AWAITING_CONFIRMATION'].includes(e.status)
  ).length;
  const confirmedAppts = appointments.filter((a) =>
    ['CONFIRMED', 'RESCHEDULED'].includes(a.status)
  ).length;
  const upcomingAppts = appointments.filter(
    (a) => ['CONFIRMED', 'RESCHEDULED'].includes(a.status) && a.appointment_date >= todayIso
  ).length;
  const completedAppts = appointments.filter((a) => a.status === 'COMPLETED').length;

  const metrics = [
    { label: t.android.dashboard.totalEnquiries, value: totalEnquiries, accent: BRAND_PALETTE.deepBrown },
    { label: t.android.dashboard.newEnquiries, value: newEnquiries, accent: BRAND_PALETTE.warning },
    { label: t.android.dashboard.pendingEnquiries, value: pendingEnquiries, accent: BRAND_PALETTE.info },
    { label: t.android.dashboard.confirmedAppointments, value: confirmedAppts, accent: BRAND_PALETTE.success },
    { label: t.android.dashboard.upcomingAppointments, value: upcomingAppts, accent: BRAND_PALETTE.dustyRose },
    { label: t.android.dashboard.completedAppointments, value: completedAppts, accent: BRAND_PALETTE.softTaupe },
  ];

  const quickActions: Array<{
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    onPress: () => void;
  }> = [
    {
      label: t.android.dashboard.viewNewEnquiries,
      icon: 'mail-unread-outline',
      onPress: () => onNavigateTab('Enquiries', 'NEW'),
    },
    {
      label: t.android.dashboard.openCalendar,
      icon: 'calendar-outline',
      onPress: () => onNavigateTab('Calendar'),
    },
    {
      label: t.android.dashboard.addAvailability,
      icon: 'time-outline',
      onPress: onOpenAvailability,
    },
    {
      label: t.android.dashboard.managePortfolio,
      icon: 'images-outline',
      onPress: () => onNavigateTab('Portfolio'),
    },
    {
      label: t.android.dashboard.manageServices,
      icon: 'sparkles-outline',
      onPress: () => onNavigateTab('Services'),
    },
  ];

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadData} />}
      >
      <BrandHeader />
      <Text style={styles.welcome}>{t.android.dashboard.welcome}</Text>

      {pushNotice ? (
        <View style={styles.noticeBanner}>
          <Text style={styles.noticeText}>{pushNotice}</Text>
        </View>
      ) : null}

      <View style={styles.metricsGrid}>
        {metrics.map((m) => (
          <View key={m.label} style={styles.metricCard}>
            <Text style={[styles.metricValue, { color: m.accent }]}>{m.value}</Text>
            <Text style={styles.metricLabel}>{m.label}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.sectionTitle}>{t.android.dashboard.quickActions}</Text>
      <View style={styles.actionsWrap}>
        {quickActions.map((act) => (
          <Pressable key={act.label} onPress={act.onPress} style={styles.actionBtn}>
            <Ionicons name={act.icon} size={18} color={BRAND_PALETTE.deepBrown} />
            <Text style={styles.actionText}>{act.label}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.sectionTitle}>{t.android.dashboard.recentActivity}</Text>
      {enquiries.slice(0, 6).map((item) => (
        <Pressable
          key={item.id}
          onPress={() => onOpenEnquiry(item)}
          style={styles.activityCard}
        >
          <View style={styles.activityTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.customerName}>{item.customer_name}</Text>
              <Text style={styles.metaText}>
                {item.enquiry_code} • {item.service_name_snapshot}
              </Text>
            </View>
            <StatusBadge status={item.status} />
          </View>
          <Text style={styles.dateMeta}>
            {item.preferred_date} • {item.preferred_time} • {item.event_location}
          </Text>
        </Pressable>
      ))}

      {enquiries.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>
            No customer enquiries yet. New website booking requests will appear here automatically.
          </Text>
        </View>
      ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BRAND_PALETTE.warmIvory },
  content: { padding: 18, paddingBottom: 36 },
  welcome: {
    marginTop: 6,
    marginBottom: 16,
    fontSize: 22,
    fontWeight: '700',
    color: BRAND_PALETTE.deepBrown,
  },
  noticeBanner: {
    marginBottom: 14,
    borderRadius: 12,
    backgroundColor: BRAND_PALETTE.warningBg,
    padding: 12,
  },
  noticeText: {
    fontSize: 12,
    color: BRAND_PALETTE.warning,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  metricCard: {
    width: '48.3%',
    backgroundColor: BRAND_PALETTE.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BRAND_PALETTE.borderSubtle,
    padding: 14,
  },
  metricValue: {
    fontSize: 26,
    fontWeight: '700',
  },
  metricLabel: {
    marginTop: 4,
    fontSize: 12,
    color: BRAND_PALETTE.deepBrownMuted,
    fontWeight: '500',
  },
  sectionTitle: {
    marginTop: 24,
    marginBottom: 12,
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.5,
    color: BRAND_PALETTE.deepBrown,
  },
  actionsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: BRAND_PALETTE.white,
    borderWidth: 1,
    borderColor: BRAND_PALETTE.borderSubtle,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  actionText: {
    fontSize: 13,
    fontWeight: '600',
    color: BRAND_PALETTE.deepBrown,
  },
  activityCard: {
    marginBottom: 10,
    backgroundColor: BRAND_PALETTE.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BRAND_PALETTE.borderSubtle,
    padding: 14,
  },
  activityTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  customerName: {
    fontSize: 15,
    fontWeight: '700',
    color: BRAND_PALETTE.deepBrown,
  },
  metaText: {
    marginTop: 2,
    fontSize: 12,
    color: BRAND_PALETTE.deepBrownMuted,
  },
  dateMeta: {
    marginTop: 8,
    fontSize: 12,
    color: BRAND_PALETTE.softTaupe,
  },
  emptyCard: {
    backgroundColor: BRAND_PALETTE.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BRAND_PALETTE.borderSubtle,
    padding: 20,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13,
    color: BRAND_PALETTE.deepBrownMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
});
