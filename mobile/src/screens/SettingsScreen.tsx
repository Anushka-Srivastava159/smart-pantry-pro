import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, Text, View,
} from 'react-native';
import { BackHome } from '../components/BackHome';
import { showAlert } from '../dialog';
import { exportBackup, importBackup } from '../backup';
import * as db from '../db';
import {
  DEFAULT_LEAD_DAYS, REMINDER_LEAD_KEY, cancelAllReminders,
  ensureNotificationSetup, rescheduleExpiryReminders,
} from '../notifications';
import { useInventory } from '../state/InventoryContext';
import { ROOM_PALETTE, theme } from '../theme';

const REMINDERS_ON_KEY = 'expiry_reminders_on';
const LEAD_CHOICES = [1, 3, 7];

export function SettingsScreen() {
  const { items, reload, locations, colorForRoom, setRoomColor } = useInventory();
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
    <ScrollView style={s.screen} contentContainerStyle={s.body}>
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

      <Section title="Room colours">
        <Text style={s.sectionHint}>
          Each room (where an item lives) gets its own colour on the Inventory list.
        </Text>
        {locations.map((room) => (
          <View key={room} style={s.roomRow}>
            <View style={s.roomNameRow}>
              <View style={[s.roomDot, { backgroundColor: colorForRoom(room) }]} />
              <Text style={s.rowLabel}>{room}</Text>
            </View>
            <View style={s.swatches}>
              {ROOM_PALETTE.map((c) => (
                <Pressable
                  key={c}
                  onPress={() => setRoomColor(room, c)}
                  style={[
                    s.swatch,
                    { backgroundColor: c },
                    colorForRoom(room).toLowerCase() === c.toLowerCase() && s.swatchActive,
                  ]}
                />
              ))}
            </View>
          </View>
        ))}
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

const s = StyleSheet.create({
  roomRow: { marginTop: theme.space(3) },
  roomNameRow: { flexDirection: 'row', alignItems: 'center', gap: theme.space(2) },
  roomDot: { width: 12, height: 12, borderRadius: 6 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.space(2), marginTop: theme.space(2) },
  swatch: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: 'transparent' },
  swatchActive: { borderColor: theme.color.text },
  screen: { flex: 1, backgroundColor: theme.color.bg },
  body: { padding: theme.space(4), paddingTop: theme.space(14), paddingBottom: theme.space(16) },
  flex: { flex: 1 },
  title: {
    fontSize: 30,
    fontWeight: '700',
    color: theme.color.text,
    letterSpacing: -0.5,
    marginBottom: theme.space(5),
  },
  section: { marginBottom: theme.space(6) },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.color.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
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
  sectionHint: { fontSize: 13, color: theme.color.textMuted, lineHeight: 19 },
  row: { flexDirection: 'row', alignItems: 'center', gap: theme.space(3) },
  rowLabel: { fontSize: 15, fontWeight: '600', color: theme.color.text },
  rowHint: { fontSize: 13, color: theme.color.textMuted, marginTop: 2 },
  leadRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.color.border,
    paddingTop: theme.space(3),
    gap: theme.space(2),
  },
  chips: { flexDirection: 'row', gap: theme.space(2), flexWrap: 'wrap' },
  chip: {
    paddingHorizontal: theme.space(3),
    paddingVertical: theme.space(2),
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.color.border,
  },
  chipActive: { backgroundColor: theme.color.accentSoft, borderColor: theme.color.accent },
  chipText: { fontSize: 13, color: theme.color.textMuted },
  chipTextActive: { color: theme.color.accent, fontWeight: '600' },
  btn: { paddingVertical: theme.space(3.5), borderRadius: theme.radius.md, alignItems: 'center' },
  btnPrimary: { backgroundColor: theme.color.accent },
  btnPrimaryText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  btnGhost: { borderWidth: 1, borderColor: theme.color.border },
  btnGhostText: { color: theme.color.text, fontWeight: '600', fontSize: 15 },
  busy: { position: 'absolute', top: theme.space(16), right: theme.space(6) },
});
