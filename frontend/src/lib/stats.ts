// Statistics computed from the focus sessions in the store. Only focus sessions are recorded,
// so every session here counts as focus time. Days are the browser's local calendar days.

import type { Session } from "./store";

/** Local calendar day as "YYYY-MM-DD". */
export const dayKey = (ts: number) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Midnight of the local day `offset` days from the day of `now` (negative = past). */
const dayStart = (now: number, offset: number) => {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + offset); // setDate, not +24h, so DST days stay correct
  return d.getTime();
};

export interface DayTotal {
  key: string;
  start: number; // local midnight, ms
  count: number;
  seconds: number;
}

/** Sessions and seconds per day key. */
export function totalsByDay(sessions: Session[]) {
  const map = new Map<string, { count: number; seconds: number }>();
  for (const s of sessions) {
    const k = dayKey(s.startedAt);
    const cur = map.get(k) ?? { count: 0, seconds: 0 };
    cur.count += 1;
    cur.seconds += s.duration;
    map.set(k, cur);
  }
  return map;
}

/** The last `n` days, oldest first, ending today. Days without sessions are included as zero. */
export function lastDays(byDay: Map<string, { count: number; seconds: number }>, n: number, now = Date.now()): DayTotal[] {
  const out: DayTotal[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const start = dayStart(now, -i);
    const key = dayKey(start);
    const t = byDay.get(key);
    out.push({ key, start, count: t?.count ?? 0, seconds: t?.seconds ?? 0 });
  }
  return out;
}

/**
 * Current streak: consecutive days with at least one focus session, ending today.
 * A day without sessions yet does not break it until the day is over, so if today is
 * still empty the streak is counted up to yesterday.
 */
export function currentStreak(byDay: Map<string, unknown>, now = Date.now()) {
  let offset = byDay.has(dayKey(now)) ? 0 : -1;
  let n = 0;
  while (byDay.has(dayKey(dayStart(now, offset)))) {
    n += 1;
    offset -= 1;
  }
  return n;
}

/** Longest run of consecutive days with sessions, over all recorded history. */
export function bestStreak(byDay: Map<string, unknown>) {
  const days = [...byDay.keys()].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const k of days) {
    // the day after `prev`, computed from local noon so DST cannot shift it to another date
    const next = prev ? dayKey(new Date(`${prev}T12:00:00`).getTime() + 86_400_000) : null;
    run = next === k ? run + 1 : 1;
    best = Math.max(best, run);
    prev = k;
  }
  return best;
}

export const WEEKDAY_SHORT = ["Ya", "Du", "Se", "Ch", "Pa", "Ju", "Sh"]; // getDay(): 0 = Sunday
const MONTHS = ["yan", "fev", "mar", "apr", "may", "iyn", "iyl", "avg", "sen", "okt", "noy", "dek"];

/** "Bugun", "Kecha" or "9-dek" (with the year when it is not this year). */
export function dayLabel(start: number, now = Date.now()) {
  const k = dayKey(start);
  if (k === dayKey(now)) return "Bugun";
  if (k === dayKey(dayStart(now, -1))) return "Kecha";
  const d = new Date(start);
  const base = `${d.getDate()}-${MONTHS[d.getMonth()]}`;
  return d.getFullYear() === new Date(now).getFullYear() ? base : `${base} ${d.getFullYear()}`;
}

export const fmtDuration = (sec: number) => {
  const m = Math.round(sec / 60);
  if (m < 60) return `${m} daq`;
  return m % 60 ? `${Math.floor(m / 60)} soat ${m % 60} daq` : `${m / 60} soat`;
};

export const fmtClock = (ts: number) => {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};
