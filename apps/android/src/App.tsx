import { BRAND_PALETTE } from '@beauty-canvas/shared-constants';
import type { Enquiry } from '@beauty-canvas/shared-types';
import { Ionicons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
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

function MainNavigator() {
  const { session, loading } = useAuth();
  const { t } = useAppLanguage();
  const [enquiryFilter, setEnquiryFilter] = useState<string | undefined>(undefined);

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
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: BRAND_PALETTE.warmIvory },
          headerTintColor: BRAND_PALETTE.deepBrown,
          headerTitleStyle: { fontWeight: '700' },
        }}
      >
        <Stack.Screen name="MainTabs" options={{ headerShown: false }}>
          {({ navigation }) => (
            <Tab.Navigator
              screenOptions={({ route }) => ({
                headerStyle: { backgroundColor: BRAND_PALETTE.warmIvory },
                headerTintColor: BRAND_PALETTE.deepBrown,
                tabBarStyle: {
                  backgroundColor: BRAND_PALETTE.white,
                  borderTopColor: BRAND_PALETTE.borderSubtle,
                  height: 62,
                  paddingBottom: 8,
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
                  return <Ionicons name={icons[route.name] || 'ellipse-outline'} size={size} color={color} />;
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
                    onOpenEnquiry={(enq) =>
                      navigation.navigate('EnquiryDetail', { enquiry: enq })
                    }
                  />
                )}
              </Tab.Screen>

              <Tab.Screen name="Enquiries" options={{ title: t.android.tabs.enquiries }}>
                {() => (
                  <EnquiriesScreen
                    initialFilter={enquiryFilter}
                    onSelectEnquiry={(enq) =>
                      navigation.navigate('EnquiryDetail', { enquiry: enq })
                    }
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
          )}
        </Stack.Screen>

        <Stack.Screen
          name="EnquiryDetail"
          options={({ route }) => ({ title: route.params.enquiry.enquiry_code })}
        >
          {({ route }) => (
            <EnquiryDetailScreen
              enquiry={route.params.enquiry}
              onUpdated={() => undefined}
            />
          )}
        </Stack.Screen>

        <Stack.Screen
          name="Availability"
          options={{ title: t.android.availability.title }}
        >
          {({ route }) => <AvailabilityScreen initialDate={route.params?.initialDate} />}
        </Stack.Screen>
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <AppLanguageProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        <MainNavigator />
      </AuthProvider>
    </AppLanguageProvider>
  );
}
