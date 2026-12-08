/**
 * The app's one style bucket: every colour, font, spacing and shape comes from
 * here. Light and minimal; inside a room the accent takes that room's colour.
 */
const light = {
  bg: '#F3F1F6',
  /** Page background, top to bottom. */
  gradient: ['#DCE6FB', '#F1EAF6', '#FCEBE0'],
  surface: '#FFFFFF',
  soft: '#FFFFFF',
  /** Matte translucent panels: room cards, list rows and their soft edge. */
  glass: 'rgba(255,255,255,0.55)',
  glassRow: 'rgba(255,255,255,0.85)',
  glassEdge: 'rgba(255,255,255,0.9)',
  border: '#E7E7EA',
  text: '#18181B',
  textMuted: '#5F5F68',
  accent: '#18181B',
  onAccent: '#FFFFFF',
  accentSoft: '#ECECEF',
  ok: '#2E7D46',
  warn: '#A1500C',
  lowSoft: '#FCF1E6',
  danger: '#B3261E',
  dangerSoft: '#FBEBEA',
  /** Behind item icons; stays light in both themes so every icon reads. */
  tile: '#F3F3F5',
  /** The snack bar, always the opposite of the page. */
  ink: '#18181B',
  onInk: '#FFFFFF',
  /** Dims the page behind a bottom sheet. */
  overlay: 'rgba(18,18,22,0.45)',
  /** Used for a room with no colour of its own. */
  roomFallback: '#6B6B75',
};

type Palette = typeof light;

const dark: Palette = {
  bg: '#121214',
  gradient: ['#23243A', '#17171C', '#1F1815'],
  surface: '#1C1C1F',
  glass: 'rgba(255,255,255,0.07)',
  glassRow: 'rgba(40,40,45,0.85)',
  glassEdge: 'rgba(255,255,255,0.1)',
  soft: '#252529',
  border: '#2E2E33',
  text: '#F2F2F4',
  textMuted: '#A6A6AF',
  accent: '#F2F2F4',
  onAccent: '#18181B',
  accentSoft: '#2C2C31',
  ok: '#7FCB94',
  warn: '#E8A468',
  lowSoft: '#34261A',
  danger: '#F09A92',
  dangerSoft: '#3A2220',
  tile: '#E9E9EC',
  ink: '#F2F2F4',
  onInk: '#18181B',
  overlay: 'rgba(0,0,0,0.6)',
  roomFallback: '#8E8E98',
};

type Scheme = 'light' | 'dark';
let scheme: Scheme = 'light';
let roomAccent: string | null = null;

export const setScheme = (next: Scheme) => {
  scheme = next;
};
/** The colour of the open room, or null for the neutral look. */
export const setAccent = (next: string | null) => {
  roomAccent = next;
};

/** Blend two #RRGGBB colours; amount is how much of the second one. */
const mix = (a: string, b: string, amount: number) =>
  '#' +
  [1, 3, 5]
    .map((i) =>
      Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - amount) + parseInt(b.slice(i, i + 2), 16) * amount)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');

const palettes: Record<string, Palette> = {};
const paletteKey = () => scheme + (roomAccent ?? '');

function palette(): Palette {
  return (palettes[paletteKey()] ??= (() => {
    const base = scheme === 'dark' ? dark : light;
    if (!roomAccent) return base;
    // Dark backgrounds need a paler version of the room colour to stay readable.
    const accent = scheme === 'dark' ? mix(roomAccent, '#FFFFFF', 0.45) : roomAccent;
    const tint = (colour: string, amount: number) => mix(colour, accent, amount);
    return {
      ...base,
      accent,
      onAccent: scheme === 'dark' ? '#18181B' : '#FFFFFF',
      accentSoft: tint(base.bg, 0.14),
      ok: accent,
      bg: tint(base.bg, 0.08),
      gradient: [tint(base.surface, 0.28), tint(base.surface, 0.12), tint(base.surface, 0.04)],
      border: tint(base.border, 0.1),
    };
  })());
}

/** The camera screen is always dark, whatever the theme. */
export const camera = {
  bg: '#000000',
  text: '#FFFFFF',
  frame: 'rgba(255,255,255,0.9)',
  hintBg: 'rgba(0,0,0,0.6)',
};

export const theme = {
  get color() {
    return palette();
  },
  /** Inter, loaded in App.tsx. Each weight is its own family, so set fontFamily, not fontWeight. */
  font: {
    regular: 'Inter_400Regular',
    medium: 'Inter_500Medium',
    semibold: 'Inter_600SemiBold',
    bold: 'Inter_700Bold',
    heavy: 'Inter_800ExtraBold',
  },
  /** Type scale. Use these instead of raw font sizes. */
  size: { xs: 12, sm: 13, md: 14, base: 15, lg: 16, xl: 17, h3: 20, h2: 24, h1: 30, display: 32 },
  space: (n: number) => n * 4,
  radius: { sm: 12, md: 16, lg: 22, pill: 999 },
  /** Page content stops growing past this width and sits in the middle on tablets and computers. */
  column: { width: '100%', maxWidth: 720, alignSelf: 'center' } as const,
  /** The narrowest a room or spot card may get; the grid fits as many as it can. */
  cardMin: 100,
  /** The see-through card every list row sits on. */
  get listCard() {
    return { borderRadius: 16, borderWidth: 1, borderColor: palette().glassEdge, backgroundColor: palette().glassRow };
  },
  /** A list row: picture, words, value, chevron. The same on every screen. */
  get listRow() {
    return {
      ...this.listCard,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      minHeight: 66,
      paddingHorizontal: 12,
      paddingVertical: 8,
    } as const;
  },
};

/**
 * Styles that follow the theme: built once per palette, on first use, and
 * re-read whenever a component renders.
 */
export function themed<T extends object>(make: () => T): T {
  const built: Record<string, T> = {};
  return new Proxy({} as T, {
    get: (_, key) => (built[paletteKey()] ??= make())[key as keyof T],
  });
}

/** Stock level drives the colour of the progress bar and the badges. */
export function stockStatus(current: number, min: number): 'out' | 'low' | 'ok' {
  if (current <= 0) return 'out';
  if (min > 0 && current <= min) return 'low';
  return 'ok';
}

/** Days until an ISO date; negative means already past. Null when untracked. */
export function daysUntil(iso: string): number | null {
  if (!iso) return null;
  const target = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

/** Units that read better scaled up once they get large. */
const UNIT_STEPS: Record<string, { at: number; factor: number; to: string }> = {
  g: { at: 1000, factor: 0.001, to: 'kg' },
  ml: { at: 1000, factor: 0.001, to: 'l' },
};

/** Renders "5 kg" rather than "5000 g" — 5000g is hard to read at a glance. */
export function formatQty(n: number, unit: string): string {
  const step = UNIT_STEPS[unit];
  if (step && n >= step.at) {
    const scaled = n * step.factor;
    return `${Number.isInteger(scaled) ? scaled : scaled.toFixed(1)} ${step.to}`;
  }
  return `${Math.round(n * 100) / 100} ${unit}`;
}
