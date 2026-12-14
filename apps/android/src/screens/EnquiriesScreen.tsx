import {
  ENQUIRY_STATUS_META,
  ENQUIRY_STATUSES,
  type BrandPalette,
} from '@beauty-canvas/shared-constants';
import type { Enquiry, EnquiryStatus } from '@beauty-canvas/shared-types';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBadge } from '../components/StatusBadge';
import { useAppLanguage } from '../context/AppLanguageContext';
import { useAppTheme } from '../context/AppThemeContext';
import { fetchAllEnquiries } from '../lib/api';
import { supabase } from '../lib/supabase';

interface EnquiriesScreenProps {
  initialFilter?: string;
  onSelectEnquiry: (enquiry: Enquiry) => void;
}

export function EnquiriesScreen({ initialFilter, onSelectEnquiry }: EnquiriesScreenProps) {
  const { language, t } = useAppLanguage();
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | EnquiryStatus>(
    (initialFilter as EnquiryStatus) || 'ALL'
  );
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (initialFilter && ENQUIRY_STATUSES.includes(initialFilter as EnquiryStatus)) {
      setStatusFilter(initialFilter as EnquiryStatus);
    }
  }, [initialFilter]);

  const loadEnquiries = useCallback(async () => {
    setRefreshing(true);
    try {
      setEnquiries(await fetchAllEnquiries());
    } catch {
      // ignore
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadEnquiries();
    }, [loadEnquiries])
  );

  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;
    try {
      channel = supabase
        .channel('enquiries-realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'enquiries' }, loadEnquiries)
        .subscribe();
    } catch {
      // Realtime optional fallback
    }
    return () => {
      if (channel) {
        supabase.removeChannel(channel).catch(() => undefined);
      }
    };
  }, [loadEnquiries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enquiries.filter((item) => {
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.customer_name.toLowerCase().includes(q) ||
        item.phone.toLowerCase().includes(q) ||
        item.enquiry_code.toLowerCase().includes(q) ||
        item.service_name_snapshot.toLowerCase().includes(q)
      );
    });
  }, [enquiries, search, statusFilter]);

  return (
    <View style={styles.container}>
      <View style={styles.topControls}>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder={t.android.enquiries.searchPlaceholder}
          placeholderTextColor={palette.softTaupe}
          style={styles.searchInput}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          <Pressable
            onPress={() => setStatusFilter('ALL')}
            style={[styles.chip, statusFilter === 'ALL' && styles.chipActive]}
          >
            <Text style={[styles.chipText, statusFilter === 'ALL' && styles.chipTextActive]}>
              {t.android.enquiries.all}
            </Text>
          </Pressable>

          {ENQUIRY_STATUSES.map((st) => {
            const active = statusFilter === st;
            const meta = ENQUIRY_STATUS_META[st];
            return (
              <Pressable
                key={st}
                onPress={() => setStatusFilter(st)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {language === 'hi' ? meta.labelHi : meta.labelEn}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadEnquiries} />}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>No enquiries match the selected filter.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable onPress={() => onSelectEnquiry(item)} style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.codeText}>{item.enquiry_code}</Text>
              <StatusBadge status={item.status} />
            </View>
            <Text style={styles.nameText}>{item.customer_name}</Text>
            <Text style={styles.serviceText}>{item.service_name_snapshot}</Text>
            <Text style={styles.metaText}>
              {item.preferred_date} • {item.preferred_time} • {item.event_location}
            </Text>
            <Text style={styles.phoneText}>{item.phone}</Text>
          </Pressable>
        )}
      />
    </View>
  );
}

const createStyles = (palette: BrandPalette) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: palette.warmIvory },
    topControls: {
      backgroundColor: palette.white,
      borderBottomWidth: 1,
      borderBottomColor: palette.borderSubtle,
      paddingHorizontal: 16,
      paddingTop: 12,
      paddingBottom: 10,
    },
    searchInput: {
      minHeight: 44,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: palette.borderSubtle,
      backgroundColor: palette.ivorySurface,
      paddingHorizontal: 14,
      fontSize: 14,
      color: palette.deepBrown,
    },
    filterRow: {
      gap: 8,
      paddingTop: 10,
      paddingBottom: 2,
    },
    chip: {
      borderRadius: 999,
      borderWidth: 1,
      borderColor: palette.borderSubtle,
      backgroundColor: palette.ivorySurface,
      paddingHorizontal: 12,
      paddingVertical: 7,
    },
    chipActive: {
      backgroundColor: palette.deepBrown,
      borderColor: palette.deepBrown,
    },
    chipText: {
      fontSize: 12,
      fontWeight: '600',
      color: palette.deepBrown,
    },
    chipTextActive: {
      color: palette.white,
    },
    listContent: {
      padding: 16,
      paddingBottom: 32,
    },
    card: {
      marginBottom: 12,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: palette.borderSubtle,
      backgroundColor: palette.white,
      padding: 16,
    },
    rowBetween: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 6,
    },
    codeText: {
      fontSize: 11,
      fontWeight: '700',
      color: palette.softTaupe,
      letterSpacing: 0.8,
    },
    nameText: {
      fontSize: 16,
      fontWeight: '700',
      color: palette.deepBrown,
    },
    serviceText: {
      marginTop: 2,
      fontSize: 13,
      fontWeight: '600',
      color: palette.dustyRose,
    },
    metaText: {
      marginTop: 6,
      fontSize: 12,
      color: palette.deepBrownMuted,
    },
    phoneText: {
      marginTop: 4,
      fontSize: 12,
      color: palette.softTaupe,
    },
    emptyBox: {
      padding: 32,
      alignItems: 'center',
    },
    emptyText: {
      fontSize: 13,
      color: palette.deepBrownMuted,
    },
  });
