import { Alert, Platform, type AlertButton } from 'react-native';

/**
 * Alert.alert that also works on the website: react-native-web's version does
 * nothing at all, so there the browser's own message boxes are used instead.
 * Supports a plain message, or a Cancel button plus one action.
 */
export function showAlert(title: string, message?: string, buttons?: AlertButton[]): void {
  if (Platform.OS !== 'web') {
    Alert.alert(title, message, buttons);
    return;
  }
  const text = message ? `${title}\n\n${message}` : title;
  const action = buttons?.find((b) => b.style !== 'cancel');
  if (!action) {
    window.alert(text);
    return;
  }
  if (window.confirm(text)) action.onPress?.();
  else buttons?.find((b) => b.style === 'cancel')?.onPress?.();
}
