import { BRAND_PALETTE, DEFAULT_CONTACT_PLACEHOLDERS } from '@beauty-canvas/shared-constants';
import type {
  BusinessContactSettings,
  NotificationPreferences,
  SyncLog,
} from '@beauty-canvas/shared-types';
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAppLanguage } from '../context/AppLanguageContext';
import { useAuth } from '../context/AuthContext';
import {
  fetchStudioSettings,
  fetchSyncLogs,
  saveStudioSetting,
  triggerManualSheetsSync,
} from '../lib/api';
import { supabase } from '../lib/supabase';

export function SettingsScreen() {
  const { language, setLanguage, t } = useAppLanguage();
  const { adminUser, signOut } = useAuth();

  const [contact, setContact] = useState<BusinessContactSettings>({
    ...DEFAULT_CONTACT_PLACEHOLDERS,
  });
  const [notifPrefs, setNotifPrefs] = useState<NotificationPreferences>({
    push_new_enquiry: true,
    push_booking_updates: true,
    push_upcoming_reminders: true,
    email_owner_alerts: true,
    email_customer_updates: true,
    whatsapp_owner_alerts: true,
    whatsapp_customer_updates: true,
  });
  const [syncLogs, setSyncLogs] = useState<SyncLog[]>([]);
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const loadSettings = useCallback(async () => {
    try {
      const [settings, logs] = await Promise.all([fetchStudioSettings(), fetchSyncLogs()]);
      setContact({ ...DEFAULT_CONTACT_PLACEHOLDERS, ...settings.contact });
      setNotifPrefs((prev) => ({ ...prev, ...settings.notifications }));
      setSyncLogs(logs);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSaveContact = async () => {
    setSaving(true);
    try {
      await saveStudioSetting('contact_info', contact as unknown as Record<string, unknown>, true);
      Alert.alert('Saved', 'Studio contact details updated for both app and website.');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to save contact.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePref = async (key: keyof NotificationPreferences, value: boolean) => {
    const updated = { ...notifPrefs, [key]: value };
    setNotifPrefs(updated);
    try {
      await saveStudioSetting(
        'notification_preferences',
        updated as unknown as Record<string, unknown>,
        false
      );
    } catch {
      // revert silently on failure
    }
  };

  const handleManualSync = async () => {
    try {
      const res = await triggerManualSheetsSync();
      await loadSettings();
      Alert.alert(
        'Sync Triggered',
        `Processed ${res.enquiries_synced} enquiries. Services status: ${res.servicesResult.status}`
      );
    } catch (err) {
      Alert.alert('Sync Error', err instanceof Error ? err.message : 'Sync failed.');
    }
  };

  const handlePasswordChange = async () => {
    if (newPassword.length < 10) {
      Alert.alert('Weak Password', 'Please enter a password of at least 10 characters.');
      return;
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      Alert.alert('Error', error.message);
    } else {
      setNewPassword('');
      Alert.alert('Updated', 'Your admin password has been changed.');
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.pageTitle}>{t.android.settings.title}</Text>
      {adminUser ? (
        <Text style={styles.accountSub}>
          Signed in as {adminUser.full_name} ({adminUser.email})
        </Text>
      ) : null}

      {/* Language Preference */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t.android.settings.language}</Text>
        <View style={styles.langRow}>
          <Pressable
            onPress={() => setLanguage('en')}
            style={[styles.langBtn, language === 'en' && styles.langBtnActive]}
          >
            <Text style={[styles.langText, language === 'en' && { color: BRAND_PALETTE.white }]}>
              English
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setLanguage('hi')}
            style={[styles.langBtn, language === 'hi' && styles.langBtnActive]}
          >
            <Text style={[styles.langText, language === 'hi' && { color: BRAND_PALETTE.white }]}>
              हिंदी (Hindi)
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Business Profile & Contact */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t.android.settings.businessProfile}</Text>
        <Text style={styles.label}>Phone Number</Text>
        <TextInput
          value={contact.phone}
          onChangeText={(v) => setContact((p) => ({ ...p, phone: v }))}
          placeholder="+91 ..."
          style={styles.input}
        />
        <Text style={styles.label}>WhatsApp Business Number</Text>
        <TextInput
          value={contact.whatsapp_number}
          onChangeText={(v) => setContact((p) => ({ ...p, whatsapp_number: v }))}
          placeholder="+91 ..."
          style={styles.input}
        />
        <Text style={styles.label}>Business Email</Text>
        <TextInput
          value={contact.email}
          onChangeText={(v) => setContact((p) => ({ ...p, email: v }))}
          autoCapitalize="none"
          placeholder="studio@example.com"
          style={styles.input}
        />
        <Text style={styles.label}>Instagram Handle</Text>
        <TextInput
          value={contact.instagram_handle}
          onChangeText={(v) => setContact((p) => ({ ...p, instagram_handle: v }))}
          autoCapitalize="none"
          placeholder="@_glambynisha"
          style={styles.input}
        />
        <Text style={styles.label}>Instagram Link (URL)</Text>
        <TextInput
          value={contact.instagram_url}
          onChangeText={(v) => setContact((p) => ({ ...p, instagram_url: v }))}
          autoCapitalize="none"
          placeholder="https://www.instagram.com/..."
          style={styles.input}
        />
        <Text style={styles.label}>Location (English)</Text>
        <TextInput
          value={contact.location_en}
          onChangeText={(v) => setContact((p) => ({ ...p, location_en: v }))}
          style={styles.input}
        />
        <Text style={styles.label}>Location (Hindi)</Text>
        <TextInput
          value={contact.location_hi}
          onChangeText={(v) => setContact((p) => ({ ...p, location_hi: v }))}
          style={styles.input}
        />
        <Pressable disabled={saving} onPress={handleSaveContact} style={styles.primaryBtn}>
          <Text style={styles.primaryBtnText}>{saving ? 'Saving...' : 'Save Business Profile'}</Text>
        </Pressable>
      </View>

      {/* Notification Preferences */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t.android.settings.notifications}</Text>
        <PrefToggle
          label="Push: New Enquiries"
          value={notifPrefs.push_new_enquiry}
          onChange={(v) => handleTogglePref('push_new_enquiry', v)}
        />
        <PrefToggle
          label="Push: Booking Updates"
          value={notifPrefs.push_booking_updates}
          onChange={(v) => handleTogglePref('push_booking_updates', v)}
        />
        <PrefToggle
          label="Email: Owner Alerts"
          value={notifPrefs.email_owner_alerts}
          onChange={(v) => handleTogglePref('email_owner_alerts', v)}
        />
        <PrefToggle
          label="Email: Consented Customer Updates"
          value={notifPrefs.email_customer_updates}
          onChange={(v) => handleTogglePref('email_customer_updates', v)}
        />
        <PrefToggle
          label="WhatsApp: Owner Alerts"
          value={notifPrefs.whatsapp_owner_alerts}
          onChange={(v) => handleTogglePref('whatsapp_owner_alerts', v)}
        />
        <PrefToggle
          label="WhatsApp: Consented Customer Updates"
          value={notifPrefs.whatsapp_customer_updates}
          onChange={(v) => handleTogglePref('whatsapp_customer_updates', v)}
        />
      </View>

      {/* Google Sheets Sync Status */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Google Sheets Synchronisation</Text>
        <Pressable onPress={handleManualSync} style={styles.secondaryBtn}>
          <Text style={styles.secondaryBtnText}>Run Full Sync Now</Text>
        </Pressable>
        {syncLogs.slice(0, 5).map((log) => (
          <View key={log.id} style={styles.syncRow}>
            <Text style={styles.syncTitle}>
              {log.enquiry_code || 'CATALOG'} • {log.direction} • {log.status}
            </Text>
            <Text style={styles.syncDetail}>{log.details}</Text>
          </View>
        ))}
      </View>

      {/* Password & Sign Out */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t.android.settings.security}</Text>
        <Text style={styles.label}>New Password (min 10 chars)</Text>
        <TextInput
          value={newPassword}
          onChangeText={setNewPassword}
          secureTextEntry
          style={styles.input}
        />
        <Pressable onPress={handlePasswordChange} style={styles.secondaryBtn}>
          <Text style={styles.secondaryBtnText}>Update Password</Text>
        </Pressable>

        <Pressable onPress={signOut} style={styles.logoutBtn}>
          <Text style={styles.logoutText}>{t.android.settings.logout}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

function PrefToggle({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View style={styles.prefRow}>
      <Text style={styles.prefLabel}>{label}</Text>
      <Switch value={value} onValueChange={onChange} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BRAND_PALETTE.warmIvory },
  content: { padding: 16, paddingBottom: 40 },
  pageTitle: { fontSize: 22, fontWeight: '700', color: BRAND_PALETTE.deepBrown },
  accountSub: { marginTop: 2, marginBottom: 14, fontSize: 12, color: BRAND_PALETTE.deepBrownMuted },
  card: {
    marginBottom: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: BRAND_PALETTE.borderSubtle,
    backgroundColor: BRAND_PALETTE.white,
    padding: 16,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: BRAND_PALETTE.deepBrown, marginBottom: 10 },
  langRow: { flexDirection: 'row', gap: 10 },
  langBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: BRAND_PALETTE.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langBtnActive: { backgroundColor: BRAND_PALETTE.deepBrown, borderColor: BRAND_PALETTE.deepBrown },
  langText: { fontSize: 13, fontWeight: '700', color: BRAND_PALETTE.deepBrown },
  label: { fontSize: 12, fontWeight: '700', color: BRAND_PALETTE.deepBrownMuted, marginTop: 10, marginBottom: 4 },
  input: {
    minHeight: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: BRAND_PALETTE.borderSubtle,
    backgroundColor: BRAND_PALETTE.ivorySurface,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  primaryBtn: {
    marginTop: 16,
    minHeight: 44,
    borderRadius: 999,
    backgroundColor: BRAND_PALETTE.deepBrown,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: BRAND_PALETTE.white, fontSize: 13, fontWeight: '700' },
  secondaryBtn: {
    marginTop: 10,
    minHeight: 42,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: BRAND_PALETTE.deepBrown,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { fontSize: 13, fontWeight: '700', color: BRAND_PALETTE.deepBrown },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  prefLabel: { fontSize: 13, color: BRAND_PALETTE.deepBrown },
  syncRow: {
    marginTop: 10,
    borderTopWidth: 1,
    borderTopColor: BRAND_PALETTE.borderSubtle,
    paddingTop: 8,
  },
  syncTitle: { fontSize: 12, fontWeight: '700', color: BRAND_PALETTE.deepBrown },
  syncDetail: { fontSize: 11, color: BRAND_PALETTE.deepBrownMuted, marginTop: 2 },
  logoutBtn: {
    marginTop: 16,
    minHeight: 46,
    borderRadius: 999,
    backgroundColor: BRAND_PALETTE.error,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutText: { color: BRAND_PALETTE.white, fontSize: 14, fontWeight: '700' },
});
