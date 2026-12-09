export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
export type Day = (typeof DAYS)[number];

export interface SlotLike { id: number; subjectId: number; day: string; startTime: string; endTime: string; room: string }

export const toMinutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/** Half-open interval overlap: back-to-back classes (10:00 end, 10:00 start) do not overlap. */
export function overlaps(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return toMinutes(aStart) < toMinutes(bEnd) && toMinutes(bStart) < toMinutes(aEnd);
}

export interface Conflict { kind: 'time' | 'room'; day: string; a: SlotLike; b: SlotLike }

/** Two classes at overlapping times on one day (you cannot attend both), or the same room used twice. */
export function findConflicts(slots: SlotLike[]): Conflict[] {
  const out: Conflict[] = [];
  for (let i = 0; i < slots.length; i += 1) {
    for (let j = i + 1; j < slots.length; j += 1) {
      const a = slots[i];
      const b = slots[j];
      if (a.day !== b.day || !overlaps(a.startTime, a.endTime, b.startTime, b.endTime)) continue;
      const sameRoom = a.room.trim() !== '' && a.room.trim().toLowerCase() === b.room.trim().toLowerCase();
      out.push({ kind: sameRoom ? 'room' : 'time', day: a.day, a, b });
    }
  }
  return out;
}

export const slotLabel = (s: { startTime: string; endTime: string }) => `${s.startTime} - ${s.endTime}`;
