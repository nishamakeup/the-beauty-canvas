import type { BrandPalette } from '@beauty-canvas/shared-constants';
import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppLanguage } from '../context/AppLanguageContext';
import { useAppTheme } from '../context/AppThemeContext';
import { useAuth } from '../context/AuthContext';
import { isSupabaseConfigured } from '../lib/supabase';

export function LoginScreen() {
  const { t, language, setLanguage } = useAppLanguage();
  const { palette, isDark, toggleTheme } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const { signIn, sendPasswordReset } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleLogin = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    if (!email.trim() || !password) {
      setErrorMsg(t.android.login.invalidCredentials);
      return;
    }
    setSubmitting(true);
    const res = await signIn(email, password);
    setSubmitting(false);

    if (res.error === 'UNAUTHORIZED_ADMIN') {
      setErrorMsg(t.android.login.unauthorized);
    } else if (res.error) {
      setErrorMsg(res.error);
    }
  };

  const handleForgotPassword = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    if (!email.trim()) {
      setErrorMsg('Please enter your admin email address first.');
      return;
    }
    const res = await sendPasswordReset(email);
    if (res.error) setErrorMsg(res.error);
    else setInfoMsg(t.android.login.resetSent);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.langRow}>
            <Pressable
              onPress={toggleTheme}
              accessibilityLabel={isDark ? t.nav.switchToLight : t.nav.switchToDark}
              style={styles.iconChip}
            >
              <Ionicons
                name={isDark ? 'sunny-outline' : 'moon-outline'}
                size={16}
                color={palette.deepBrown}
              />
            </Pressable>
            <Pressable
              onPress={() => setLanguage(language === 'en' ? 'hi' : 'en')}
              style={styles.langChip}
            >
              <Text style={styles.langChipText}>{language === 'en' ? 'हिंदी' : 'English'}</Text>
            </Pressable>
          </View>

          <View style={styles.brandBlock}>
            <View style={styles.monogram}>
              <Text style={styles.monogramText}>BC</Text>
            </View>
            <Text style={styles.brandTitle}>{t.android.login.title}</Text>
            <Text style={styles.brandSubtitle}>{t.android.login.subtitle}</Text>
          </View>

          {!isSupabaseConfigured && (
            <View style={styles.warningBox}>
              <Text style={styles.warningText}>
                Supabase environment variables (EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY) are not configured in this build yet.
              </Text>
            </View>
          )}

          <View style={styles.card}>
            <Text style={styles.label}>{t.android.login.emailLabel}</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="nisha@example.com"
              placeholderTextColor={palette.softTaupe}
              style={styles.input}
            />

            <Text style={[styles.label, { marginTop: 16 }]}>{t.android.login.passwordLabel}</Text>
            <TextInput
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="••••••••••••"
              placeholderTextColor={palette.softTaupe}
              style={styles.input}
            />

            {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}
            {infoMsg ? <Text style={styles.infoText}>{infoMsg}</Text> : null}

            <Pressable
              onPress={handleLogin}
              disabled={submitting}
              style={({ pressed }) => [
                styles.primaryBtn,
                pressed && { opacity: 0.85 },
                submitting && { opacity: 0.6 },
              ]}
            >
              {submitting ? (
                <ActivityIndicator color={palette.white} />
              ) : (
                <Text style={styles.primaryBtnText}>{t.android.login.signIn}</Text>
              )}
            </Pressable>

            <Pressable onPress={handleForgotPassword} style={styles.forgotBtn}>
              <Text style={styles.forgotText}>{t.android.login.forgotPassword}</Text>
            </Pressable>
          </View>

          <Text style={styles.footerNote}>
            Private Studio Application • Authorised Administrator Access Only
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (palette: BrandPalette) =>
  StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: palette.warmIvory,
    },
    scroll: {
      flexGrow: 1,
      justifyContent: 'center',
      padding: 24,
    },
    langRow: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      alignItems: 'center',
      gap: 8,
      marginBottom: 16,
    },
    iconChip: {
      width: 34,
      height: 34,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: palette.borderSubtle,
      backgroundColor: palette.white,
      alignItems: 'center',
      justifyContent: 'center',
    },
    langChip: {
      borderRadius: 999,
      borderWidth: 1,
      borderColor: palette.borderSubtle,
      backgroundColor: palette.white,
      paddingHorizontal: 14,
      paddingVertical: 7,
    },
    langChipText: {
      fontSize: 12,
      fontWeight: '600',
      color: palette.deepBrown,
    },
    brandBlock: {
      alignItems: 'center',
      marginBottom: 28,
    },
    monogram: {
      width: 68,
      height: 68,
      borderRadius: 20,
      backgroundColor: palette.deepBrown,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.5,
      borderColor: palette.dustyRose,
      marginBottom: 14,
    },
    monogramText: {
      color: palette.white,
      fontSize: 24,
      fontWeight: '700',
      letterSpacing: 2,
    },
    brandTitle: {
      fontSize: 22,
      fontWeight: '700',
      letterSpacing: 2,
      color: palette.deepBrown,
      textAlign: 'center',
    },
    brandSubtitle: {
      marginTop: 6,
      fontSize: 12,
      letterSpacing: 1.1,
      color: palette.deepBrownMuted,
      textTransform: 'uppercase',
      textAlign: 'center',
    },
    warningBox: {
      marginBottom: 16,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: palette.dustyRose,
      backgroundColor: palette.ivorySurface,
      padding: 12,
    },
    warningText: {
      fontSize: 12,
      lineHeight: 18,
      color: palette.deepBrownMuted,
    },
    card: {
      backgroundColor: palette.white,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: palette.borderSubtle,
      padding: 22,
    },
    label: {
      fontSize: 13,
      fontWeight: '600',
      color: palette.deepBrown,
      marginBottom: 8,
    },
    input: {
      minHeight: 48,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: palette.borderSubtle,
      backgroundColor: palette.ivorySurface,
      paddingHorizontal: 14,
      fontSize: 15,
      color: palette.deepBrown,
    },
    errorText: {
      marginTop: 12,
      fontSize: 13,
      color: palette.error,
    },
    infoText: {
      marginTop: 12,
      fontSize: 13,
      color: palette.success,
    },
    primaryBtn: {
      marginTop: 22,
      minHeight: 50,
      borderRadius: 999,
      backgroundColor: palette.deepBrown,
      alignItems: 'center',
      justifyContent: 'center',
    },
    primaryBtnText: {
      color: palette.white,
      fontSize: 15,
      fontWeight: '700',
      letterSpacing: 0.6,
    },
    forgotBtn: {
      marginTop: 14,
      alignItems: 'center',
      paddingVertical: 6,
    },
    forgotText: {
      fontSize: 13,
      fontWeight: '600',
      color: palette.deepBrownMuted,
    },
    footerNote: {
      marginTop: 24,
      textAlign: 'center',
      fontSize: 11,
      color: palette.softTaupe,
    },
  });
