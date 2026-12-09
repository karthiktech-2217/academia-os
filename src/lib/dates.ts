export const pad = (n: number) => String(n).padStart(2, '0');

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const todayISO = () => toISODate(new Date());

/** Parses 'YYYY-MM-DD' or 'YYYY-MM-DDTHH:mm[:ss]' as LOCAL time (new Date('YYYY-MM-DD') would be UTC). */
export function parseLocal(iso: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(iso);
  if (!m) return new Date(iso);
  return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0));
}

/** Monday of the week containing the given ISO date. */
export function weekStart(iso: string): string {
  const d = parseLocal(iso);
  const offset = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - offset);
  return toISODate(d);
}

export function formatDate(iso: string): string {
  return parseLocal(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatShort(iso: string): string {
  return parseLocal(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}
