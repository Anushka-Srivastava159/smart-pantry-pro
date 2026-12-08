import { useState } from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View,
} from 'react-native';
import starterData from '../db/starter-data.json';
import { showAlert } from '../dialog';
import { Background } from './Background';
import { useInventory } from '../state/InventoryContext';
import {
  convertQty, DEFAULT_UNITS, emptyDraft,
  type Item, type ItemDraft, type ItemType,
} from '../types';
import { theme, themed } from '../theme';

interface Props {
  visible: boolean;
  /** The item being edited, or null when adding a new one. */
  item: Item | null;
  /** Prefills the barcode when arriving from an unrecognised scan. */
  prefillBarcode?: string;
  /** Prefills the name when adding from the search box. */
  prefillName?: string;
  onClose: () => void;
}

/** What "Use" takes off by default, so a new item works without more setup. */
const DEFAULT_USAGE: Record<string, number> = { g: 100, ml: 100, kg: 0.25, l: 0.25 };

/** Borrow category and room from an existing item that shares a word with the name. */
function guessPlace(name: string, items: Item[]): { category: string; location: string } {
  const words = name.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2);
  const like = items.find((i) => i.name.toLowerCase().split(/[^a-z]+/).some((w) => words.includes(w)));
  return { category: like?.category ?? '', location: like?.location ?? starterData.defaultLocation };
}

export function ItemForm({ visible, item, prefillBarcode, prefillName, onClose }: Props) {
  const { items, categories, locations, addItem, editItem, removeItem, locationLabel } = useInventory();
  const [more, setMore] = useState(false);
  /** Once the user picks a category or room, stop guessing over their choice. */
  const [placed, setPlaced] = useState(false);
  const [draft, setDraft] = useState<ItemDraft>(emptyDraft());
  const [saving, setSaving] = useState(false);

  // Reset the form each time it opens so a previous edit never leaks through.
  const [wasVisible, setWasVisible] = useState(false);
  if (visible !== wasVisible) {
    setWasVisible(visible);
  }
  if (visible && !wasVisible) {
    setMore(false);
    setPlaced(false);
    if (item) {
      const { id, createdAt, updatedAt, ...rest } = item;
      setDraft(rest);
    } else {
      setDraft({ ...emptyDraft(), name: prefillName ?? '', barcode: prefillBarcode ?? '' });
    }
  }

  const guess = !item && !placed ? guessPlace(draft.name, items) : null;
  const category = guess ? guess.category : draft.category;
  const location = guess ? guess.location : draft.location;
  const pickPlace = (key: 'category' | 'location', value: string) => {
    setDraft((d) => ({ ...d, category, location, [key]: value }));
    setPlaced(true);
  };

  const set = <K extends keyof ItemDraft>(key: K, value: ItemDraft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  // Amounts are stored in the item's own unit, so a unit change has to carry
  // them with it — otherwise 3000 g silently becomes 3000 kg.
  const setUnit = (unit: string) =>
    setDraft((d) => ({
      ...d,
      unit,
      current: convertQty(d.current, d.unit, unit),
      min: convertQty(d.min, d.unit, unit),
      usage: convertQty(d.usage, d.unit, unit),
      restock: convertQty(d.restock, d.unit, unit),
    }));

  const setType = (type: ItemType) =>
    setDraft((d) => ({
      ...d,
      type,
      unit: type === 'durable' ? 'pcs' : d.unit === 'pcs' ? 'g' : d.unit,
      // Durables are counted, so a one-tap "use" of 1 is the sensible default.
      usage: type === 'durable' ? 1 : d.usage,
      expiry: type === 'durable' ? '' : d.expiry,
    }));

  const save = async () => {
    if (!draft.name.trim()) {
      showAlert('Name required', 'Give the item a name before saving.');
      return;
    }
    setSaving(true);
    try {
      const clean: ItemDraft = { ...draft, name: draft.name.trim(), category, location };
      if (!item) {
        clean.usage ||= DEFAULT_USAGE[clean.unit] ?? 1;
        clean.restock ||= clean.current;
        clean.min ||= Math.round(clean.current * 20) / 100;
      }
      if (item) await editItem(item.id, clean);
      else await addItem(clean);
      onClose();
    } catch (e) {
      showAlert('Could not save', String(e));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = () => {
    if (!item) return;
    showAlert('Delete item', `Remove "${item.name}" from your inventory?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await removeItem(item.id);
          onClose();
        },
      },
    ]);
  };

  const isConsumable = draft.type === 'consumable';

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={s.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Background />
        <View style={s.header}>
          <Pressable onPress={onClose} hitSlop={12}>
            <Text style={s.headerAction}>Cancel</Text>
          </Pressable>
          <Text style={s.headerTitle}>{item ? 'Edit item' : 'New item'}</Text>
          <View style={s.headerSpacer} />
        </View>

        <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
          <Field label="Name">
            <TextInput
              style={s.input}
              value={draft.name}
              onChangeText={(v) => set('name', v)}
              placeholder="e.g. Basmati Rice"
              placeholderTextColor={theme.color.textMuted}
              autoFocus={!item && !prefillName}
            />
          </Field>

          <Field label={isConsumable ? 'How much do you have?' : 'Quantity'}>
            <NumberInput value={draft.current} onChange={(v) => set('current', v)} />
            <View style={s.units}>
              <ChipPicker options={[...DEFAULT_UNITS]} value={draft.unit} onChange={setUnit} allowCustom={false} />
            </View>
          </Field>

          <Pressable style={s.summary} onPress={() => setMore((m) => !m)}>
            <Text style={s.summaryText} numberOfLines={2}>
              {[category || 'No category', locationLabel(location) || 'No room'].join(' · ')}
            </Text>
            <Text style={s.summaryAction}>{more ? 'Fewer options' : 'More options'}</Text>
          </Pressable>

          {more && (
            <>
          <Field label="Category">
            <ChipPicker options={categories} value={category} onChange={(v) => pickPlace('category', v)} />
          </Field>

          <Field label="Room or box">
            <ChipPicker options={locations} value={location} onChange={(v) => pickPlace('location', v)} />
          </Field>

          <Segmented
            options={[
              { value: 'consumable', label: 'Consumable' },
              { value: 'durable', label: 'Durable' },
            ]}
            value={draft.type}
            onChange={(v) => setType(v as ItemType)}
          />
          <Text style={s.hint}>
            {isConsumable
              ? 'Food, cleaning supplies, toiletries — anything you use up over time.'
              : 'Tools, cables, spares — things you own and need to find again.'}
          </Text>

          <View style={s.row}>
            <Field label={`Low-stock alert at (${draft.unit})`} style={s.flex}>
              <NumberInput value={draft.min} onChange={(v) => set('min', v)} />
            </Field>
            <Field
              label={`${isConsumable ? 'Usage portion' : 'Take out'} (${draft.unit})`}
              style={s.flex}
            >
              <NumberInput value={draft.usage} onChange={(v) => set('usage', v)} />
            </Field>
          </View>

          <Field label={`Restock amount (${draft.unit})`}>
            <NumberInput value={draft.restock} onChange={(v) => set('restock', v)} />
          </Field>

          {isConsumable && (
            <Field label="Expiry date (optional)">
              <TextInput
                style={s.input}
                value={draft.expiry}
                onChangeText={(v) => set('expiry', v)}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={theme.color.textMuted}
                keyboardType="numbers-and-punctuation"
              />
            </Field>
          )}

          <Field label="Barcode / QR code">
            <TextInput
              style={s.input}
              value={draft.barcode}
              onChangeText={(v) => set('barcode', v)}
              placeholder="Scan to fill automatically"
              placeholderTextColor={theme.color.textMuted}
            />
          </Field>

          <Field label="Notes">
            <TextInput
              style={[s.input, s.multiline]}
              value={draft.notes}
              onChangeText={(v) => set('notes', v)}
              placeholder="Anything worth remembering"
              placeholderTextColor={theme.color.textMuted}
              multiline
            />
          </Field>

            </>
          )}

          {item && (
            <Pressable style={s.deleteBtn} onPress={confirmDelete}>
              <Text style={s.deleteText}>Delete item</Text>
            </Pressable>
          )}
        </ScrollView>
        <View style={s.footer}>
          <Pressable style={[s.saveBtn, saving && s.disabled]} onPress={save} disabled={saving}>
            <Text style={s.saveText}>{item ? 'Save changes' : 'Add to pantry'}</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Field({
  label, children, style,
}: { label: string; children: React.ReactNode; style?: object }) {
  return (
    <View style={[s.field, style]}>
      <Text style={s.label}>{label}</Text>
      {children}
    </View>
  );
}

/** Numeric input that tolerates an empty box mid-typing instead of snapping to 0. */
function NumberInput({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const [text, setText] = useState(String(value));
  const [shown, setShown] = useState(value);
  if (value !== shown) {
    setShown(value);
    setText(String(value));
  }
  return (
    <TextInput
      style={s.input}
      value={text}
      keyboardType="numeric"
      onChangeText={(t) => {
        setText(t);
        const n = parseFloat(t);
        onChange(Number.isFinite(n) ? n : 0);
      }}
      placeholderTextColor={theme.color.textMuted}
    />
  );
}

function Segmented({
  options, value, onChange,
}: {
  options: { value: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <View style={s.segmented}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            style={[s.segment, active && s.segmentActive]}
            onPress={() => onChange(o.value)}
          >
            <Text style={[s.segmentText, active && s.segmentTextActive]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Horizontal chips with an inline "add your own" box. */
function ChipPicker({
  options, value, onChange, allowCustom = true,
}: {
  options: readonly string[];
  value: string;
  onChange: (v: string) => void;
  allowCustom?: boolean;
}) {
  const [custom, setCustom] = useState('');
  const known = options.includes(value) || !value;
  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {options.map((o) => (
          <Pressable
            key={o}
            style={[s.chip, o === value && s.chipActive]}
            onPress={() => onChange(o)}
          >
            <Text style={[s.chipText, o === value && s.chipTextActive]}>{o}</Text>
          </Pressable>
        ))}
        {!known && (
          <View style={[s.chip, s.chipActive]}>
            <Text style={[s.chipText, s.chipTextActive]}>{value}</Text>
          </View>
        )}
      </ScrollView>
      {allowCustom && (
        <TextInput
          style={[s.input, s.customInput]}
          value={custom}
          onChangeText={setCustom}
          onSubmitEditing={() => {
            const v = custom.trim();
            if (v) onChange(v);
            setCustom('');
          }}
          placeholder="or type a new one"
          placeholderTextColor={theme.color.textMuted}
          returnKeyType="done"
        />
      )}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  flex: { flex: 1, backgroundColor: theme.color.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.space(4),
    paddingTop: theme.space(14),
    paddingBottom: theme.space(3),
    backgroundColor: theme.color.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.color.border,
  },
  headerTitle: { fontFamily: theme.font.semibold, fontSize: theme.size.xl, color: theme.color.text },
  headerAction: { fontFamily: theme.font.regular, fontSize: theme.size.lg, color: theme.color.textMuted },
  headerSpacer: { width: 52 },
  footer: { padding: theme.space(4), paddingBottom: theme.space(6) },
  saveBtn: {
    height: 54,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.color.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: { fontFamily: theme.font.bold, color: theme.color.onAccent, fontSize: theme.size.lg },
  disabled: { opacity: 0.4 },
  body: { padding: theme.space(4), paddingBottom: theme.space(16) },
  field: { marginBottom: theme.space(4) },
  row: { flexDirection: 'row', gap: theme.space(3) },
  label: {
    fontFamily: theme.font.semibold,
    fontSize: theme.size.sm,
    color: theme.color.textMuted,
    marginBottom: theme.space(1.5),
  },
  hint: {
    fontFamily: theme.font.regular,
    fontSize: theme.size.sm,
    color: theme.color.textMuted,
    marginBottom: theme.space(4),
    lineHeight: 18,
  },
  input: {
    fontFamily: theme.font.regular,
    backgroundColor: theme.color.surface,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.space(3.5),
    paddingVertical: theme.space(3),
    fontSize: theme.size.lg,
    color: theme.color.text,
  },
  multiline: { minHeight: 80, textAlignVertical: 'top' },
  customInput: { fontFamily: theme.font.regular, marginTop: theme.space(2), fontSize: theme.size.md },
  segmented: {
    flexDirection: 'row',
    backgroundColor: theme.color.border,
    borderRadius: theme.radius.md,
    padding: 3,
    marginBottom: theme.space(2),
  },
  segment: {
    flex: 1,
    paddingVertical: theme.space(2.5),
    alignItems: 'center',
    borderRadius: theme.radius.sm,
  },
  segmentActive: { backgroundColor: theme.color.surface },
  segmentText: { fontFamily: theme.font.medium, fontSize: theme.size.base, color: theme.color.textMuted },
  segmentTextActive: { fontFamily: theme.font.semibold, color: theme.color.text },
  chip: {
    paddingHorizontal: theme.space(3.5),
    paddingVertical: theme.space(2),
    borderRadius: theme.radius.pill,
    backgroundColor: theme.color.surface,
    borderWidth: 1,
    borderColor: theme.color.border,
    marginRight: theme.space(2),
  },
  chipActive: { backgroundColor: theme.color.accentSoft, borderColor: theme.color.accent },
  chipText: { fontFamily: theme.font.regular, fontSize: theme.size.md, color: theme.color.textMuted },
  chipTextActive: { fontFamily: theme.font.semibold, color: theme.color.accent },
  units: { marginTop: theme.space(2) },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space(3),
    paddingVertical: theme.space(3),
    marginBottom: theme.space(3),
  },
  summaryText: { fontFamily: theme.font.regular, flex: 1, fontSize: theme.size.md, color: theme.color.textMuted },
  summaryAction: { fontFamily: theme.font.semibold, fontSize: theme.size.md, color: theme.color.accent },
  deleteBtn: {
    marginTop: theme.space(6),
    paddingVertical: theme.space(3.5),
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.dangerSoft,
    alignItems: 'center',
  },
  deleteText: { fontFamily: theme.font.semibold, color: theme.color.danger, fontSize: theme.size.base },
}));
