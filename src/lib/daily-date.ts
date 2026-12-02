/**
 * Dates for the problem of the day. No problem data here, so client
 * components can import it: the site is a static export, and the switch to a
 * new day happens in the reader's browser (see src/app/daily/DailyClock.tsx).
 *
 * The day turns over at midnight Pacific time, so it is one date across the
 * US the whole school day.
 */

export const DAILY_TIME_ZONE = "America/Los_Angeles";

/** The first problem of the day; there is no archive before it. */
export const DAILY_START = "2026-11-15";

/**
 * Pages are built for this many days past the build date. The deploy runs
 * once a day, a little after midnight Pacific, so a build always has the next
 * day's page ready for the reader whose clock gets there first.
 */
export const DAILY_AHEAD = 1;

const DAY_MS = 86_400_000;
const toDay = (date: string) => Date.parse(`${date}T00:00:00Z`) / DAY_MS;
const fromDay = (day: number) => new Date(day * DAY_MS).toISOString().slice(0, 10);

/** Adds whole days to a YYYY-MM-DD date. */
export const shiftDate = (date: string, days: number) => fromDay(toDay(date) + days);

/** Whole days from one YYYY-MM-DD date to another. */
export const daysBetween = (from: string, to: string) => toDay(to) - toDay(from);

/** Today's date where the daily problem is set, as YYYY-MM-DD. */
export function dailyToday(now = new Date()) {
  // en-CA formats as YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: DAILY_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export const isDailyDate = (text: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(text) && fromDay(toDay(text)) === text;

/** Every date with a built page: DAILY_START through DAILY_AHEAD days past `today`. */
export function dailyDates(today = dailyToday()) {
  const last = shiftDate(today, DAILY_AHEAD);
  const dates: string[] = [];
  for (let d = DAILY_START; d <= last; d = shiftDate(d, 1)) dates.push(d);
  return dates;
}

/** A date as the page shows it: "Saturday, November 15". */
export const formatDailyDate = (date: string) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
