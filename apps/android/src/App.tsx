import { BRAND_PALETTE } from '@beauty-canvas/shared-constants';
import type { Enquiry } from '@beauty-canvas/shared-types';
import { Ionicons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import {
  DefaultTheme,
  NavigationContainer,
  useNavigation,
} from '@react-navigation/native';
import {
  createNativeStackNavigator,
  type NativeStackNavigationProp,
} from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppLanguageProvider, useAppLanguage } from './context/AppLanguageContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AvailabilityScreen } from './screens/AvailabilityScreen';
import { CalendarScreen } from './screens/CalendarScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import { EnquiriesScreen } from './screens/EnquiriesScreen';
import { EnquiryDetailScreen } from './screens/EnquiryDetailScreen';
import { LoginScreen } from './screens/LoginScreen';
import { PortfolioScreen } from './screens/PortfolioScreen';
import { ServicesScreen } from './screens/ServicesScreen';
import { SettingsScreen } from './screens/SettingsScreen';

type RootStackParamList = {
  MainTabs: undefined;
  EnquiryDetail: { enquiry: Enquiry };
  Availability: { initialDate?: string };
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator();

const APP_NAV_THEME = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: BRAND_PALETTE.warmIvory,
    card: BRAND_PALETTE.warmIvory,
    text: BRAND_PALETTE.deepBrown,
    border: BRAND_PALETTE.borderSubtle,
    primary: BRAND_PALETTE.deepBrown,
  },
};

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <SafeAreaView style={errorStyles.container} edges={['top', 'bottom', 'left', 'right']}>
          <ScrollView contentContainerStyle={errorStyles.scroll}>
            <Text style={errorStyles.title}>Something went wrong</Text>
            <Text style={errorStyles.msg}>{this.state.error.message}</Text>
            <Pressable
              onPress={() => this.setState({ error: null })}
              style={errorStyles.btn}
            >
              <Text style={errorStyles.btnText}>Try Again</Text>
            </Pressable>
          </ScrollView>
        </SafeAreaView>
      );
    }
    return this.props.children;
  }
}

const errorStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BRAND_PALETTE.warmIvory, padding: 24 },
  scroll: { flexGrow: 1, justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '700', color: BRAND_PALETTE.deepBrown, marginBottom: 10 },
  msg: { fontSize: 13, color: BRAND_PALETTE.error, marginBottom: 20 },
  btn: {
    minHeight: 46,
    borderRadius: 999,
    backgroundColor: BRAND_PALETTE.deepBrown,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { color: BRAND_PALETTE.white, fontWeight: '700' },
});

function MainTabs() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { t } = useAppLanguage();
  const insets = useSafeAreaInsets();
  const [enquiryFilter, setEnquiryFilter] = useState<string | undefined>(undefined);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerStyle: { backgroundColor: BRAND_PALETTE.warmIvory },
        headerTintColor: BRAND_PALETTE.deepBrown,
        tabBarStyle: {
          backgroundColor: BRAND_PALETTE.white,
          borderTopColor: BRAND_PALETTE.borderSubtle,
          height: 58 + insets.bottom,
          paddingBottom: Math.max(insets.bottom, 8),
          paddingTop: 6,
        },
        tabBarActiveTintColor: BRAND_PALETTE.deepBrown,
        tabBarInactiveTintColor: BRAND_PALETTE.softTaupe,
        tabBarIcon: ({ color, size }) => {
          const icons: Record<string, keyof typeof Ionicons.glyphMap> = {
            Dashboard: 'grid-outline',
            Enquiries: 'mail-outline',
            Calendar: 'calendar-outline',
            Portfolio: 'images-outline',
            Services: 'sparkles-outline',
            Settings: 'settings-outline',
          };
          return (
            <Ionicons name={icons[route.name] || 'ellipse-outline'} size={size} color={color} />
          );
        },
      })}
    >
      <Tab.Screen
        name="Dashboard"
        options={{ title: t.android.tabs.dashboard, headerShown: false }}
      >
        {({ navigation: tabNav }) => (
          <DashboardScreen
            onNavigateTab={(tab, filter) => {
              if (filter) setEnquiryFilter(filter);
              tabNav.navigate(tab);
            }}
            onOpenAvailability={() => navigation.navigate('Availability', {})}
            onOpenEnquiry={(enq) => navigation.navigate('EnquiryDetail', { enquiry: enq })}
          />
        )}
      </Tab.Screen>

      <Tab.Screen name="Enquiries" options={{ title: t.android.tabs.enquiries }}>
        {() => (
          <EnquiriesScreen
            initialFilter={enquiryFilter}
            onSelectEnquiry={(enq) => navigation.navigate('EnquiryDetail', { enquiry: enq })}
          />
        )}
      </Tab.Screen>

      <Tab.Screen name="Calendar" options={{ title: t.android.tabs.calendar }}>
        {() => (
          <CalendarScreen
            onOpenAvailability={(date) =>
              navigation.navigate('Availability', { initialDate: date })
            }
          />
        )}
      </Tab.Screen>

      <Tab.Screen
        name="Portfolio"
        component={PortfolioScreen}
        options={{ title: t.android.tabs.portfolio, headerShown: false }}
      />

      <Tab.Screen
        name="Services"
        component={ServicesScreen}
        options={{ title: t.android.tabs.services, headerShown: false }}
      />

      <Tab.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ title: t.android.tabs.settings }}
      />
    </Tab.Navigator>
  );
}

function MainNavigator() {
  const { session, loading } = useAuth();
  const { t } = useAppLanguage();

  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: BRAND_PALETTE.warmIvory,
        }}
      >
        <ActivityIndicator size="large" color={BRAND_PALETTE.deepBrown} />
      </View>
    );
  }

  if (!session) {
    return <LoginScreen />;
  }

  return (
    <NavigationContainer theme={APP_NAV_THEME}>
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: BRAND_PALETTE.warmIvory },
          headerTintColor: BRAND_PALETTE.deepBrown,
          headerTitleStyle: { fontWeight: '700' },
        }}
      >
        <Stack.Screen
          name="MainTabs"
          component={MainTabs}
          options={{ headerShown: false }}
        />

        <Stack.Screen
          name="EnquiryDetail"
          options={({ route }) => ({ title: route.params.enquiry.enquiry_code })}
        >
          {({ route }) => (
            <EnquiryDetailScreen enquiry={route.params.enquiry} onUpdated={() => undefined} />
          )}
        </Stack.Screen>

        <Stack.Screen name="Availability" options={{ title: t.android.availability.title }}>
          {({ route }) => <AvailabilityScreen initialDate={route.params?.initialDate} />}
        </Stack.Screen>
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppErrorBoundary>
        <AppLanguageProvider>
          <AuthProvider>
            <StatusBar
              style="dark"
              backgroundColor={BRAND_PALETTE.warmIvory}
              translucent={false}
            />
            <MainNavigator />
          </AuthProvider>
        </AppLanguageProvider>
      </AppErrorBoundary>
    </SafeAreaProvider>
  );
}
