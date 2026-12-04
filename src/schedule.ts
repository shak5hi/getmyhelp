/**
 * Display for an assignment's time of day.
 *
 * The backend now sends a real `start_time` ("HH:MM:SS", society-local wall
 * clock, no zone: never convert it) and `duration_minutes`. The two are always
 * both set or both null. They are the truth: `assigned_time_slots` is the old
 * 30-minute grid (06:00 to 20:00), which rounds a 45-minute job out to an hour
 * and holds nothing at all for work at 05:30 or 21:00.
 *
 * When they are null, which happens for older assignments whose slots have gaps,
 * we fall back to the slot list.
 */
export type Schedule = {
  start_time?: string | null;
  duration_minutes?: number | null;
  assigned_time_slots?: string[] | null;
};

const fmt = (min: number) =>
  `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/**
 * "07:30 – 08:15", the slot list as a fallback, or null when the assignment
 * carries no time at all. Callers choose their own empty text, because a card
 * subtitle should show nothing where a details screen says "Time not set".
 */
export function formatSchedule(a: Schedule | null | undefined): string | null {
  if (!a) return null;
  if (a.start_time && a.duration_minutes) {
    const [h, m] = a.start_time.split(":").map(Number);
    if (Number.isFinite(h) && Number.isFinite(m)) {
      const startMin = h * 60 + m;
      // The server keeps the end at or before midnight. If the end is exactly
      // 24:00, fmt wraps it to "00:00", which still reads correctly.
      return `${fmt(startMin)} – ${fmt(startMin + a.duration_minutes)}`;
    }
  }
  const slots = Array.isArray(a.assigned_time_slots) ? a.assigned_time_slots.filter(Boolean) : [];
  return slots.length ? slots.join(", ") : null;
}
