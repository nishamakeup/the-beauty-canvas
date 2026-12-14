import type { AdminUser } from '@beauty-canvas/shared-types';
import type { Session } from '@supabase/supabase-js';
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { registerAndroidPushToken } from '../lib/notifications';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

interface AuthContextValue {
  session: Session | null;
  adminUser: AdminUser | null;
  loading: boolean;
  pushNotice: string | null;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<{ error?: string }>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [pushNotice, setPushNotice] = useState<string | null>(null);
  const registeredAdminRef = useRef<string | null>(null);

  const verifyAdminRow = async (authUserId: string): Promise<AdminUser | null> => {
    try {
      const { data, error } = await supabase
        .from('admin_users')
        .select('*')
        .eq('auth_user_id', authUserId)
        .eq('is_active', true)
        .maybeSingle();
      if (error || !data) return null;
      return data as AdminUser;
    } catch {
      return null;
    }
  };

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!mounted) return;
        const activeSession = data.session;
        if (activeSession?.user) {
          const verified = await verifyAdminRow(activeSession.user.id);
          if (!mounted) return;
          if (verified) {
            setSession(activeSession);
            setAdminUser(verified);
          } else {
            await supabase.auth.signOut().catch(() => undefined);
            setSession(null);
            setAdminUser(null);
          }
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (mounted) setLoading(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange(async (event, nextSession) => {
      if (!mounted) return;
      if (event === 'SIGNED_OUT' || !nextSession?.user) {
        setSession(null);
        setAdminUser(null);
        registeredAdminRef.current = null;
        return;
      }
      if (event === 'TOKEN_REFRESHED') {
        setSession(nextSession);
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  // Register Android FCM token non-blockingly AFTER the dashboard has mounted cleanly
  useEffect(() => {
    const adminId = adminUser?.id;
    if (!adminId || registeredAdminRef.current === adminId) return;
    registeredAdminRef.current = adminId;

    const timer = setTimeout(() => {
      registerAndroidPushToken(adminId)
        .then((res) => {
          if (res.status === 'DENIED' && res.message) {
            setPushNotice(res.message);
          }
        })
        .catch(() => undefined);
    }, 600);

    return () => clearTimeout(timer);
  }, [adminUser?.id]);

  const signIn = async (email: string, password: string): Promise<{ error?: string }> => {
    if (!isSupabaseConfigured) {
      return {
        error:
          'Supabase environment variables (EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY) are not configured yet.',
      };
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (error || !data.user || !data.session) {
        return { error: error?.message || 'Invalid credentials' };
      }

      const verified = await verifyAdminRow(data.user.id);
      if (!verified) {
        await supabase.auth.signOut().catch(() => undefined);
        return { error: 'UNAUTHORIZED_ADMIN' };
      }

      setSession(data.session);
      setAdminUser(verified);
      return {};
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Unable to sign in.' };
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut().catch(() => undefined);
    setSession(null);
    setAdminUser(null);
    registeredAdminRef.current = null;
  };

  const sendPasswordReset = async (email: string): Promise<{ error?: string }> => {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase is not configured.' };
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase());
    return error ? { error: error.message } : {};
  };

  return (
    <AuthContext.Provider
      value={{ session, adminUser, loading, pushNotice, signIn, signOut, sendPasswordReset }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
