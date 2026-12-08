import { useIsFocused, useNavigation, type NavigationProp } from '@react-navigation/native';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, BackHandler, type LayoutChangeEvent, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { Icon } from '../components/Icon';
import { IconTile } from '../components/ItemPicture';
import { ItemForm } from '../components/ItemForm';
import starterData from '../db/starter-data.json';
import { categoryIcon, roomIcon } from '../pictures';
import { useThemeMode } from '../themeMode';
import { Background } from '../components/Background';
import { useInventory } from '../state/InventoryContext';
import { daysUntil, formatQty, stockStatus, theme, themed } from '../theme';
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

/** A room's own spots, such as the fridge in the kitchen. */
const spotsIn = (room: string) =>
  Object.entries(starterData.locationRooms as Record<string, string>)
    .filter(([, r]) => r === room)
    .map(([spot]) => spot);

const needsAttention = (i: Item) => stockStatus(i.current, i.min) !== 'ok';

export function InventoryScreen() {
  const { items, boxes, loading, adjust, colorForRoom, roomOf, locationLabel } = useInventory();
  const [query, setQuery] = useState('');
  /** The open room, LOW for the running-low list, or null for the room cards. */
  const [room, setRoom] = useState<string | null>(null);
  /** A spot picked inside the open room, or null to show the whole room. */
  const [spotPick, setSpotPick] = useState<{ room: string | null; spot: string | null }>({ room: null, spot: null });
  // A spot belongs to the room it was picked in.
  const spot = spotPick.room === room ? spotPick.spot : null;
  const setSpot = (next: string | null) => setSpotPick({ room, spot: next });
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Item | null>(null);
  const [newName, setNewName] = useState('');
  const [picked, setPicked] = useState<number | null>(null);
  const [undo, setUndo] = useState<Undo | null>(null);
  /** Category groups the user opened, as "room|category". Groups start closed. */
  const [opened, setOpened] = useState<Set<string>>(() => new Set());
  const toggleGroup = (key: string) =>
    setOpened((prev) => {
      const next = new Set(prev);
      if (!next.delete(key)) next.add(key);
      return next;
    });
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
        : items.filter((i) => (roomOf(i.location) || NO_ROOM) === room && (!spot || i.location === spot));
    // What needs buying comes first.
    return [...shown].sort((a, b) => Number(needsAttention(b)) - Number(needsAttention(a)) || a.name.localeCompare(b.name));
  }, [items, query, room, spot, roomOf, locationLabel]);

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

  // Inside a room, the whole app wears that room's colour.
  const focused = useIsFocused();
  // The grid measures itself, then fits as many cards a row as it can (three on a phone).
  const [gridWidth, setGridWidth] = useState(0);
  const { setRoomAccent } = useThemeMode();
  const accent = focused && room && room !== LOW && room !== NO_ROOM ? colorForRoom(room) : null;
  useEffect(() => setRoomAccent(accent), [accent, setRoomAccent]);

  if (loading) {
    return (
      <View style={[s.screen, s.center]}>
        <ActivityIndicator color={theme.color.accent} />
      </View>
    );
  }

  const typed = query.trim();
  const gap = theme.space(3);
  // At least three a row; on a wide screen a short row stretches to fill it instead of leaving a hole.
  const cardFor = (count: number) => {
    if (!gridWidth) return s.cardFallback;
    const fits = Math.floor((gridWidth + gap) / (theme.cardMin + gap));
    const columns = Math.max(3, Math.min(fits, count));
    // Rounded down so rounding never pushes the last card onto a new row.
    return { width: Math.floor((gridWidth - gap * (columns - 1)) / columns) };
  };
  const measure = (e: LayoutChangeEvent) => setGridWidth(e.nativeEvent.layout.width);
  const boxSpots = room ? boxes.filter((b) => b.room === room).map((b) => b.code) : [];
  const spots = room && room !== LOW && room !== NO_ROOM ? [room, ...spotsIn(room), ...boxSpots] : [];
  const lowCount = items.filter(needsAttention).length;
  const groups = Array.from(new Set(listed.map((i) => i.category || 'Other')))
    .sort()
    .map((category) => [category, listed.filter((i) => (i.category || 'Other') === category)] as const);
  const current = items.find((i) => i.id === picked) ?? null;
  const exists = items.some((i) => i.name.toLowerCase() === typed.toLowerCase());

  return (
    <View style={s.screen}>
      <Background />
      <View style={theme.column}>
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
            <Pressable
              style={[s.pill, s.iconPill]}
              onPress={() => navigation.navigate('Settings')}
              accessibilityRole="button"
              accessibilityLabel="Settings"
            >
              <Icon name="gear" size={24} />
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
      </View>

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
            <View style={s.grid} onLayout={measure}>
              {rooms.map((r) => {
                const low = r.data.filter(needsAttention).length;
                return (
                  <PlaceCard
                    key={r.name}
                    icon={roomIcon(r.name)}
                    title={r.name}
                    count={r.data.length}
                    status={low ? `${low} to buy` : 'All stocked'}
                    low={low > 0}
                    style={cardFor(rooms.length)}
                    onPress={() => setRoom(r.name)}
                  />
                );
              })}
            </View>
          </>
        ) : (
          <>
            {!typed && <Text style={s.roomTitle}>{room === LOW ? 'Running low' : room}</Text>}
            {!typed && spots.length > 1 && (
              <View style={[s.grid, s.spots]} onLayout={measure}>
                {spots.map((place) => {
                  const active = spot === place;
                  const box = boxes.find((b) => b.code === place);
                  return (
                    <PlaceCard
                      key={place}
                      icon={box ? 'box' : place === room ? 'shelf' : roomIcon(place)}
                      title={box ? box.name : place === room ? 'Shelves' : place}
                      count={items.filter((i) => i.location === place).length}
                      active={active}
                      style={cardFor(spots.length)}
                      onPress={() => setSpot(active ? null : place)}
                    />
                  );
                })}
              </View>
            )}
            {groups.map(([category, rows]) => {
              const key = `${room}|${category}`;
              // Search results, the running-low list and a lone group are short, so they stay open.
              const alwaysOpen = !!typed || room === LOW || groups.length === 1;
              const open = alwaysOpen || opened.has(key);
              const low = rows.filter(needsAttention).length;
              return (
                <View key={category}>
                  <Pressable
                    style={({ pressed }) => [s.groupHead, pressed && s.pressed]}
                    onPress={() => toggleGroup(key)}
                    disabled={alwaysOpen}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: open }}
                  >
                    <IconTile name={categoryIcon(category)} />
                    <View style={s.flex}>
                      <Text style={s.group}>{category}</Text>
                      <Text style={[s.meta, low > 0 && s.metaLow]}>
                        {rows.length} item{rows.length === 1 ? '' : 's'}{low ? ` · ${low} to buy` : ''}
                      </Text>
                    </View>
                    {!alwaysOpen && <Text style={[s.chevron, open && s.chevronOpen]}>›</Text>}
                  </Pressable>
                  {open && rows.map((item) => (
                    <Row
                      key={item.id}
                      item={item}
                      place={typed || room === LOW ? locationLabel(item.location) : ''}
                      onPress={() => setPicked(item.id)}
                    />
                  ))}
                </View>
              );
            })}
          </>
        )}

        {!items.length && !typed && (
          <View style={s.empty}>
            <Text style={s.meta}>Nothing here yet. Tap Add to start.</Text>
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
      ) : null}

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

/** A room, or a spot inside one: the same card everywhere. */
function PlaceCard({ icon, title, count, status, low, active, style, onPress }: {
  icon: string;
  title: string;
  count: number;
  status?: string;
  low?: boolean;
  active?: boolean;
  style: object;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={({ pressed }) => [s.place, style, active && s.placeActive, pressed && s.pressed]}
      onPress={onPress}
      accessibilityState={{ selected: !!active }}
    >
      <Icon name={icon} size={36} />
      <Text style={s.placeTitle} numberOfLines={1}>{title}</Text>
      <Text style={s.meta}>{count} item{count === 1 ? '' : 's'}</Text>
      {!!status && <Text style={[s.meta, low ? s.metaLow : s.metaOk]}>{status}</Text>}
    </Pressable>
  );
}

function Row({ item, place, onPress }: { item: Item; place: string; onPress: () => void }) {
  const low = needsAttention(item);
  // A low item never looks full, even when its usual amount is tiny.
  const fill = Math.min(low ? 0.2 : 1, item.current / fullAmount(item));
  const days = daysUntil(item.expiry);
  const expiry =
    days !== null && days <= 7 ? (days < 0 ? 'Expired' : days === 0 ? 'Expires today' : `Expires in ${days}d`) : '';
  const note = [item.current <= 0 ? 'Out of stock' : low ? 'Low' : '', expiry, place].filter(Boolean).join(' · ');
  return (
    <Pressable style={({ pressed }) => [s.row, pressed && s.pressed]} onPress={onPress}>
      <View style={s.flex}>
        <Text style={s.name} numberOfLines={2}>{item.name}</Text>
        {!!note && <Text style={[s.meta, (low || !!expiry) && s.metaLow]} numberOfLines={1}>{note}</Text>}
      </View>
      <View style={s.level2}>
        <Text style={s.qty}>{formatQty(item.current, item.unit)}</Text>
        <View style={s.track}>
          <View style={{ width: `${fill * 100}%`, height: '100%', backgroundColor: low ? theme.color.warn : theme.color.accent }} />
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

const s = themed(() => StyleSheet.create({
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
  title: { fontFamily: theme.font.heavy, fontSize: theme.size.h1, color: theme.color.text, letterSpacing: -0.5 },
  subtitle: { fontFamily: theme.font.regular, fontSize: theme.size.md, color: theme.color.textMuted },
  pill: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: theme.space(4),
    borderRadius: theme.radius.pill,
    backgroundColor: theme.color.soft,
  },
  // Round, the same height as the text pills.
  iconPill: { width: 48, paddingHorizontal: 0, alignItems: 'center' },
  pillText: { fontFamily: theme.font.semibold, fontSize: theme.size.md, color: theme.color.text },
  search: {
    fontFamily: theme.font.regular,
    marginHorizontal: theme.space(4),
    marginTop: theme.space(3),
    marginBottom: theme.space(3),
    height: 52,
    flexShrink: 0,
    // Without this the web draws the input underneath the gradient.
    position: 'relative',
    backgroundColor: theme.color.soft,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.space(4),
    fontSize: theme.size.lg,
    color: theme.color.text,
  },
  list: { ...theme.column, paddingHorizontal: theme.space(4), paddingBottom: theme.space(24) },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space(3),
    padding: theme.space(4),
    marginBottom: theme.space(3),
    borderRadius: theme.radius.lg,
    backgroundColor: theme.color.lowSoft,
  },
  bannerCount: { fontFamily: theme.font.heavy, fontSize: theme.size.display, color: theme.color.warn },
  bannerTitle: { fontFamily: theme.font.bold, fontSize: theme.size.lg, color: theme.color.text },
  bannerText: { fontFamily: theme.font.regular, fontSize: theme.size.sm, color: theme.color.textMuted },
  chevron: { fontFamily: theme.font.regular, fontSize: theme.size.h2, color: theme.color.textMuted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.space(3) },
  place: {
    padding: theme.space(3),
    gap: theme.space(1),
    borderRadius: theme.radius.md,
    borderWidth: 2,
    borderColor: theme.color.glassEdge,
    backgroundColor: theme.color.glass,
  },
  placeActive: { borderColor: theme.color.accent, backgroundColor: theme.color.accentSoft },
  placeTitle: { fontFamily: theme.font.semibold, fontSize: theme.size.base, color: theme.color.text, marginTop: theme.space(1) },
  cardFallback: { width: '31%' },
  spots: { marginBottom: theme.space(1) },
  // The category's picture sits on its heading once, not on every row under it.
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: theme.space(3), marginTop: theme.space(3), paddingVertical: theme.space(1) },
  chevronOpen: { transform: [{ rotate: '90deg' }] },
  group: { fontFamily: theme.font.semibold, fontSize: theme.size.xl, color: theme.color.text },
  roomTitle: { fontFamily: theme.font.heavy, fontSize: theme.size.h2, color: theme.color.text, marginBottom: theme.space(2) },
  row: { ...theme.listRow, marginTop: theme.space(2) },
  name: { fontFamily: theme.font.semibold, fontSize: theme.size.lg, color: theme.color.text },
  level2: { alignItems: 'flex-end', gap: theme.space(1) },
  qty: { fontFamily: theme.font.bold, fontSize: theme.size.base, color: theme.color.text },
  track: { width: 56, height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: theme.color.border },
  pressed: { opacity: 0.6 },
  meta: { fontFamily: theme.font.regular, fontSize: theme.size.sm, color: theme.color.textMuted },
  metaLow: { fontFamily: theme.font.semibold, color: theme.color.warn },
  metaOk: { fontFamily: theme.font.semibold, color: theme.color.ok },
  section: {
    fontFamily: theme.font.bold,
    fontSize: theme.size.md,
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
  addRowText: { fontFamily: theme.font.bold, fontSize: theme.size.lg, color: theme.color.accent },
  empty: { alignItems: 'center', paddingTop: theme.space(16) },
  backdrop: { flex: 1, backgroundColor: theme.color.overlay },
  sheet: {
    backgroundColor: theme.color.bg,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: theme.space(5),
    paddingBottom: theme.space(8),
  },
  sheetTitle: { fontFamily: theme.font.bold, fontSize: theme.size.h2, color: theme.color.text },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: theme.space(3), marginTop: theme.space(4) },
  step: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: theme.color.soft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { fontFamily: theme.font.regular, fontSize: theme.size.h1, color: theme.color.text },
  stepMiddle: { flex: 1, alignItems: 'center' },
  amount: { fontFamily: theme.font.bold, fontSize: theme.size.h1, color: theme.color.text },
  levels: { flexDirection: 'row', gap: theme.space(2) },
  level: {
    flex: 1,
    height: 52,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.soft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelText: { fontFamily: theme.font.semibold, fontSize: theme.size.base, color: theme.color.text },
  editBtn: {
    marginTop: theme.space(4),
    height: 52,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.color.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editText: { fontFamily: theme.font.bold, color: theme.color.onAccent, fontSize: theme.size.lg },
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
  undoText: { fontFamily: theme.font.regular, flex: 1, color: theme.color.onInk, fontSize: theme.size.md },
  undoAction: { fontFamily: theme.font.bold, color: theme.color.onInk, textDecorationLine: 'underline', fontSize: theme.size.base },
}));
