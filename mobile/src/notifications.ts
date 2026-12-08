import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { Item } from './types';

export const REMINDER_LEAD_KEY = 'expiry_lead_days';
export const DEFAULT_LEAD_DAYS = 3;

/** Reminders fire at 9am local time — early enough to act on during the day. */
const REMINDER_HOUR = 9;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export async function ensureNotificationSetup(): Promise<boolean> {
  if (Platform.OS === 'android') {
    // Android 8+ refuses to show anything without a channel.
    await Notifications.setNotificationChannelAsync('expiry', {
      name: 'Expiry reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

function reminderDate(expiry: string, leadDays: number): Date | null {
  const target = new Date(`${expiry}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  target.setDate(target.getDate() - leadDays);
  target.setHours(REMINDER_HOUR, 0, 0, 0);
  return target;
}

/**
 * Rebuilds the whole reminder schedule from scratch.
 *
 * Cancel-then-reschedule rather than diffing: the set is small, and it means an
 * edited or deleted item can never leave a stale notification behind.
 */
const supported = Platform.OS !== 'web';

export async function rescheduleExpiryReminders(
  items: Item[],
  leadDays: number = DEFAULT_LEAD_DAYS,
): Promise<number> {
  if (!supported) return 0;
  await Notifications.cancelAllScheduledNotificationsAsync();

  const now = Date.now();
  let scheduled = 0;

  for (const item of items) {
    if (item.type !== 'consumable' || !item.expiry) continue;

    const when = reminderDate(item.expiry, leadDays);
    // A reminder whose moment has already passed would fire immediately.
    if (!when || when.getTime() <= now) continue;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: `${item.name} expires soon`,
        body:
          leadDays === 0
            ? 'It expires today.'
            : `Use it up — it expires in ${leadDays} day${leadDays === 1 ? '' : 's'}.`,
        data: { itemId: item.id },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: when,
        channelId: 'expiry',
      },
    });
    scheduled++;
  }

  return scheduled;
}

export async function cancelAllReminders(): Promise<void> {
  if (!supported) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
}
