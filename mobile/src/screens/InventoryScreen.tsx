import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { ItemForm } from '../components/ItemForm';
import { useInventory } from '../state/InventoryContext';
import { daysUntil, formatQty, statusColor, stockStatus, theme } from '../theme';
import type { Item, ItemType } from '../types';

type TypeFilter = 'all' | ItemType;

export function InventoryScreen() {
  const { items, loading, adjust } = useInventory();
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [group, setGroup] = useState<string>('All');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Item | null>(null);

  const visible = useMemo(() => {
    const byType = typeFilter === 'all' ? items : items.filter((i) => i.type === typeFilter);
    // Durables are found by where they live; consumables by what they are.
    const groupKey = (i: Item) => (typeFilter === 'durable' ? i.location : i.category);
    const byGroup = group === 'All' ? byType : byType.filter((i) => groupKey(i) === group);
    const q = query.trim().toLowerCase();
    if (!q) return byGroup;
    return byGroup.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q) ||
        i.location.toLowerCase().includes(q) ||
        i.notes.toLowerCase().includes(q),
    );
  }, [items, query, typeFilter, group]);

  const groups = useMemo(() => {
    const source = typeFilter === 'all' ? items : items.filter((i) => i.type === typeFilter);
    const key = typeFilter === 'durable' ? 'location' : 'category';
    const found = new Set(source.map((i) => i[key as 'category' | 'location']).filter(Boolean));
    return ['All', ...Array.from(found).sort()];
  }, [items, typeFilter]);

  const openNew = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (item: Item) => {
    setEditing(item);
    setFormOpen(true);
  };

  if (loading) {
    return (
      <View style={[s.screen, s.center]}>
        <ActivityIndicator color={theme.color.accent} />
      </View>
    );
  }

  return (
    <View style={s.screen}>
      <View style={s.header}>
        <Text style={s.title}>Inventory</Text>
        <Text style={s.subtitle}>
          {items.length} item{items.length === 1 ? '' : 's'} tracked
        </Text>
      </View>

      <TextInput
        style={s.search}
        value={query}
        onChangeText={setQuery}
        placeholder="Search by name, category or location"
        placeholderTextColor={theme.color.textMuted}
        clearButtonMode="while-editing"
      />

      <View style={s.segmented}>
        {(['all', 'consumable', 'durable'] as TypeFilter[]).map((t) => {
          const active = t === typeFilter;
          const label = t === 'all' ? 'Everything' : t === 'consumable' ? 'Consumables' : 'Durables';
          return (
            <Pressable
              key={t}
              style={[s.segment, active && s.segmentActive]}
              onPress={() => {
                setTypeFilter(t);
                setGroup('All');
              }}
            >
              <Text style={[s.segmentText, active && s.segmentTextActive]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.chipRow}
        >
          {groups.map((g) => (
            <Pressable
              key={g}
              style={[s.chip, g === group && s.chipActive]}
              onPress={() => setGroup(g)}
            >
              <Text style={[s.chipText, g === group && s.chipTextActive]}>{g}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={visible}
        keyExtractor={(i) => String(i.id)}
        contentContainerStyle={s.list}
        renderItem={({ item }) => (
          <ItemCard item={item} onPress={() => openEdit(item)} onAdjust={adjust} />
        )}
        ListEmptyComponent={
          <View style={s.empty}>
            <Text style={s.emptyTitle}>Nothing here</Text>
            <Text style={s.emptyText}>
              {query ? 'No item matches that search.' : 'Tap + to add your first item.'}
            </Text>
          </View>
        }
      />

      <Pressable style={s.fab} onPress={openNew}>
        <Text style={s.fabText}>+</Text>
      </Pressable>

      <ItemForm visible={formOpen} item={editing} onClose={() => setFormOpen(false)} />
    </View>
  );
}

function ItemCard({
  item, onPress, onAdjust,
}: {
  item: Item;
  onPress: () => void;
  onAdjust: (id: number, delta: number) => Promise<void>;
}) {
  const status = stockStatus(item.current, item.min);
  const color = statusColor(status);
  const pct =
    item.restock > 0 ? Math.min(1, item.current / item.restock) : item.current > 0 ? 1 : 0;
  const expiryDays = daysUntil(item.expiry);

  return (
    <Pressable style={s.card} onPress={onPress}>
      <View style={s.cardTop}>
        <View style={s.flex}>
          <Text style={s.cardName} numberOfLines={1}>
            {item.name}
          </Text>
          <Text style={s.cardMeta} numberOfLines={1}>
            {[item.category, item.location].filter(Boolean).join(' · ') || 'Uncategorised'}
          </Text>
        </View>
        <Text style={[s.cardQty, { color }]}>{formatQty(item.current, item.unit)}</Text>
      </View>

      <View style={s.track}>
        <View style={[s.trackFill, { width: `${pct * 100}%`, backgroundColor: color }]} />
      </View>

      <View style={s.cardBottom}>
        <View style={s.badges}>
          {status !== 'ok' && (
            <Badge color={color} text={status === 'out' ? 'Out of stock' : 'Running low'} />
          )}
          {expiryDays !== null && expiryDays <= 7 && (
            <Badge
              color={expiryDays < 0 ? theme.color.danger : theme.color.warn}
              text={
                expiryDays < 0
                  ? 'Expired'
                  : expiryDays === 0
                    ? 'Expires today'
                    : `${expiryDays}d left`
              }
            />
          )}
        </View>

        <View style={s.actions}>
          <Pressable
            style={s.stepBtn}
            onPress={() => onAdjust(item.id, item.restock || 1)}
            hitSlop={6}
          >
            <Text style={s.stepText}>+</Text>
          </Pressable>
          <Pressable
            style={[s.useBtn, item.current <= 0 && s.useBtnDisabled]}
            onPress={() => onAdjust(item.id, -(item.usage || 1))}
            disabled={item.current <= 0}
          >
            <Text style={s.useText}>
              {item.type === 'durable' ? 'TAKE' : 'USE'} {item.usage || 1}
            </Text>
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
}

function Badge({ color, text }: { color: string; text: string }) {
  return (
    <View style={[s.badge, { backgroundColor: `${color}18` }]}>
      <Text style={[s.badgeText, { color }]}>{text}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.color.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  header: { paddingHorizontal: theme.space(4), paddingTop: theme.space(14) },
  title: { fontSize: 30, fontWeight: '700', color: theme.color.text, letterSpacing: -0.5 },
  subtitle: { fontSize: 14, color: theme.color.textMuted, marginTop: theme.space(1) },
  search: {
    marginHorizontal: theme.space(4),
    marginTop: theme.space(4),
    backgroundColor: theme.color.surface,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.space(3.5),
    paddingVertical: theme.space(3),
    fontSize: 15,
    color: theme.color.text,
  },
  segmented: {
    flexDirection: 'row',
    marginHorizontal: theme.space(4),
    marginTop: theme.space(3),
    backgroundColor: theme.color.border,
    borderRadius: theme.radius.md,
    padding: 3,
  },
  segment: {
    flex: 1,
    paddingVertical: theme.space(2),
    alignItems: 'center',
    borderRadius: theme.radius.sm,
  },
  segmentActive: { backgroundColor: theme.color.surface },
  segmentText: { fontSize: 14, fontWeight: '500', color: theme.color.textMuted },
  segmentTextActive: { color: theme.color.text, fontWeight: '600' },
  chipRow: { paddingHorizontal: theme.space(4), paddingVertical: theme.space(3), gap: theme.space(2) },
  chip: {
    paddingHorizontal: theme.space(3.5),
    paddingVertical: theme.space(2),
    borderRadius: theme.radius.pill,
    backgroundColor: theme.color.surface,
    borderWidth: 1,
    borderColor: theme.color.border,
  },
  chipActive: { backgroundColor: theme.color.accentSoft, borderColor: theme.color.accent },
  chipText: { fontSize: 14, color: theme.color.textMuted },
  chipTextActive: { color: theme.color.accent, fontWeight: '600' },
  list: { paddingHorizontal: theme.space(4), paddingBottom: theme.space(28), gap: theme.space(3) },
  card: {
    backgroundColor: theme.color.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.color.border,
    padding: theme.space(4),
  },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.space(3) },
  cardName: { fontSize: 16, fontWeight: '600', color: theme.color.text },
  cardMeta: { fontSize: 13, color: theme.color.textMuted, marginTop: 2 },
  cardQty: { fontSize: 16, fontWeight: '700' },
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.color.border,
    marginTop: theme.space(3),
    overflow: 'hidden',
  },
  trackFill: { height: '100%', borderRadius: 3 },
  cardBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: theme.space(3),
    gap: theme.space(2),
  },
  badges: { flexDirection: 'row', gap: theme.space(1.5), flexShrink: 1, flexWrap: 'wrap' },
  badge: {
    paddingHorizontal: theme.space(2.5),
    paddingVertical: theme.space(1),
    borderRadius: theme.radius.pill,
  },
  badgeText: { fontSize: 12, fontWeight: '600' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: theme.space(2) },
  stepBtn: {
    width: 38,
    height: 38,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.color.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { fontSize: 20, color: theme.color.textMuted, lineHeight: 22 },
  useBtn: {
    paddingHorizontal: theme.space(4),
    height: 38,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  useBtnDisabled: { opacity: 0.35 },
  useText: { color: '#fff', fontWeight: '700', fontSize: 13, letterSpacing: 0.3 },
  empty: { alignItems: 'center', paddingTop: theme.space(20) },
  emptyTitle: { fontSize: 17, fontWeight: '600', color: theme.color.text },
  emptyText: { fontSize: 14, color: theme.color.textMuted, marginTop: theme.space(1) },
  fab: {
    position: 'absolute',
    right: theme.space(5),
    bottom: theme.space(6),
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: theme.color.accent,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  fabText: { color: '#fff', fontSize: 30, lineHeight: 34, fontWeight: '300' },
});
