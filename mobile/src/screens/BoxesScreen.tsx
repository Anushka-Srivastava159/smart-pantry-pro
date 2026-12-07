import { useRoute, type RouteProp } from '@react-navigation/native';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { BackHome } from '../components/BackHome';
import { useInventory } from '../state/InventoryContext';
import { formatQty, theme } from '../theme';

type Params = { Boxes: { code?: string } | undefined };

export function BoxesScreen() {
  const { boxes, items, locations, colorForRoom, addBox, addBoxes, updateBox } = useInventory();
  const route = useRoute<RouteProp<Params, 'Boxes'>>();

  // Rooms are the locations that are not themselves boxes.
  const rooms = useMemo(
    () => locations.filter((l) => !boxes.some((b) => b.code === l)),
    [locations, boxes],
  );

  const [room, setRoom] = useState('');
  const [name, setName] = useState('');
  const [count, setCount] = useState('15');
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    if (!room && rooms.length) setRoom(rooms[0]);
  }, [rooms, room]);

  // Arriving from a scan (or a link) opens that box.
  useEffect(() => {
    const code = route.params?.code;
    if (code) setOpen(code);
  }, [route.params?.code]);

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
    <ScrollView style={s.screen} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <BackHome />
      <Text style={s.title}>Boxes</Text>
      <Text style={s.subtitle}>
        {boxes.length} box{boxes.length === 1 ? '' : 'es'} · scan a box's QR label to see what is inside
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
                  <Text style={[s.chipText, active && { color: c, fontWeight: '600' }]}>{r}</Text>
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
          const color = colorForRoom(b.code);
          const inside = contents(b.code);
          const isOpen = open === b.code;
          return (
            <View key={b.code} style={[s.box, { borderLeftColor: color }]}>
              <Pressable style={s.boxHead} onPress={() => setOpen(isOpen ? null : b.code)}>
                <View style={s.flex}>
                  <Text style={s.boxCode}>{b.code}</Text>
                  <Text style={s.boxName} numberOfLines={1}>{b.name}</Text>
                  <Text style={s.boxMeta}>
                    {b.room} · {inside.length} item{inside.length === 1 ? '' : 's'}
                  </Text>
                </View>
                <Text style={s.chev}>{isOpen ? '▾' : '▸'}</Text>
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
                            <Text style={[s.chipText, active && { color: c, fontWeight: '600' }]}>{r}</Text>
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
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.color.bg },
  content: { padding: theme.space(4), paddingTop: theme.space(14), paddingBottom: theme.space(24), gap: theme.space(3) },
  flex: { flex: 1 },
  title: { fontSize: 30, fontWeight: '700', color: theme.color.text, letterSpacing: -0.5 },
  subtitle: { fontSize: 14, color: theme.color.textMuted, marginBottom: theme.space(1) },
  card: {
    backgroundColor: theme.color.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.color.border,
    padding: theme.space(4),
    gap: theme.space(3),
  },
  cardTitle: { fontSize: 16, fontWeight: '700', color: theme.color.text },
  hint: { fontSize: 13, color: theme.color.textMuted, lineHeight: 18 },
  gap: { marginTop: theme.space(2) },
  row: { flexDirection: 'row', gap: theme.space(2), alignItems: 'center' },
  input: {
    backgroundColor: theme.color.bg,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.space(3.5),
    paddingVertical: theme.space(3),
    fontSize: 15,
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
  btnPrimaryText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  btnGhost: { backgroundColor: theme.color.bg, borderWidth: 1, borderColor: theme.color.border },
  btnGhostText: { color: theme.color.text, fontWeight: '600', fontSize: 15 },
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
  chipText: { fontSize: 14, color: theme.color.textMuted },
  dot: { width: 10, height: 10, borderRadius: 5 },
  empty: { alignItems: 'center', paddingTop: theme.space(8) },
  emptyTitle: { fontSize: 17, fontWeight: '600', color: theme.color.text },
  emptyText: { fontSize: 14, color: theme.color.textMuted, marginTop: theme.space(1) },
  box: {
    backgroundColor: theme.color.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderLeftWidth: 5,
  },
  boxHead: { flexDirection: 'row', alignItems: 'center', padding: theme.space(4) },
  boxCode: { fontSize: 13, fontWeight: '700', color: theme.color.textMuted, letterSpacing: 0.5 },
  boxName: { fontSize: 17, fontWeight: '600', color: theme.color.text, marginTop: 2 },
  boxMeta: { fontSize: 13, color: theme.color.textMuted, marginTop: 2 },
  chev: { fontSize: 16, color: theme.color.textMuted, paddingLeft: theme.space(2) },
  boxBody: { paddingHorizontal: theme.space(4), paddingBottom: theme.space(4), gap: theme.space(2) },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: theme.space(2),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.color.border,
  },
  itemName: { fontSize: 15, color: theme.color.text, flex: 1, paddingRight: theme.space(2) },
  itemQty: { fontSize: 14, color: theme.color.textMuted },
});
