import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { StatusBar } from 'expo-status-bar';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { InventoryProvider } from './src/state/InventoryContext';
import { BoxesScreen } from './src/screens/BoxesScreen';
import { InventoryScreen } from './src/screens/InventoryScreen';
import { ScanScreen } from './src/screens/ScanScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { ShoppingScreen } from './src/screens/ShoppingScreen';
import { theme } from './src/theme';

const Tab = createBottomTabNavigator();

/** Tab icons are text glyphs — no icon font dependency to ship or license. */
const ICONS: Record<string, string> = {
  Inventory: '▤',
  Boxes: '▣',
  Shopping: '☰',
  Scan: '⌗',
  Settings: '⚙',
};

export default function App() {
  return (
    <SafeAreaProvider>
      <InventoryProvider>
        <NavigationContainer>
          <StatusBar style="dark" />
          <Tab.Navigator
            screenOptions={({ route }) => ({
              headerShown: false,
              tabBarActiveTintColor: theme.color.accent,
              tabBarInactiveTintColor: theme.color.textMuted,
              tabBarStyle: {
                backgroundColor: theme.color.surface,
                borderTopColor: theme.color.border,
                height: 62,
                paddingBottom: 8,
                paddingTop: 6,
              },
              tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
              tabBarIcon: ({ color }) => (
                <Text style={{ color, fontSize: 18 }}>{ICONS[route.name] ?? '•'}</Text>
              ),
            })}
          >
            <Tab.Screen name="Inventory" component={InventoryScreen} />
            <Tab.Screen name="Boxes" component={BoxesScreen} />
            <Tab.Screen name="Shopping" component={ShoppingScreen} />
            <Tab.Screen name="Scan" component={ScanScreen} />
            <Tab.Screen name="Settings" component={SettingsScreen} />
          </Tab.Navigator>
        </NavigationContainer>
      </InventoryProvider>
    </SafeAreaProvider>
  );
}
