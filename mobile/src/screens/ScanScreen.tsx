import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useFocusEffect, useIsFocused, useNavigation, type NavigationProp } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList, Modal, Platform, Pressable, StyleSheet, Text, TextInput, Vibration, View,
} from 'react-native';
import { ItemForm } from '../components/ItemForm';
import { useInventory } from '../state/InventoryContext';
import { formatQty, camera, theme, themed } from '../theme';
import type { Item } from '../types';

/** What the sheet at the bottom is currently showing. */
type Outcome =
  | { kind: 'idle' }
  | { kind: 'used'; item: Item; delta: number }
  | { kind: 'found'; item: Item }
  | { kind: 'unknown'; code: string };

// Only the formats this app meets: QR and Code 128 on our own labels, EAN/UPC on
// shop packets. Every extra format makes each frame slower to check and lets the
// decoder "find" a different code in the same stripes (Codabar and ITF are the
// usual culprits), which is how a label came back as a different number.
const BARCODE_TYPES = ['qr', 'code128', 'ean13', 'ean8', 'upc_a', 'upc_e'] as const;

/** Stripe barcodes must read the same this many times in a row to count. */
const LINEAR_CONFIRMATIONS = 2;
/** Reads further apart than this do not count as "in a row". */
const CONFIRM_WINDOW_MS = 1500;

/** How long a success sheet stays up before the camera re-arms itself. */
const AUTO_RESUME_MS = 3500;

/**
 * Browsers hand out a small picture (often 640x480) unless asked for more, which
 * is too coarse for a small printed label. expo-camera has no setting for this on
 * the web, so ask the running camera directly.
 */
function sharpenWebCamera() {
  if (Platform.OS !== 'web') return;
  // "Ready" fires just before the stream is attached to the <video>, so wait a moment.
  setTimeout(() => {
    document.querySelectorAll('video').forEach((video) => {
      const stream = video.srcObject as MediaStream | null;
      stream?.getVideoTracks().forEach((track) => {
        track.applyConstraints({ width: { ideal: 1920 }, height: { ideal: 1080 } }).catch(() => {
          // The camera keeps its current picture size if it cannot do better.
        });
      });
    });
  }, 500);
}

export function ScanScreen() {
  const { adjust, findByBarcode, boxes } = useInventory();
  const [permission, requestPermission] = useCameraPermissions();
  const isFocused = useIsFocused();
  const navigation = useNavigation<NavigationProp<Record<string, { code?: string } | undefined>>>();

  const [outcome, setOutcome] = useState<Outcome>({ kind: 'idle' });
  const [linkOpen, setLinkOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastRead = useRef<{ data: string; count: number; at: number } | null>(null);

  // The camera fires this many times a second while a code is in frame, so the
  // sheet being open is what gates further scans.
  const armed = outcome.kind === 'idle' && !linkOpen && !formOpen;

  const clearTimer = () => {
    if (resumeTimer.current) {
      clearTimeout(resumeTimer.current);
      resumeTimer.current = null;
    }
  };

  const resume = useCallback(() => {
    clearTimer();
    setOutcome({ kind: 'idle' });
  }, []);

  useEffect(() => clearTimer, []);

  // Leaving the tab mid-result should not leave a stale sheet waiting.
  useFocusEffect(useCallback(() => resume, [resume]));

  const onScanned = useCallback(
    async ({ data, type }: BarcodeScanningResult) => {
      const code = data?.trim();
      if (!armed || !code) return;

      // A QR code carries its own error check, so one read is enough. Stripe
      // barcodes can be misread from a partial view, so wait until the same value
      // comes back again before acting on it.
      if (type !== 'qr') {
        const now = Date.now();
        const prev = lastRead.current;
        const count = prev && prev.data === code && now - prev.at < CONFIRM_WINDOW_MS ? prev.count + 1 : 1;
        lastRead.current = { data: code, count, at: now };
        if (count < LINEAR_CONFIRMATIONS) return;
      }
      lastRead.current = null;
      Vibration.vibrate(40);

      // A box label opens that box and what is inside it.
      const box = boxes.find((b) => b.code.toUpperCase() === code.toUpperCase());
      if (box) {
        navigation.navigate('Boxes', { code: box.code });
        return;
      }

      const item = await findByBarcode(code);
      if (!item) {
        setOutcome({ kind: 'unknown', code });
        return;
      }

      if (item.type === 'consumable') {
        const delta = item.usage || 1;
        await adjust(item.id, -delta);
        setOutcome({ kind: 'used', item, delta });
        resumeTimer.current = setTimeout(resume, AUTO_RESUME_MS);
      } else {
        // Durables are usually scanned to answer "where is this?", not to use up.
        setOutcome({ kind: 'found', item });
      }
    },
    [armed, adjust, findByBarcode, resume, boxes, navigation],
  );

  if (!permission) {
    return <Centered title="Starting camera…" />;
  }

  if (!permission.granted) {
    return (
      <Centered
        title="Camera access needed"
        detail="The scanner reads barcodes on packets and QR codes you stick on your own jars."
        action={{ label: 'Allow camera', onPress: requestPermission }}
      />
    );
  }

  return (
    <View style={s.screen}>
      {isFocused && (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          onCameraReady={sharpenWebCamera}
          barcodeScannerSettings={{ barcodeTypes: [...BARCODE_TYPES] }}
          onBarcodeScanned={armed ? onScanned : undefined}
        />
      )}

      <View style={s.overlay} pointerEvents="box-none">
        <View style={s.reticle} />
        <Text style={s.hint}>
          {armed ? 'Point at a barcode or QR code' : ' '}
        </Text>
      </View>

      {outcome.kind !== 'idle' && (
        <View style={s.sheet}>
          {outcome.kind === 'used' && (
            <>
              <Text style={s.sheetTitle}>{outcome.item.name}</Text>
              <Text style={s.sheetBody}>
                Used {formatQty(outcome.delta, outcome.item.unit)} ·{' '}
                {formatQty(Math.max(0, outcome.item.current - outcome.delta), outcome.item.unit)} left
              </Text>
              <View style={s.sheetRow}>
                <Pressable
                  style={[s.btn, s.btnGhost]}
                  onPress={async () => {
                    await adjust(outcome.item.id, outcome.delta);
                    resume();
                  }}
                >
                  <Text style={s.btnGhostText}>Undo</Text>
                </Pressable>
                <Pressable style={[s.btn, s.btnPrimary]} onPress={resume}>
                  <Text style={s.btnPrimaryText}>Scan next</Text>
                </Pressable>
              </View>
            </>
          )}

          {outcome.kind === 'found' && (
            <>
              <Text style={s.sheetTitle}>{outcome.item.name}</Text>
              <Text style={s.sheetBody}>
                {outcome.item.location || 'No location set'} ·{' '}
                {formatQty(outcome.item.current, outcome.item.unit)} in stock
              </Text>
              <View style={s.sheetRow}>
                <Pressable style={[s.btn, s.btnGhost]} onPress={resume}>
                  <Text style={s.btnGhostText}>Done</Text>
                </Pressable>
                <Pressable
                  style={[s.btn, s.btnPrimary]}
                  onPress={async () => {
                    await adjust(outcome.item.id, -(outcome.item.usage || 1));
                    resume();
                  }}
                >
                  <Text style={s.btnPrimaryText}>Take {outcome.item.usage || 1}</Text>
                </Pressable>
              </View>
            </>
          )}

          {outcome.kind === 'unknown' && (
            <>
              <Text style={s.sheetTitle}>Code not recognised</Text>
              <Text style={s.sheetBody} numberOfLines={1}>
                {outcome.code}
              </Text>
              <View style={s.sheetRow}>
                <Pressable style={[s.btn, s.btnGhost]} onPress={() => setLinkOpen(true)}>
                  <Text style={s.btnGhostText}>Link to existing</Text>
                </Pressable>
                <Pressable style={[s.btn, s.btnPrimary]} onPress={() => setFormOpen(true)}>
                  <Text style={s.btnPrimaryText}>Add as new</Text>
                </Pressable>
              </View>
              <Pressable style={s.dismiss} onPress={resume}>
                <Text style={s.dismissText}>Cancel</Text>
              </Pressable>
            </>
          )}
        </View>
      )}

      <LinkPicker
        visible={linkOpen}
        code={outcome.kind === 'unknown' ? outcome.code : ''}
        onClose={(linked) => {
          setLinkOpen(false);
          if (linked) resume();
        }}
      />

      <ItemForm
        visible={formOpen}
        item={null}
        prefillBarcode={outcome.kind === 'unknown' ? outcome.code : ''}
        onClose={() => {
          setFormOpen(false);
          resume();
        }}
      />
    </View>
  );
}

/** Pick an existing item to attach the freshly scanned code to. */
function LinkPicker({
  visible, code, onClose,
}: {
  visible: boolean;
  code: string;
  onClose: (linked: boolean) => void;
}) {
  const { items, linkBarcode } = useInventory();
  const [query, setQuery] = useState('');
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setQuery('');
  }

  const q = query.trim().toLowerCase();
  const shown = q ? items.filter((i) => i.name.toLowerCase().includes(q)) : items;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={() => onClose(false)}>
      <View style={s.modal}>
        <View style={s.modalHeader}>
          <Pressable onPress={() => onClose(false)} hitSlop={12}>
            <Text style={s.modalCancel}>Cancel</Text>
          </Pressable>
          <Text style={s.modalTitle}>Link code to…</Text>
          <View style={s.modalSpacer} />
        </View>

        <TextInput
          style={s.modalSearch}
          value={query}
          onChangeText={setQuery}
          placeholder="Search your items"
          placeholderTextColor={theme.color.textMuted}
          autoFocus
        />

        <FlatList
          data={shown}
          keyExtractor={(i) => String(i.id)}
          contentContainerStyle={s.modalList}
          renderItem={({ item }) => (
            <Pressable
              style={s.linkRow}
              onPress={async () => {
                await linkBarcode(item.id, code);
                onClose(true);
              }}
            >
              <View style={s.flex}>
                <Text style={s.linkName}>{item.name}</Text>
                <Text style={s.linkMeta}>
                  {[item.category, item.location].filter(Boolean).join(' · ') || 'Uncategorised'}
                </Text>
              </View>
              {!!item.barcode && <Text style={s.linkWarn}>has a code</Text>}
            </Pressable>
          )}
        />
      </View>
    </Modal>
  );
}

function Centered({
  title, detail, action,
}: {
  title: string;
  detail?: string;
  action?: { label: string; onPress: () => void };
}) {
  return (
    <View style={s.centered}>
      <Text style={s.centeredTitle}>{title}</Text>
      {!!detail && <Text style={s.centeredText}>{detail}</Text>}
      {action && (
        <Pressable style={[s.btn, s.btnPrimary, s.centeredBtn]} onPress={action.onPress}>
          <Text style={s.btnPrimaryText}>{action.label}</Text>
        </Pressable>
      )}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  screen: { flex: 1, backgroundColor: camera.bg },
  flex: { flex: 1 },
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  reticle: {
    width: 240,
    height: 240,
    borderWidth: 3,
    borderColor: camera.frame,
    borderRadius: theme.radius.lg,
    backgroundColor: 'transparent',
  },
  hint: {
    fontFamily: theme.font.medium,
    color: camera.text,
    fontSize: theme.size.base,
    marginTop: theme.space(5),
    textShadowColor: camera.hintBg,
    textShadowRadius: 6,
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: theme.color.surface,
    borderTopLeftRadius: theme.radius.lg,
    borderTopRightRadius: theme.radius.lg,
    padding: theme.space(5),
    paddingBottom: theme.space(7),
  },
  sheetTitle: { fontFamily: theme.font.bold, fontSize: theme.size.h3, color: theme.color.text },
  sheetBody: { fontFamily: theme.font.regular, fontSize: theme.size.md, color: theme.color.textMuted, marginTop: theme.space(1) },
  sheetRow: { flexDirection: 'row', gap: theme.space(3), marginTop: theme.space(4) },
  btn: {
    flex: 1,
    paddingVertical: theme.space(3.5),
    borderRadius: theme.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPrimary: { backgroundColor: theme.color.accent },
  btnPrimaryText: { fontFamily: theme.font.bold, color: theme.color.onAccent, fontSize: theme.size.base },
  btnGhost: { backgroundColor: theme.color.bg, borderWidth: 1, borderColor: theme.color.border },
  btnGhostText: { fontFamily: theme.font.semibold, color: theme.color.text, fontSize: theme.size.base },
  dismiss: { alignItems: 'center', marginTop: theme.space(3) },
  dismissText: { fontFamily: theme.font.regular, color: theme.color.textMuted, fontSize: theme.size.md },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.space(10),
    backgroundColor: theme.color.bg,
  },
  centeredTitle: { fontFamily: theme.font.bold, fontSize: theme.size.h3, color: theme.color.text, textAlign: 'center' },
  centeredText: {
    fontFamily: theme.font.regular,
    fontSize: theme.size.md,
    color: theme.color.textMuted,
    textAlign: 'center',
    marginTop: theme.space(2),
    lineHeight: 20,
  },
  centeredBtn: { flex: 0, marginTop: theme.space(6), paddingHorizontal: theme.space(8) },
  modal: { flex: 1, backgroundColor: theme.color.bg },
  modalHeader: {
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
  modalTitle: { fontFamily: theme.font.semibold, fontSize: theme.size.xl, color: theme.color.text },
  modalCancel: { fontFamily: theme.font.regular, fontSize: theme.size.lg, color: theme.color.textMuted },
  modalSpacer: { width: 50 },
  modalSearch: {
    fontFamily: theme.font.regular,
    margin: theme.space(4),
    backgroundColor: theme.color.surface,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.space(3.5),
    paddingVertical: theme.space(3),
    fontSize: theme.size.base,
    color: theme.color.text,
  },
  modalList: { paddingHorizontal: theme.space(4), paddingBottom: theme.space(10), gap: theme.space(2) },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space(3),
    backgroundColor: theme.color.surface,
    borderWidth: 1,
    borderColor: theme.color.border,
    borderRadius: theme.radius.md,
    padding: theme.space(3.5),
  },
  linkName: { fontFamily: theme.font.semibold, fontSize: theme.size.base, color: theme.color.text },
  linkMeta: { fontFamily: theme.font.regular, fontSize: theme.size.sm, color: theme.color.textMuted, marginTop: 2 },
  linkWarn: { fontFamily: theme.font.semibold, fontSize: theme.size.xs, color: theme.color.warn },
}));
