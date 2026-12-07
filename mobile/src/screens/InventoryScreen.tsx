import { useNavigation, type NavigationProp } from '@react-navigation/native';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, BackHandler, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { ItemForm } from '../components/ItemForm';
import { useInventory } from '../state/InventoryContext';
import { daysUntil, formatQty, stockStatus, theme } from '../theme';
import type { Item } from '../types';

/** How long the "Undo" bar stays after a Use or Bought tap. */
const UNDO_MS = 5000;

interface Undo {
  id: number;
  delta: number;
  text: string;
}

const LOW = ':low';
const NO_ROOM = 'No room';

const needsAttention = (i: Item) => stockStatus(i.current, i.min) !== 'ok';

export function InventoryScreen() {
  const { items, loading, adjust, colorForRoom, roomOf, locationLabel } = useInventory();
  const [query, setQuery] = useState('');
  /** The open room, LOW for the running-low list, or null for the room cards. */
  const [room, setRoom] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Item | null>(null);
  const [newName, setNewName] = useState('');
  const [picked, setPicked] = useState<number | null>(null);
  const [undo, setUndo] = useState<Undo | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navigation = useNavigation<NavigationProp<Record<string, undefined>>>();

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  // Tapping Home again, or Android's back button, returns to the room cards.
  useEffect(() => (navigation as any).addListener('tabPress', () => {
    setRoom(null);
    setQuery('');
  }), [navigation]);
  useEffect(() => {
    if (room === null) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setRoom(null);
      return true;
    });
    return () => sub.remove();
  }, [room]);

  const rooms = useMemo(() => {
    const byRoom = new Map<string, Item[]>();
    for (const i of items) {
      const key = roomOf(i.location) || NO_ROOM;
      byRoom.set(key, [...(byRoom.get(key) ?? []), i]);
    }
    return Array.from(byRoom.keys()).sort().map((name) => ({ name, data: byRoom.get(name)! }));
  }, [items, roomOf]);

  /** The rows to list: search results, the running-low list or one room. */
  const listed = useMemo(() => {
    const q = query.trim().toLowerCase();
    const shown = q
      ? items.filter((i) =>
          [i.name, i.category, locationLabel(i.location), i.notes].some((v) => v.toLowerCase().includes(q)))
      : room === LOW
        ? items.filter(needsAttention)
        : items.filter((i) => (roomOf(i.location) || NO_ROOM) === room);
    // What needs buying comes first.
    return [...shown].sort((a, b) => Number(needsAttention(b)) - Number(needsAttention(a)) || a.name.localeCompare(b.name));
  }, [items, query, room, roomOf, locationLabel]);

  const change = async (item: Item, delta: number, verb: string) => {
    // Stock never goes below zero, so undo only gives back what was really taken.
    const applied = Math.max(delta, -item.current);
    if (timer.current) clearTimeout(timer.current);
    setUndo({ id: item.id, delta: applied, text: `${verb} ${formatQty(Math.abs(applied), item.unit)} · ${item.name}` });
    timer.current = setTimeout(() => setUndo(null), UNDO_MS);
    await adjust(item.id, delta);
  };

  const openNew = (name = '') => {
    setEditing(null);
    setNewName(name);
    setFormOpen(true);
  };

  if (loading) {
    return (
      <View style={[s.screen, s.center]}>
        <ActivityIndicator color={theme.color.accent} />
      </View>
    );
  }

  const typed = query.trim();
  const lowCount = items.filter(needsAttention).length;
  const current = items.find((i) => i.id === picked) ?? null;
  const exists = items.some((i) => i.name.toLowerCase() === typed.toLowerCase());

  return (
    <View style={s.screen}>
      <View style={s.header}>
        {room !== null ? (
          <Pressable style={s.pill} onPress={() => setRoom(null)}>
            <Text style={s.pillText}>‹ Rooms</Text>
          </Pressable>
        ) : (
          <Text style={[s.title, s.flex]}>My home</Text>
        )}
        {room === null ? (
          <>
            <Pressable style={s.pill} onPress={() => navigation.navigate('Boxes')}>
              <Text style={s.pillText}>Boxes</Text>
            </Pressable>
            <Pressable style={s.pill} onPress={() => navigation.navigate('Settings')}>
              <Text style={s.pillText}>Settings</Text>
            </Pressable>
          </>
        ) : null}
      </View>

      <TextInput
        style={s.search}
        value={query}
        onChangeText={setQuery}
        placeholder="Search or add an item"
        placeholderTextColor={theme.color.textMuted}
        clearButtonMode="while-editing"
      />

      <ScrollView
        key={typed ? 'search' : room ?? 'rooms'}
        style={s.flex}
        contentContainerStyle={s.list}
        keyboardShouldPersistTaps="handled"
      >
        {!!typed && !exists && (
          <Pressable style={s.addRow} onPress={() => openNew(typed)}>
            <Text style={s.addRowText}>+ Add “{typed}”</Text>
          </Pressable>
        )}

        {!typed && room === null ? (
          <>
            {lowCount > 0 && (
              <Pressable style={({ pressed }) => [s.banner, pressed && s.pressed]} onPress={() => setRoom(LOW)}>
                <Text style={s.bannerCount}>{lowCount}</Text>
                <View style={s.flex}>
                  <Text style={s.bannerTitle}>Running low</Text>
                  <Text style={s.bannerText} numberOfLines={1}>
                    {items.filter(needsAttention).map((i) => i.name).join(', ')}
                  </Text>
                </View>
                <Text style={s.chevron}>›</Text>
              </Pressable>
            )}
            <View style={s.grid}>
              {rooms.map((r) => {
                const color = r.name === NO_ROOM ? theme.color.textMuted : colorForRoom(r.data[0].location);
                const low = r.data.filter(needsAttention).length;
                return (
                  <Pressable
                    key={r.name}
                    style={({ pressed }) => [s.card, { backgroundColor: color + '1F' }, pressed && s.pressed]}
                    onPress={() => setRoom(r.name)}
                  >
                    <View style={[s.badge, { backgroundColor: color }]}>
                      <Text style={s.badgeText}>{r.name.charAt(0).toUpperCase()}</Text>
                    </View>
                    <View>
                      <Text style={s.cardTitle} numberOfLines={2}>{r.name}</Text>
                      <Text style={s.meta}>{r.data.length} item{r.data.length === 1 ? '' : 's'}</Text>
                      <Text style={[s.meta, low ? s.metaLow : s.metaOk]}>{low ? `${low} to buy` : 'All stocked'}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </>
        ) : (
          <>
            {!typed && <Text style={s.roomTitle}>{room === LOW ? 'Running low' : room}</Text>}
            {listed.map((item) => (
              <Row
                key={item.id}
                item={item}
                color={item.location ? colorForRoom(item.location) : theme.color.textMuted}
                place={typed || room === LOW ? locationLabel(item.location) : ''}
                onPress={() => setPicked(item.id)}
              />
            ))}
          </>
        )}

        {!items.length && !typed && (
          <View style={s.empty}>
            <Text style={s.meta}>Nothing here yet. Tap + to add an item.</Text>
          </View>
        )}
      </ScrollView>

      {undo ? (
        <View style={s.undo}>
          <Text style={s.undoText} numberOfLines={1}>{undo.text}</Text>
          <Pressable
            hitSlop={12}
            onPress={async () => {
              setUndo(null);
              await adjust(undo.id, -undo.delta);
            }}
          >
            <Text style={s.undoAction}>Undo</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable style={s.fab} onPress={() => openNew()} accessibilityLabel="Add item">
          <Text style={s.fabText}>+</Text>
        </Pressable>
      )}

      <ItemSheet
        item={current}
        place={current ? locationLabel(current.location) : ''}
        onClose={() => setPicked(null)}
        onChange={(delta) => {
          if (current && delta) change(current, delta, delta < 0 ? 'Used' : 'Added');
        }}
        onEdit={() => {
          setPicked(null);
          setEditing(current);
          setFormOpen(true);
        }}
      />

      <ItemForm visible={formOpen} item={editing} prefillName={newName} onClose={() => setFormOpen(false)} />
    </View>
  );
}

/** What a full shelf of this item looks like: its usual restock amount. */
const fullAmount = (i: Item) => Math.max(i.restock, i.min * 2) || Math.max(i.current, 1);

function Row({ item, color, place, onPress }: { item: Item; color: string; place: string; onPress: () => void }) {
  const low = needsAttention(item);
  // A low item never looks full, even when its usual amount is tiny.
  const fill = Math.min(low ? 0.2 : 1, item.current / fullAmount(item));
  const days = daysUntil(item.expiry);
  const expiry =
    days !== null && days <= 7 ? (days < 0 ? 'Expired' : days === 0 ? 'Expires today' : `Expires in ${days}d`) : '';
  const note = [item.current <= 0 ? 'Out of stock' : low ? 'Low' : '', expiry, place].filter(Boolean).join(' · ');
  return (
    <Pressable style={({ pressed }) => [s.row, pressed && s.pressed]} onPress={onPress}>
      <View style={[s.stripe, { backgroundColor: color }]} />
      <View style={s.flex}>
        <Text style={s.name} numberOfLines={1}>{item.name}</Text>
        {!!note && <Text style={[s.meta, (low || !!expiry) && s.metaLow]} numberOfLines={1}>{note}</Text>}
      </View>
      <View style={s.level2}>
        <Text style={s.qty}>{formatQty(item.current, item.unit)}</Text>
        <View style={s.track}>
          <View style={{ width: `${fill * 100}%`, height: '100%', backgroundColor: low ? theme.color.warn : theme.color.ok }} />
        </View>
      </View>
      <Text style={s.chevron}>›</Text>
    </Pressable>
  );
}

function ItemSheet({
  item, place, onClose, onChange, onEdit,
}: {
  item: Item | null;
  place: string;
  onClose: () => void;
  onChange: (delta: number) => void;
  onEdit: () => void;
}) {
  if (!item) return null;
  const full = fullAmount(item);
  const step = item.usage || 1;
  const levels = [
    { label: 'Full', value: full },
    { label: 'Half', value: full / 2 },
    { label: 'Low', value: item.min || full * 0.15 },
    { label: 'Empty', value: 0 },
  ];
  const setTo = (value: number) => {
    onChange(Math.round((value - item.current) * 1000) / 1000);
    onClose();
  };
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <View style={s.sheet}>
        <Text style={s.sheetTitle}>{item.name}</Text>
        <Text style={s.subtitle}>{place || 'No room set'}</Text>

        <View style={s.stepper}>
          <Pressable style={s.step} onPress={() => onChange(-step)} accessibilityLabel="Use some">
            <Text style={s.stepText}>−</Text>
          </Pressable>
          <View style={s.stepMiddle}>
            <Text style={s.amount}>{formatQty(item.current, item.unit)}</Text>
            <Text style={s.meta}>steps of {formatQty(step, item.unit)}</Text>
          </View>
          <Pressable style={s.step} onPress={() => onChange(step)} accessibilityLabel="Add some">
            <Text style={s.stepText}>+</Text>
          </Pressable>
        </View>

        <Text style={s.section}>Or just say how much is left</Text>
        <View style={s.levels}>
          {levels.map((v) => (
            <Pressable key={v.label} style={({ pressed }) => [s.level, pressed && s.pressed]} onPress={() => setTo(v.value)}>
              <Text style={s.levelText}>{v.label}</Text>
            </Pressable>
          ))}
        </View>

        <Pressable style={s.editBtn} onPress={onEdit}>
          <Text style={s.editText}>Edit details</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.color.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space(2),
    paddingHorizontal: theme.space(4),
    paddingTop: theme.space(12),
  },
  title: { fontSize: 30, fontWeight: '800', color: theme.color.text, letterSpacing: -0.5 },
  subtitle: { fontSize: 14, color: theme.color.textMuted },
  pill: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: theme.space(4),
    borderRadius: theme.radius.pill,
    backgroundColor: theme.color.soft,
  },
  pillText: { fontSize: 14, fontWeight: '600', color: theme.color.text },
  search: {
    marginHorizontal: theme.space(4),
    marginTop: theme.space(3),
    marginBottom: theme.space(3),
    height: 52,
    flexShrink: 0,
    backgroundColor: theme.color.soft,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.space(4),
    fontSize: 16,
    color: theme.color.text,
  },
  list: { paddingHorizontal: theme.space(4), paddingBottom: theme.space(24) },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space(3),
    padding: theme.space(4),
    marginBottom: theme.space(3),
    borderRadius: theme.radius.lg,
    backgroundColor: theme.color.lowSoft,
  },
  bannerCount: { fontSize: 32, fontWeight: '800', color: theme.color.warn },
  bannerTitle: { fontSize: 16, fontWeight: '700', color: theme.color.text },
  bannerText: { fontSize: 13, color: theme.color.textMuted },
  chevron: { fontSize: 22, color: theme.color.textMuted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: theme.space(3) },
  card: {
    width: '48.2%',
    minHeight: 148,
    borderRadius: theme.radius.lg,
    padding: theme.space(4),
    justifyContent: 'space-between',
    gap: theme.space(3),
  },
  badge: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#fff', fontSize: 18, fontWeight: '800' },
  cardTitle: { fontSize: 17, fontWeight: '700', color: theme.color.text },
  roomTitle: { fontSize: 24, fontWeight: '800', color: theme.color.text, marginBottom: theme.space(2) },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space(3),
    minHeight: 68,
    borderBottomWidth: 1,
    borderBottomColor: theme.color.border,
  },
  stripe: { width: 6, height: 36, borderRadius: 3 },
  name: { fontSize: 16, fontWeight: '600', color: theme.color.text },
  level2: { alignItems: 'flex-end', gap: theme.space(1) },
  qty: { fontSize: 15, fontWeight: '700', color: theme.color.text },
  track: { width: 56, height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: theme.color.border },
  pressed: { opacity: 0.6 },
  meta: { fontSize: 13, color: theme.color.textMuted },
  metaLow: { color: theme.color.warn, fontWeight: '600' },
  metaOk: { color: theme.color.ok, fontWeight: '600' },
  section: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.color.textMuted,
    marginTop: theme.space(4),
    marginBottom: theme.space(2),
  },
  addRow: {
    marginTop: theme.space(2),
    padding: theme.space(4),
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.accentSoft,
  },
  addRowText: { fontSize: 16, fontWeight: '700', color: theme.color.accent },
  empty: { alignItems: 'center', paddingTop: theme.space(16) },
  backdrop: { flex: 1, backgroundColor: 'rgba(22,26,34,0.45)' },
  sheet: {
    backgroundColor: theme.color.bg,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: theme.space(5),
    paddingBottom: theme.space(8),
  },
  sheetTitle: { fontSize: 22, fontWeight: '700', color: theme.color.text },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: theme.space(3), marginTop: theme.space(4) },
  step: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: theme.color.soft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { fontSize: 28, color: theme.color.text },
  stepMiddle: { flex: 1, alignItems: 'center' },
  amount: { fontSize: 30, fontWeight: '700', color: theme.color.text },
  levels: { flexDirection: 'row', gap: theme.space(2) },
  level: {
    flex: 1,
    height: 52,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.soft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelText: { fontSize: 15, fontWeight: '600', color: theme.color.text },
  editBtn: {
    marginTop: theme.space(4),
    height: 52,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.color.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  fab: {
    position: 'absolute',
    right: theme.space(4),
    bottom: theme.space(4),
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: theme.color.accent,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
  },
  fabText: { color: '#fff', fontSize: 30, lineHeight: 34, fontWeight: '300' },
  undo: {
    position: 'absolute',
    left: theme.space(4),
    right: theme.space(4),
    bottom: theme.space(4),
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space(3),
    backgroundColor: theme.color.ink,
    borderRadius: theme.radius.md,
    padding: theme.space(4),
  },
  undoText: { flex: 1, color: '#fff', fontSize: 14 },
  undoAction: { color: '#BDBCFF', fontWeight: '700', fontSize: 15 },
});
