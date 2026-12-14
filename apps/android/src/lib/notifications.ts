import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { isSupabaseConfigured, supabase } from './supabase';

try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
} catch {
  // Ignore if native module is unavailable
}

export interface PushRegistrationOutcome {
  status: 'REGISTERED' | 'DENIED' | 'UNAVAILABLE' | 'ERROR';
  message?: string;
}

export async function registerAndroidPushToken(
  adminUserId: string
): Promise<PushRegistrationOutcome> {
  if (!isSupabaseConfigured) {
    return { status: 'UNAVAILABLE', message: 'Supabase is not configured.' };
  }

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('beauty-canvas-alerts', {
        name: 'Booking & Studio Alerts',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#C99C98',
      });
    }

    if (!Device.isDevice) {
      return {
        status: 'UNAVAILABLE',
        message: 'Push tokens require a physical Android device.',
      };
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      return {
        status: 'DENIED',
        message:
          'Notification permission was declined. You can enable it later in Android Settings.',
      };
    }

    // Uses native FCM device token on Android
    const pushToken = await Notifications.getDevicePushTokenAsync();
    const tokenValue =
      typeof pushToken.data === 'string'
        ? pushToken.data
        : JSON.stringify(pushToken.data);

    const { error } = await supabase.from('push_subscriptions').upsert(
      {
        admin_user_id: adminUserId,
        device_token: tokenValue,
        platform: 'android',
        device_name: Device.modelName ?? 'Android Device',
        app_version: '1.0.0',
        is_active: true,
        last_seen_at: new Date().toISOString(),
      },
      { onConflict: 'device_token' }
    );

    if (error) {
      return { status: 'ERROR', message: error.message };
    }
    return { status: 'REGISTERED' };
  } catch (err) {
    return {
      status: 'ERROR',
      message:
        err instanceof Error
          ? err.message
          : 'Unable to obtain FCM token (verify google-services.json setup).',
    };
  }
}
