"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { dailyToday, formatDailyDate } from "@/lib/daily-date";

/*
 * The daily pages are static files, built by the deploy that runs once a day
 * a little after midnight Pacific. Anything that depends on what today is
 * therefore reads the reader's clock here, after the page loads, and falls
 * back to the build date in the static HTML.
 */

/** Today (Pacific), from the reader's clock once mounted; `builtToday` before. */
export function useDailyToday(builtToday: string) {
  const [today, setToday] = useState(builtToday);
  useEffect(() => setToday(dailyToday()), []);
  return today;
}

/**
 * On /daily: once the date has turned over since the build, go to the new
 * day's page, which every build makes ahead of time (DAILY_AHEAD). If even
 * that is out of date (a deploy did not run), stay on the last built day.
 */
export function DailyRollover({ builtToday, latest }: { builtToday: string; latest: string }) {
  useEffect(() => {
    const today = dailyToday();
    if (today > builtToday && today <= latest) window.location.replace(`/daily/${today}`);
  }, [builtToday, latest]);
  return null;
}

/** The line under the date: today's problem, a past one, or one not out yet. */
export function DailyIntro({ date, builtToday }: { date: string; builtToday: string }) {
  const today = useDailyToday(builtToday);
  if (date === today)
    return (
      <>
        One problem a day for everyone, picked from the bank. A new one comes out at midnight
        Pacific time.
      </>
    );
  const todayLink = (
    <Link prefetch={false} href="/daily" className="link">
      Today&apos;s problem
    </Link>
  );
  if (date > today)
    return (
      <>
        This one comes out on {formatDailyDate(date)}. {todayLink}
      </>
    );
  return <>A past problem of the day. {todayLink}</>;
}

/** Holds back a problem whose day has not come yet in the reader's time zone. */
export function DailyGate({
  date,
  builtToday,
  children,
}: {
  date: string;
  builtToday: string;
  children: React.ReactNode;
}) {
  const today = useDailyToday(builtToday);
  if (date > today)
    return (
      <p className="sans py-6 text-sm text-[var(--ink-soft)]">
        Come back at midnight Pacific time.
      </p>
    );
  return <>{children}</>;
}

/** "Next day" from a past day, once that next day has come and its page exists. */
export function DailyNext({
  next,
  latest,
  builtToday,
}: {
  next: string;
  latest: string;
  builtToday: string;
}) {
  const today = useDailyToday(builtToday);
  if (next > today || next > latest) return null;
  return (
    <p className="sans mt-3 text-sm">
      <Link prefetch={false} href={next === today ? "/daily" : `/daily/${next}`} className="link">
        Next day →
      </Link>
    </p>
  );
}

/**
 * Shows the entry for the reader's date out of a few built ahead of time
 * (the home page builds today's and tomorrow's problem). If the reader's
 * date has none, because a deploy did not run, the build day's stays up.
 */
export function DailyByDate({
  builtToday,
  days,
}: {
  builtToday: string;
  days: Record<string, React.ReactNode>;
}) {
  const today = useDailyToday(builtToday);
  return <>{days[today] ?? days[builtToday]}</>;
}
