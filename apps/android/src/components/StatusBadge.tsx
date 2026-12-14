import {
  APPOINTMENT_STATUS_META,
  ENQUIRY_STATUS_META,
} from '@beauty-canvas/shared-constants';
import type { AppointmentStatus, EnquiryStatus } from '@beauty-canvas/shared-types';
import { StyleSheet, Text, View } from 'react-native';
import { useAppLanguage } from '../context/AppLanguageContext';

export function StatusBadge({
  status,
  kind = 'enquiry',
}: {
  status: EnquiryStatus | AppointmentStatus;
  kind?: 'enquiry' | 'appointment';
}) {
  const { language } = useAppLanguage();
  const meta =
    kind === 'appointment'
      ? APPOINTMENT_STATUS_META[status as AppointmentStatus]
      : ENQUIRY_STATUS_META[status as EnquiryStatus];

  const label = meta
    ? language === 'hi'
      ? meta.labelHi
      : meta.labelEn
    : status;

  return (
    <View style={[styles.badge, { backgroundColor: meta?.bgColor ?? '#E8D9C8' }]}>
      <Text style={[styles.text, { color: meta?.textColor ?? '#493B36' }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  text: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
});
