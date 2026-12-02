import type { Metadata } from "next";
import DailyView from "../DailyView";
import { dailyDates, formatDailyDate } from "@/lib/daily";

/**
 * One page per day, from the first day through DAILY_AHEAD days past the
 * build, all built ahead of time (the site is a static export). Any other
 * date is the 404 page. Whether a day is today, past or still to come is
 * worked out in the reader's browser; see DailyClock.
 */
export const dynamicParams = false;

export function generateStaticParams() {
  return dailyDates().map((date) => ({ date }));
}

export function generateMetadata({ params }: { params: { date: string } }): Metadata {
  return {
    title: `Problem of the day, ${formatDailyDate(params.date)}`,
    alternates: { canonical: `/daily/${params.date}` },
  };
}

export default function PastDailyPage({ params }: { params: { date: string } }) {
  return <DailyView date={params.date} />;
}
