import type { Metadata } from "next";
import DailyView from "./DailyView";
import { DailyRollover } from "./DailyClock";
import { DAILY_AHEAD, dailyToday, shiftDate } from "@/lib/daily";

export const metadata: Metadata = {
  title: "Problem of the day",
  description:
    "One F=ma or USAPhO problem a day, the same for everyone, with the answer checked on the page and a full solution.",
  alternates: { canonical: "/daily" },
};

/**
 * Today's problem as of the build. The deploy runs once a day a little after
 * midnight Pacific; a reader who gets to the new day before it does is sent
 * on to that day's page, which the build made ahead of time.
 */
export default function DailyPage() {
  const today = dailyToday();
  return (
    <>
      <DailyRollover builtToday={today} latest={shiftDate(today, DAILY_AHEAD)} />
      <DailyView date={today} />
    </>
  );
}
