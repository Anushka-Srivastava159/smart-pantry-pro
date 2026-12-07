/** Single source of truth for colour and spacing, so screens stay consistent. */
export const theme = {
  // Mostly white and grey, so room colours carry meaning; one accent for actions.
  color: {
    bg: '#FFFFFF',
    surface: '#FFFFFF',
    soft: '#F2F3F7',
    border: '#E3E5EC',
    text: '#161A22',
    textMuted: '#585F6E',
    accent: '#3D3BD9',
    accentSoft: '#ECECFD',
    ok: '#1B7A45',
    warn: '#9A4D00',
    danger: '#B3261E',
    dangerSoft: '#FCEBEA',
    ink: '#161A22',
    lowSoft: '#FFF0DB',
  },
  space: (n: number) => n * 4,
  radius: { sm: 10, md: 16, lg: 22, pill: 999 },
} as const;

/** Stock level drives the colour of the progress bar and the badges. */
export function stockStatus(current: number, min: number): 'out' | 'low' | 'ok' {
  if (current <= 0) return 'out';
  if (min > 0 && current <= min) return 'low';
  return 'ok';
}

export function statusColor(status: 'out' | 'low' | 'ok'): string {
  if (status === 'out') return theme.color.danger;
  if (status === 'low') return theme.color.warn;
  return theme.color.ok;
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

/** Swatches offered when picking a room colour. */
export const ROOM_PALETTE = [
  '#D97706', '#0284C7', '#0891B2', '#0D9488', '#15803D', '#7C3AED',
  '#C026D3', '#E11D48', '#4F46E5', '#475569', '#78716C', '#EA580C',
] as const;

/** A stable colour for a room that has none chosen, so new rooms still stand out. */
export function fallbackRoomColor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return ROOM_PALETTE[h % ROOM_PALETTE.length];
}
