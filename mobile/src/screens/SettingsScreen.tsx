import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, Text, View,
} from 'react-native';
import { BackHome } from '../components/BackHome';
import { Icon } from '../components/Icon';
import { showAlert } from '../dialog';
import { exportBackup, importBackup } from '../backup';
import * as db from '../db';
import {
  DEFAULT_LEAD_DAYS, REMINDER_LEAD_KEY, cancelAllReminders,
  ensureNotificationSetup, rescheduleExpiryReminders,
} from '../notifications';
import { Background } from '../components/Background';
import { useInventory } from '../state/InventoryContext';
import { theme, themed } from '../theme';
import { useThemeMode, type ThemeMode } from '../themeMode';

const THEME_CHOICES: { value: ThemeMode; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];
const REMINDERS_ON_KEY = 'expiry_reminders_on';
const LEAD_CHOICES = [1, 3, 7];

export function SettingsScreen() {
  const { items, boxes, reload } = useInventory();
  const navigation = useNavigation<NavigationProp<Record<string, undefined>>>();
  const { mode, setMode } = useThemeMode();
  const [remindersOn, setRemindersOn] = useState(false);
  const [leadDays, setLeadDays] = useState(DEFAULT_LEAD_DAYS);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const [on, lead] = await Promise.all([
        db.getSetting(REMINDERS_ON_KEY, 'false'),
        db.getSetting(REMINDER_LEAD_KEY, String(DEFAULT_LEAD_DAYS)),
      ]);
      setRemindersOn(on === 'true');
      setLeadDays(parseInt(lead, 10) || DEFAULT_LEAD_DAYS);
      setReady(true);
    })();
  }, []);

  // Any change to items, the lead time, or the toggle rebuilds the schedule.
  useEffect(() => {
    if (!ready) return;
    if (!remindersOn) {
      cancelAllReminders();
      return;
    }
    rescheduleExpiryReminders(items, leadDays);
  }, [ready, remindersOn, leadDays, items]);

  const toggleReminders = async (next: boolean) => {
    if (next) {
      const granted = await ensureNotificationSetup();
      if (!granted) {
        showAlert(
          'Notifications blocked',
          'Turn notifications on for Home Inventory in your phone settings, then try again.',
        );
        return;
      }
    }
    setRemindersOn(next);
    await db.setSetting(REMINDERS_ON_KEY, String(next));
  };

  const changeLead = async (days: number) => {
    setLeadDays(days);
    await db.setSetting(REMINDER_LEAD_KEY, String(days));
  };

  const doExport = async () => {
    setBusy(true);
    try {
      const res = await exportBackup();
      if (!res.shared) {
        showAlert('Sharing unavailable', 'This device cannot open the share sheet.');
      }
    } catch (e) {
      showAlert('Export failed', String(e));
    } finally {
      setBusy(false);
    }
  };

  const doImport = () => {
    showAlert(
      'Restore from backup',
      'This replaces everything currently in the app with the contents of the file you pick. It cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Choose file',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              const res = await importBackup();
              if (res) {
                await reload();
                showAlert('Restored', `${res.count} items loaded.`);
              }
            } catch (e) {
              showAlert('Import failed', e instanceof Error ? e.message : String(e));
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    );
  };

  const expiringTracked = items.filter((i) => i.type === 'consumable' && i.expiry).length;

  return (
    <View style={s.screen}>
      <Background />
    <ScrollView contentContainerStyle={s.body}>
      <BackHome />
      <Text style={s.title}>Settings</Text>

      <Section title="Expiry reminders">
        <View style={s.row}>
          <View style={s.flex}>
            <Text style={s.rowLabel}>Remind me before food expires</Text>
            <Text style={s.rowHint}>
              {expiringTracked === 0
                ? 'No items have an expiry date yet.'
                : `${expiringTracked} item${expiringTracked === 1 ? '' : 's'} with an expiry date.`}
            </Text>
          </View>
          <Switch
            value={remindersOn}
            onValueChange={toggleReminders}
            trackColor={{ true: theme.color.accent }}
          />
        </View>

        {remindersOn && (
          <View style={s.leadRow}>
            <Text style={s.rowLabel}>Warn me</Text>
            <View style={s.chips}>
              {LEAD_CHOICES.map((d) => (
                <Pressable
                  key={d}
                  style={[s.chip, d === leadDays && s.chipActive]}
                  onPress={() => changeLead(d)}
                >
                  <Text style={[s.chipText, d === leadDays && s.chipTextActive]}>
                    {d} day{d === 1 ? '' : 's'} before
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}
      </Section>

      <Section title="Appearance">
        <View style={s.chips}>
          {THEME_CHOICES.map((t) => (
            <Pressable
              key={t.value}
              style={[s.chip, t.value === mode && s.chipActive]}
              onPress={() => setMode(t.value)}
              accessibilityState={{ selected: t.value === mode }}
            >
              <Text style={[s.chipText, t.value === mode && s.chipTextActive]}>{t.label}</Text>
            </Pressable>
          ))}
        </View>
      </Section>

      <Section title="Storage">
        <Pressable style={s.row} onPress={() => navigation.navigate('Boxes')} accessibilityRole="button">
          <Icon name="box" size={32} />
          <View style={s.flex}>
            <Text style={s.rowLabel}>Storage boxes</Text>
            <Text style={s.rowHint}>
              {boxes.length === 0
                ? 'Make boxes and get their codes for QR labels.'
                : `${boxes.length} box${boxes.length === 1 ? '' : 'es'} · add more or see what is inside`}
            </Text>
          </View>
          <Text style={s.chevron}>›</Text>
        </Pressable>
      </Section>

      <Section title="Backup">
        <Text style={s.sectionHint}>
          Everything lives on this phone only. Export regularly — a lost phone means a lost
          inventory otherwise.
        </Text>
        <Pressable style={[s.btn, s.btnPrimary]} onPress={doExport} disabled={busy}>
          <Text style={s.btnPrimaryText}>Export backup</Text>
        </Pressable>
        <Pressable style={[s.btn, s.btnGhost]} onPress={doImport} disabled={busy}>
          <Text style={s.btnGhostText}>Restore from file</Text>
        </Pressable>
        <Text style={s.sectionHint}>
          Restore also accepts a JSON export from the old browser version.
        </Text>
      </Section>

      <Section title="About">
        <Text style={s.sectionHint}>
          {items.length} items tracked · data stored on device
        </Text>
      </Section>

      {busy && (
        <View style={s.busy}>
          <ActivityIndicator color={theme.color.accent} />
        </View>
      )}
    </ScrollView>
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={s.section}>
      <Text style={s.sectionTitle}>{title}</Text>
      <View style={s.card}>{children}</View>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.color.bg },
  body: { ...theme.column, padding: theme.space(4), paddingTop: theme.space(14), paddingBottom: theme.space(16) },
  flex: { flex: 1 },
  title: { fontFamily: theme.font.bold, fontSize: theme.size.h1,
    color: theme.color.text,
    letterSpacing: -0.5,
    marginBottom: theme.space(5),
  },
  section: { marginBottom: theme.space(6) },
  sectionTitle: { fontFamily: theme.font.bold, fontSize: theme.size.sm,
    color: theme.color.textMuted,
    marginBottom: theme.space(2),
  },
  card: {
    backgroundColor: theme.color.surface,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.lg,
    padding: theme.space(4),
    gap: theme.space(3),
  },
  sectionHint: { fontFamily: theme.font.regular, fontSize: theme.size.sm, color: theme.color.textMuted, lineHeight: 19 },
  row: { flexDirection: 'row', alignItems: 'center', gap: theme.space(3) },
  rowLabel: { fontFamily: theme.font.semibold, fontSize: theme.size.base, color: theme.color.text },
  rowHint: { fontFamily: theme.font.regular, fontSize: theme.size.sm, color: theme.color.textMuted, marginTop: 2 },
  chevron: { fontFamily: theme.font.regular, fontSize: theme.size.h2, color: theme.color.textMuted },
  leadRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.color.border,
    paddingTop: theme.space(3),
    gap: theme.space(2),
  },
  chips: { flexDirection: 'row', gap: theme.space(2), flexWrap: 'wrap' },
  chip: {
    paddingHorizontal: theme.space(3),
    paddingVertical: theme.space(3),
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.color.border,
  },
  chipActive: { backgroundColor: theme.color.accentSoft, borderColor: theme.color.accent },
  chipText: { fontFamily: theme.font.regular, fontSize: theme.size.sm, color: theme.color.textMuted },
  chipTextActive: { fontFamily: theme.font.semibold, color: theme.color.accent },
  btn: { paddingVertical: theme.space(3.5), borderRadius: theme.radius.md, alignItems: 'center' },
  btnPrimary: { backgroundColor: theme.color.accent },
  btnPrimaryText: { fontFamily: theme.font.bold, color: theme.color.onAccent, fontSize: theme.size.base },
  btnGhost: { borderWidth: 1, borderColor: theme.color.border },
  btnGhostText: { fontFamily: theme.font.semibold, color: theme.color.text, fontSize: theme.size.base },
  busy: { position: 'absolute', top: theme.space(16), right: theme.space(6) },
}));
