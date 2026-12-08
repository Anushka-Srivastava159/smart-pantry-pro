import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { showAlert } from '../dialog';
import * as db from '../db';
import { ItemPicture } from '../components/ItemPicture';
import { Background } from '../components/Background';
import { useInventory } from '../state/InventoryContext';
import { formatQty, theme, themed } from '../theme';
import type { Item } from '../types';

/**
 * The shopping list is not a list you maintain — it is a live view of every
 * item at or below its low-stock threshold.
 */
export function ShoppingScreen() {
  const { items, reload } = useInventory();
  const [checked, setChecked] = useState<Set<number>>(new Set());

  const needed = useMemo(
    () => items.filter((i) => i.current <= i.min).sort((a, b) => a.name.localeCompare(b.name)),
    [items],
  );

  const toggle = (id: number) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const restock = async (targets: Item[]) => {
    if (targets.length === 0) return;
    await db.recordTrip({
      date: new Date().toISOString(),
      items: targets.map((i) => ({
        name: i.name,
        category: i.category,
        qty: i.restock || 1,
        unit: i.unit,
      })),
    });
    for (const i of targets) {
      await db.adjustQuantity(i.id, i.restock || 1);
    }
    setChecked(new Set());
    await reload();
    showAlert('Restocked', `${targets.length} item${targets.length === 1 ? '' : 's'} topped up.`);
  };

  const checkedItems = needed.filter((i) => checked.has(i.id));

  return (
    <View style={s.screen}>
      <Background />
      <View style={s.header}>
        <Text style={s.title}>Shopping</Text>
        <Text style={s.subtitle}>
          {needed.length === 0
            ? 'Everything is stocked'
            : `${needed.length} item${needed.length === 1 ? '' : 's'} to buy`}
        </Text>
      </View>

      <FlatList
        data={needed}
        keyExtractor={(i) => String(i.id)}
        contentContainerStyle={s.list}
        renderItem={({ item }) => {
          const isChecked = checked.has(item.id);
          return (
            <Pressable style={s.row} onPress={() => toggle(item.id)}>
              <View style={[s.box, isChecked && s.boxChecked]}>
                {isChecked && <Text style={s.tick}>✓</Text>}
              </View>
              <ItemPicture item={item} />
              <View style={s.flex}>
                <Text style={[s.name, isChecked && s.nameChecked]}>{item.name}</Text>
                <Text style={s.meta}>
                  {item.category || 'Uncategorised'} · have {formatQty(item.current, item.unit)}
                </Text>
              </View>
              <Text style={s.buyQty}>{formatQty(item.restock || 1, item.unit)}</Text>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <View style={s.empty}>
            <Text style={s.emptyTitle}>Nothing to buy</Text>
            <Text style={s.emptyText}>
              Items appear here automatically once they drop to their low-stock level.
            </Text>
          </View>
        }
      />

      {/* The checkboxes explain themselves; the button appears once something is ticked. */}
      {checkedItems.length > 0 && (
        <View style={s.footer}>
          <Pressable style={s.primaryBtn} onPress={() => restock(checkedItems)}>
            <Text style={s.primaryText}>
              Restock {checkedItems.length} item{checkedItems.length === 1 ? '' : 's'}
            </Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.color.bg },
  flex: { flex: 1 },
  header: { ...theme.column, paddingHorizontal: theme.space(4), paddingTop: theme.space(14) },
  title: { fontFamily: theme.font.bold, fontSize: theme.size.h1, color: theme.color.text, letterSpacing: -0.5 },
  subtitle: { fontFamily: theme.font.regular, fontSize: theme.size.md, color: theme.color.textMuted, marginTop: theme.space(1) },
  list: { ...theme.column, padding: theme.space(4), gap: theme.space(2) },
  row: theme.listRow,
  box: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: theme.color.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxChecked: { backgroundColor: theme.color.accent, borderColor: theme.color.accent },
  tick: { fontFamily: theme.font.bold, color: theme.color.onAccent, fontSize: theme.size.md },
  name: { fontFamily: theme.font.semibold, fontSize: theme.size.base, color: theme.color.text },
  nameChecked: { textDecorationLine: 'line-through', color: theme.color.textMuted },
  meta: { fontFamily: theme.font.regular, fontSize: theme.size.sm, color: theme.color.textMuted, marginTop: 2 },
  buyQty: { fontFamily: theme.font.semibold, fontSize: theme.size.md, color: theme.color.accent },
  empty: { alignItems: 'center', paddingTop: theme.space(20), paddingHorizontal: theme.space(10) },
  emptyTitle: { fontFamily: theme.font.semibold, fontSize: theme.size.xl, color: theme.color.text },
  emptyText: {
    fontFamily: theme.font.regular,
    fontSize: theme.size.md,
    color: theme.color.textMuted,
    marginTop: theme.space(1),
    textAlign: 'center',
    lineHeight: 20,
  },
  footer: {
    padding: theme.space(4),
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.color.border,
    backgroundColor: theme.color.surface,
  },
  primaryBtn: {
    ...theme.column,
    backgroundColor: theme.color.accent,
    borderRadius: theme.radius.md,
    paddingVertical: theme.space(4),
    alignItems: 'center',
  },
  primaryText: { fontFamily: theme.font.bold, color: theme.color.onAccent, fontSize: theme.size.base },
}));
