import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { StatusBar } from 'expo-status-bar';
import { Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { InventoryProvider } from './src/state/InventoryContext';
import { BoxesScreen } from './src/screens/BoxesScreen';
import { InventoryScreen } from './src/screens/InventoryScreen';
import { ScanScreen } from './src/screens/ScanScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { ShoppingScreen } from './src/screens/ShoppingScreen';
import { theme } from './src/theme';

const Tab = createBottomTabNavigator();

/** Reached from the Home screen, so they take no space in the tab bar. */
const HIDDEN = { tabBarButton: () => null, tabBarItemStyle: { display: 'none' as const } };

/** Tab icons are text glyphs — no icon font dependency to ship or license. */
const ICONS: Record<string, string> = {
  Inventory: '⌂',
  Scan: '⌗',
  Shopping: '☰',
};

function Tabs() {
  const { bottom } = useSafeAreaInsets();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: theme.color.accent,
        tabBarInactiveTintColor: theme.color.textMuted,
        tabBarStyle: {
          backgroundColor: theme.color.bg,
          borderTopColor: theme.color.border,
          height: 76 + bottom,
          paddingTop: 10,
          paddingBottom: 10 + bottom,
        },
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 20 }}>{ICONS[route.name] ?? '•'}</Text>,
      })}
    >
      <Tab.Screen name="Inventory" component={InventoryScreen} options={{ title: 'Home' }} />
      <Tab.Screen
        name="Scan"
        component={ScanScreen}
        options={{
          // The one primary action: a bright button with its label inside.
          tabBarShowLabel: false,
          tabBarIcon: () => (
            <View style={{ width: 168, height: 52, borderRadius: 16, backgroundColor: theme.color.accent, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: '#fff', fontSize: 20 }}>{ICONS.Scan}</Text>
              <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>Scan</Text>
            </View>
          ),
          tabBarIconStyle: { width: 168, height: 52 },
          // Wider than its neighbours: scanning is the main action.
          tabBarItemStyle: { flex: 2 },
        }}
      />
      <Tab.Screen name="Shopping" component={ShoppingScreen} />
      <Tab.Screen name="Boxes" component={BoxesScreen} options={HIDDEN} />
      <Tab.Screen name="Settings" component={SettingsScreen} options={HIDDEN} />
    </Tab.Navigator>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <InventoryProvider>
        <NavigationContainer>
          <StatusBar style="dark" />
          <Tabs />
        </NavigationContainer>
      </InventoryProvider>
    </SafeAreaProvider>
  );
}
