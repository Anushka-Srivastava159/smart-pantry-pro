import { useRoute, type RouteProp } from '@react-navigation/native';
import { useMemo, useState } from 'react';
import {
  Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { BackHome } from '../components/BackHome';
import { Background } from '../components/Background';
import { IconTile, ItemPicture } from '../components/ItemPicture';
import { useInventory } from '../state/InventoryContext';
import { formatQty, theme, themed } from '../theme';

type Params = { Boxes: { code?: string } | undefined };

export function BoxesScreen() {
  const { boxes, items, locations, colorForRoom, addBox, addBoxes, updateBox } = useInventory();
  const route = useRoute<RouteProp<Params, 'Boxes'>>();

  // Rooms are the locations that are not themselves boxes.
  const rooms = useMemo(
    () => locations.filter((l) => !boxes.some((b) => b.code === l)),
    [locations, boxes],
  );

  const [picked, setRoom] = useState('');
  const room = picked || rooms[0] || '';
  const [name, setName] = useState('');
  const [count, setCount] = useState('15');
  const [open, setOpen] = useState<string | null>(null);

  // Arriving from a scan (or a link) opens that box.
  const code = route.params?.code;
  const [arrivedFor, setArrivedFor] = useState<string | undefined>(undefined);
  if (code !== arrivedFor) {
    setArrivedFor(code);
    if (code) setOpen(code);
  }

  const contents = (code: string) => items.filter((i) => i.location === code);

  const addOne = async () => {
    if (!room) return;
    await addBox(name, room);
    setName('');
  };

  const addMany = async () => {
    const n = Math.max(1, Math.min(100, parseInt(count, 10) || 0));
    if (!room || !n) return;
    await addBoxes(n, room);
  };

  return (
    <View style={s.screen}>
      <Background />
    <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <BackHome to="Settings" label="Settings" />
      <Text style={s.title}>Boxes</Text>
      <Text style={s.subtitle}>
        {boxes.length} box{boxes.length === 1 ? '' : 'es'} · scan a box’s QR label to see what is inside
      </Text>

      <View style={s.card}>
        <Text style={s.cardTitle}>Add boxes</Text>
        <Text style={s.hint}>Which room will they be kept in?</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chipRow}>
          {rooms.map((r) => {
            const active = r === room;
            const c = colorForRoom(r);
            return (
              <Pressable
                key={r}
                style={[s.chip, active && { backgroundColor: `${c}1A`, borderColor: c }]}
                onPress={() => setRoom(r)}
              >
                <View style={s.chipInner}>
                  <View style={[s.dot, { backgroundColor: c }]} />
                  <Text style={[s.chipText, active && { fontFamily: theme.font.semibold, color: c }]}>{r}</Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={s.row}>
          <TextInput
            style={[s.input, s.flex]}
            value={name}
            onChangeText={setName}
            placeholder="Box name, e.g. Winter clothes"
            placeholderTextColor={theme.color.textMuted}
            onSubmitEditing={addOne}
          />
          <Pressable style={[s.btn, s.btnPrimary]} onPress={addOne}>
            <Text style={s.btnPrimaryText}>Add</Text>
          </Pressable>
        </View>

        <View style={s.row}>
          <TextInput
            style={[s.input, s.countInput]}
            value={count}
            onChangeText={setCount}
            keyboardType="number-pad"
            placeholder="15"
            placeholderTextColor={theme.color.textMuted}
          />
          <Pressable style={[s.btn, s.btnGhost, s.flex]} onPress={addMany}>
            <Text style={s.btnGhostText}>Add {parseInt(count, 10) || 0} numbered boxes</Text>
          </Pressable>
        </View>
        <Text style={s.hint}>
          Numbered boxes are named Box 1, Box 2 … and you can rename them later. For each label, make a QR code
          holding the box code, such as BOX-01.
        </Text>
      </View>

      {boxes.length === 0 ? (
        <View style={s.empty}>
          <Text style={s.emptyTitle}>No boxes yet</Text>
          <Text style={s.emptyText}>Add your first boxes above.</Text>
        </View>
      ) : (
        boxes.map((b) => {
          const inside = contents(b.code);
          const isOpen = open === b.code;
          return (
            <View key={b.code} style={s.box}>
              <Pressable
                style={({ pressed }) => [s.boxHead, pressed && s.pressed]}
                onPress={() => setOpen(isOpen ? null : b.code)}
                accessibilityState={{ expanded: isOpen }}
              >
                <IconTile name="box" />
                <View style={s.flex}>
                  <Text style={s.boxName} numberOfLines={1}>{b.name}</Text>
                  <Text style={s.boxMeta} numberOfLines={1}>
                    {b.code} · {b.room} · {inside.length} item{inside.length === 1 ? '' : 's'}
                  </Text>
                </View>
                <Text style={[s.chev, isOpen && s.chevOpen]}>›</Text>
              </Pressable>

              {isOpen && (
                <View style={s.boxBody}>
                  <Text style={s.hint}>Name</Text>
                  <TextInput
                    style={s.input}
                    defaultValue={b.name}
                    onEndEditing={(e) => {
                      const v = e.nativeEvent.text.trim();
                      if (v && v !== b.name) updateBox(b.code, { name: v });
                    }}
                    placeholder="Box name"
                    placeholderTextColor={theme.color.textMuted}
                  />

                  <Text style={[s.hint, s.gap]}>Room</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chipRow}>
                    {rooms.map((r) => {
                      const active = r === b.room;
                      const c = colorForRoom(r);
                      return (
                        <Pressable
                          key={r}
                          style={[s.chip, active && { backgroundColor: `${c}1A`, borderColor: c }]}
                          onPress={() => updateBox(b.code, { room: r })}
                        >
                          <View style={s.chipInner}>
                            <View style={[s.dot, { backgroundColor: c }]} />
                            <Text style={[s.chipText, active && { fontFamily: theme.font.semibold, color: c }]}>{r}</Text>
                          </View>
                        </Pressable>
                      );
                    })}
                  </ScrollView>

                  <Text style={[s.hint, s.gap]}>Inside</Text>
                  {inside.length === 0 ? (
                    <Text style={s.emptyText}>
                      Nothing yet. Add an item and choose {b.code} as its location.
                    </Text>
                  ) : (
                    inside.map((i) => (
                      <View key={i.id} style={s.itemRow}>
                        <ItemPicture item={i} />
                        <Text style={s.itemName} numberOfLines={1}>{i.name}</Text>
                        <Text style={s.itemQty}>{formatQty(i.current, i.unit)}</Text>
                      </View>
                    ))
                  )}
                </View>
              )}
            </View>
          );
        })
      )}
    </ScrollView>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.color.bg },
  content: { ...theme.column, padding: theme.space(4), paddingTop: theme.space(14), paddingBottom: theme.space(24), gap: theme.space(3) },
  flex: { flex: 1 },
  title: { fontFamily: theme.font.bold, fontSize: theme.size.h1, color: theme.color.text, letterSpacing: -0.5 },
  subtitle: { fontFamily: theme.font.regular, fontSize: theme.size.md, color: theme.color.textMuted, marginBottom: theme.space(1) },
  card: {
    backgroundColor: theme.color.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.color.border,
    padding: theme.space(4),
    gap: theme.space(3),
  },
  cardTitle: { fontFamily: theme.font.bold, fontSize: theme.size.lg, color: theme.color.text },
  hint: { fontFamily: theme.font.regular, fontSize: theme.size.sm, color: theme.color.textMuted, lineHeight: 18 },
  gap: { marginTop: theme.space(2) },
  row: { flexDirection: 'row', gap: theme.space(2), alignItems: 'center' },
  input: {
    fontFamily: theme.font.regular,
    backgroundColor: theme.color.bg,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.space(3.5),
    paddingVertical: theme.space(3),
    fontSize: theme.size.base,
    color: theme.color.text,
  },
  countInput: { width: 72, textAlign: 'center' },
  btn: {
    paddingVertical: theme.space(3),
    paddingHorizontal: theme.space(4),
    borderRadius: theme.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPrimary: { backgroundColor: theme.color.accent },
  btnPrimaryText: { fontFamily: theme.font.bold, color: theme.color.onAccent, fontSize: theme.size.base },
  btnGhost: { backgroundColor: theme.color.bg, borderWidth: 1, borderColor: theme.color.border },
  btnGhostText: { fontFamily: theme.font.semibold, color: theme.color.text, fontSize: theme.size.base },
  chipRow: { gap: theme.space(2), paddingVertical: theme.space(1) },
  chip: {
    paddingHorizontal: theme.space(3.5),
    paddingVertical: theme.space(2),
    borderRadius: theme.radius.pill,
    backgroundColor: theme.color.surface,
    borderWidth: 1,
    borderColor: theme.color.border,
  },
  chipInner: { flexDirection: 'row', alignItems: 'center', gap: theme.space(1.5) },
  chipText: { fontFamily: theme.font.regular, fontSize: theme.size.md, color: theme.color.textMuted },
  dot: { width: 10, height: 10, borderRadius: 5 },
  empty: { alignItems: 'center', paddingTop: theme.space(8) },
  emptyTitle: { fontFamily: theme.font.semibold, fontSize: theme.size.xl, color: theme.color.text },
  emptyText: { fontFamily: theme.font.regular, fontSize: theme.size.md, color: theme.color.textMuted, marginTop: theme.space(1) },
  // The same rows as the item lists: the card, then the row layout without a second card inside it.
  box: theme.listCard,
  boxHead: { ...theme.listRow, borderWidth: 0, backgroundColor: 'transparent' },
  pressed: { opacity: 0.6 },
  boxName: { fontFamily: theme.font.semibold, fontSize: theme.size.lg, color: theme.color.text },
  boxMeta: { fontFamily: theme.font.regular, fontSize: theme.size.sm, color: theme.color.textMuted },
  chev: { fontFamily: theme.font.regular, fontSize: theme.size.h2, color: theme.color.textMuted },
  chevOpen: { transform: [{ rotate: '90deg' }] },
  boxBody: { paddingHorizontal: theme.space(3), paddingBottom: theme.space(4), gap: theme.space(2) },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space(3),
    paddingVertical: theme.space(2),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.color.border,
  },
  itemName: { fontFamily: theme.font.regular, fontSize: theme.size.base, color: theme.color.text, flex: 1, paddingRight: theme.space(2) },
  itemQty: { fontFamily: theme.font.regular, fontSize: theme.size.md, color: theme.color.textMuted },
}));
