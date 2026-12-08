import { Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import { theme } from '../theme';
import { useThemeMode } from '../themeMode';

/**
 * The page's soft gradient, in the open room's colour. Place it first inside a
 * screen. Drawn by React Native itself, so no extra native module is needed.
 */
export function Background() {
  // Subscribing re-draws this when the theme or the open room changes.
  useThemeMode();
  const image = `linear-gradient(165deg, ${theme.color.gradient.join(', ')})`;
  const fill = (
    Platform.OS === 'web' ? { backgroundImage: image } : { experimental_backgroundImage: image }
  ) as ViewStyle;
  return <View style={[StyleSheet.absoluteFill, s.wash, fill]} />;
}

const s = StyleSheet.create({ wash: { pointerEvents: 'none' } });
