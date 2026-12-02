/** Date helpers. All laundry dates are calendar dates in Europe/Stockholm ("YYYY-MM-DD"). */
export const TZ = "Europe/Stockholm";

export type DateStr = string; // YYYY-MM-DD

function parts(d: Date, timeZone = TZ) {
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const get = (t: string) => p.find((x) => x.type === t)!.value;
  return { y: get("year"), m: get("month"), d: get("day"), h: get("hour"), min: get("minute") };
}

/** Today's date in Stockholm. */
export function todayStockholm(now = new Date()): DateStr {
  const p = parts(now);
  return `${p.y}-${p.m}-${p.d}`;
}

/** Minutes since midnight in Stockholm. */
export function minutesNowStockholm(now = new Date()): number {
  const p = parts(now);
  return Number(p.h) * 60 + Number(p.min);
}

export function addDays(date: DateStr, n: number): DateStr {
  const [y, m, d] = date.split("-").map(Number);
  const x = new Date(Date.UTC(y, m - 1, d + n));
  return x.toISOString().slice(0, 10);
}

/** Monday of the ISO week that contains the date. */
export function weekStart(date: DateStr): DateStr {
  const [y, m, d] = date.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday
  return addDays(date, -((dow + 6) % 7));
}

/** The exact instant a Stockholm wall-clock time happens (handles summer time). */
export function stockholmInstant(date: DateStr, time: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  // Start from the UTC guess and correct by the zone offset at that moment (twice for DST edges).
  let t = Date.UTC(y, m - 1, d, hh, mm);
  for (let i = 0; i < 2; i++) {
    const p = parts(new Date(t));
    const asUtc = Date.UTC(Number(p.y), Number(p.m) - 1, Number(p.d), Number(p.h), Number(p.min));
    t -= asUtc - Date.UTC(y, m - 1, d, hh, mm);
  }
  return new Date(t);
}

/** True when a booking can still be cancelled (cutoff hours before the start). */
export function canCancel(date: DateStr, startTime: string, cutoffHours = 2, now = new Date()): boolean {
  return stockholmInstant(date, startTime).getTime() - cutoffHours * 3600_000 > now.getTime();
}

/** When the reminder for a booking should be sent. */
export function reminderAt(date: DateStr, startTime: string, minutesBefore: number): Date {
  return new Date(stockholmInstant(date, startTime).getTime() - minutesBefore * 60_000);
}

/** How many bookings in the same ISO week as `date` (weekly limit check on the client). */
export function countInWeek(dates: DateStr[], date: DateStr): number {
  const ws = weekStart(date);
  const we = addDays(ws, 7);
  return dates.filter((d) => d >= ws && d < we).length;
}

export function formatDay(date: DateStr, locale: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }) {
  const [y, m, d] = date.split("-").map(Number);
  return new Intl.DateTimeFormat(locale === "sv" ? "sv-SE" : "en-GB", { ...opts, timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function formatDateTime(iso: string | Date, locale: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) {
  return new Intl.DateTimeFormat(locale === "sv" ? "sv-SE" : "en-GB", { ...opts, timeZone: TZ }).format(new Date(iso));
}

export function hhmm(time: string) {
  return time.slice(0, 5);
}
