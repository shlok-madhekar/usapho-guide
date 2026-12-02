import { PROBLEMS, isSolvable, type BankProblem } from "@/lib/problems";
import { findModule } from "@/lib/curriculum";
import { DAILY_START, daysBetween, shiftDate } from "@/lib/daily-date";

export * from "@/lib/daily-date";

/**
 * The problem of the day. Server-only: it reads the full problem set.
 *
 * Every reader gets the same problem on the same day, with no database:
 * the pick is a pure function of the date and the problem set.
 *
 * How a day is picked: each candidate gets a score hash(date, id) and the
 * lowest score wins, skipping anything picked in the past year, so nothing
 * comes back around within a year. Adding problems leaves every day before
 * the first one a new problem wins unchanged; days after it may shift.
 */

/** No problem repeats within this many days. */
const NO_REPEAT_DAYS = 365;

/**
 * One good problem a day: solvable on the page, and past the one-formula
 * warm-ups, so it is worth coming back for.
 */
const POOL: BankProblem[] = PROBLEMS.filter(
  (p) => isSolvable(p) && p.difficulty !== "Easy"
).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

/** FNV-1a, 32-bit: small, fast and the same on every machine. */
function hash(text: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

// picks are worked out once per server process, from DAILY_START onwards
const picks: string[] = [];

/** The problem for a date, or null before DAILY_START. */
export function dailyProblem(date: string): BankProblem | null {
  const target = daysBetween(DAILY_START, date);
  if (!Number.isInteger(target) || target < 0 || POOL.length === 0) return null;

  while (picks.length <= target) {
    const day = shiftDate(DAILY_START, picks.length);
    const recent = new Set(picks.slice(-Math.min(NO_REPEAT_DAYS, POOL.length - 1)));
    let best: BankProblem | null = null;
    let bestScore = Infinity;
    for (const p of POOL) {
      if (recent.has(p.id)) continue;
      const score = hash(`${day}|${p.id}`);
      if (score < bestScore) {
        best = p;
        bestScore = score;
      }
    }
    picks.push(best!.id);
  }
  return POOL.find((p) => p.id === picks[target]) ?? null;
}

/** The lesson a problem belongs to, for a "review the lesson" link. */
export function dailyLesson(problem: BankProblem) {
  const found = findModule(problem.module);
  return found ? { slug: found.module.slug, title: found.module.title } : null;
}
