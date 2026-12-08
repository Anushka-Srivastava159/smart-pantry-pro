import { createContext, useContext } from 'react';

/** The user's choice in Settings. */
export type ThemeMode = 'system' | 'light' | 'dark';
export const THEME_KEY = 'themeMode';

export const ThemeModeContext = createContext<{ mode: ThemeMode; setMode: (m: ThemeMode) => void;
  /** Colours the whole app after the open room; null goes back to neutral. */
  setRoomAccent: (colour: string | null) => void;
}>({
  mode: 'system',
  setMode: () => {},
  setRoomAccent: () => {},
});
export const useThemeMode = () => useContext(ThemeModeContext);
