import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { Pressable, StyleSheet, Text } from 'react-native';
import { theme, themed } from '../theme';

/** The way back from screens that have no tab of their own: Home, or the screen named. */
export function BackHome({ to = 'Inventory', label = 'Home' }: { to?: string; label?: string }) {
  const navigation = useNavigation<NavigationProp<Record<string, undefined>>>();
  return (
    <Pressable style={s.btn} onPress={() => navigation.navigate(to)} hitSlop={8}>
      <Text style={s.text}>‹ {label}</Text>
    </Pressable>
  );
}

const s = themed(() => StyleSheet.create({
  btn: { alignSelf: 'flex-start', paddingVertical: theme.space(1) },
  text: { fontFamily: theme.font.semibold, fontSize: theme.size.lg, color: theme.color.accent },
}));
