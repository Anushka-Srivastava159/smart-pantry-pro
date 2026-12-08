import {
  DefaultTheme, NavigationContainer, createNavigationContainerRef, type NavigationState,
} from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import {
  Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold, useFonts,
} from '@expo-google-fonts/inter';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from './src/components/Icon';
import { ItemForm } from './src/components/ItemForm';
import * as db from './src/db';
import { BoxesScreen } from './src/screens/BoxesScreen';
import { InventoryScreen } from './src/screens/InventoryScreen';
import { ScanScreen } from './src/screens/ScanScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { ShoppingScreen } from './src/screens/ShoppingScreen';
import { InventoryProvider } from './src/state/InventoryContext';
import { setAccent, setScheme, theme, themed } from './src/theme';
import { THEME_KEY, ThemeModeContext, type ThemeMode } from './src/themeMode';

const Tab = createBottomTabNavigator();
const navigationRef = createNavigationContainerRef<Record<string, undefined>>();

/** Where the user was, so that changing theme (which remounts the screens) keeps the page. */
let lastNavState: NavigationState | undefined;

/** Reached from the Home screen or the Add button, so they take no tab of their own. */
const HIDDEN = { tabBarButton: () => null, tabBarItemStyle: { display: 'none' as const } };

const TAB_ICONS: Record<string, string> = { Inventory: 'home', Shopping: 'cart' };

function Tabs({ onAdd }: { onAdd: () => void }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: theme.color.text,
        tabBarInactiveTintColor: theme.color.textMuted,
        tabBarStyle: {
          backgroundColor: theme.color.surface,
          borderTopColor: theme.color.border,
          height: 76 + bottom,
          paddingTop: 10,
          paddingBottom: 10 + bottom,
        },
        tabBarLabelStyle: { fontFamily: theme.font.semibold, fontSize: theme.size.xs },
        tabBarIcon: ({ focused }) => (
          <View style={{ opacity: focused ? 1 : 0.55 }}>
            <Icon name={TAB_ICONS[route.name] ?? 'home'} size={26} />
          </View>
        ),
      })}
    >
      <Tab.Screen name="Inventory" component={InventoryScreen} options={{ title: 'Home' }} />
      {/* The middle slot is the one Add button; the scanner opens from it. */}
      <Tab.Screen
        name="Scan"
        component={ScanScreen}
        options={{
          tabBarItemStyle: { flex: 2 },
          tabBarButton: () => (
            <View style={s.addSlot}>
              <Pressable style={({ pressed }) => [s.add, pressed && s.pressed]} onPress={onAdd}>
                <Text style={s.addText}>+  Add</Text>
              </Pressable>
            </View>
          ),
        }}
      />
      <Tab.Screen name="Shopping" component={ShoppingScreen} />
      <Tab.Screen name="Boxes" component={BoxesScreen} options={HIDDEN} />
      <Tab.Screen name="Settings" component={SettingsScreen} options={HIDDEN} />
    </Tab.Navigator>
  );
}

function AddSheet({ visible, onClose, onScan, onType }: {
  visible: boolean;
  onClose: () => void;
  onScan: () => void;
  onType: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <View style={s.sheet}>
        <Text style={s.sheetTitle}>Add or update</Text>
        <Pressable style={({ pressed }) => [s.choice, pressed && s.pressed]} onPress={onScan}>
          <Text style={s.choiceText}>Scan a code</Text>
          <Text style={s.choiceHint}>QR or barcode on a box or packet</Text>
        </Pressable>
        <Pressable style={({ pressed }) => [s.choice, pressed && s.pressed]} onPress={onType}>
          <Text style={s.choiceText}>Type it in</Text>
          <Text style={s.choiceHint}>A new item by name</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

export default function App() {
  const [fontsReady] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold });
  const system = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('light');
  const [choosing, setChoosing] = useState(false);
  const [typing, setTyping] = useState(false);
  const [roomAccent, setRoomAccent] = useState<string | null>(null);

  useEffect(() => {
    db.getSetting(THEME_KEY, 'light').then((v) => setModeState(v as ThemeMode));
  }, []);

  const scheme = mode === 'system' ? (system === 'dark' ? 'dark' : 'light') : mode;
  setScheme(scheme);
  setAccent(roomAccent);

  const setMode = (next: ThemeMode) => {
    setModeState(next);
    db.setSetting(THEME_KEY, next);
  };

  // A blank frame for a moment beats text that jumps when the font arrives.
  if (!fontsReady) return null;

  return (
    <SafeAreaProvider>
      <ThemeModeContext.Provider value={{ mode, setMode, setRoomAccent }}>
        <InventoryProvider>
          <View key={scheme} style={s.root}>
            <NavigationContainer
              ref={navigationRef}
              initialState={lastNavState}
              onStateChange={(state) => (lastNavState = state)}
              theme={{ ...DefaultTheme, colors: { ...DefaultTheme.colors, background: theme.color.bg } }}
            >
              <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
              <Tabs onAdd={() => setChoosing(true)} />
            </NavigationContainer>
            <AddSheet
              visible={choosing}
              onClose={() => setChoosing(false)}
              onScan={() => {
                setChoosing(false);
                navigationRef.navigate('Scan');
              }}
              onType={() => {
                setChoosing(false);
                setTyping(true);
              }}
            />
            <ItemForm visible={typing} item={null} onClose={() => setTyping(false)} />
          </View>
        </InventoryProvider>
      </ThemeModeContext.Provider>
    </SafeAreaProvider>
  );
}

const s = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.color.bg },
  pressed: { opacity: 0.7 },
  addSlot: { flex: 2, alignItems: 'center', justifyContent: 'center' },
  add: {
    width: 156,
    height: 42,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.color.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addText: { fontFamily: theme.font.bold, color: theme.color.accent, fontSize: theme.size.base },
  backdrop: { flex: 1, backgroundColor: theme.color.overlay },
  sheet: {
    backgroundColor: theme.color.bg,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: theme.space(5),
    paddingBottom: theme.space(8),
    gap: theme.space(3),
  },
  sheetTitle: { fontFamily: theme.font.bold, fontSize: theme.size.h2, color: theme.color.text },
  choice: { backgroundColor: theme.color.surface, borderRadius: theme.radius.lg, padding: theme.space(4) },
  choiceText: { fontFamily: theme.font.bold, fontSize: theme.size.xl, color: theme.color.text },
  choiceHint: { fontFamily: theme.font.regular, fontSize: theme.size.sm, color: theme.color.textMuted },
}));
