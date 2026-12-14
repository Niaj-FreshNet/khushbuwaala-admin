"use client";

// Date ranges of the order lists. Only the period's name is kept in the address, and its dates are
// worked out from today (Bangladesh), so "This month" is right on a page left open overnight and
// in an old bookmark.
import { useEffect, useState } from "react";

export const PERIODS = [
  { value: "TODAY", label: "Today" },
  { value: "YESTERDAY", label: "Yesterday" },
  { value: "LAST_7_DAYS", label: "Last 7 days" },
  { value: "LAST_30_DAYS", label: "Last 30 days" },
  { value: "THIS_MONTH", label: "This month" },
  { value: "LAST_MONTH", label: "Last month" },
  { value: "LAST_3_MONTHS", label: "Last 3 months" },
  { value: "THIS_YEAR", label: "This year" },
  { value: "ALL", label: "All time" },
] as const;

export type DateRange = { from: string; to: string };

const dhakaToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date());

/** Today in Bangladesh as yyyy-mm-dd; changes by itself at midnight. */
export function useDhakaToday() {
  const [today, setToday] = useState(dhakaToday);
  useEffect(() => {
    const t = setInterval(() => setToday(dhakaToday()), 60_000);
    return () => clearInterval(t);
  }, []);
  return today;
}

/** The dates of a period (blank = no limit). CUSTOM uses the dates given. */
export function rangeOfPeriod(period: string, today: string, custom: DateRange): DateRange {
  const [y, m, d] = today.split("-").map(Number);
  const day = (year: number, month: number, date: number) => new Date(Date.UTC(year, month - 1, date)).toISOString().slice(0, 10);
  switch (period) {
    case "TODAY": return { from: today, to: today };
    case "YESTERDAY": return { from: day(y, m, d - 1), to: day(y, m, d - 1) };
    case "LAST_7_DAYS": return { from: day(y, m, d - 6), to: today };
    case "LAST_30_DAYS": return { from: day(y, m, d - 29), to: today };
    case "LAST_MONTH": return { from: day(y, m - 1, 1), to: day(y, m, 0) };
    case "LAST_3_MONTHS": return { from: day(y, m - 2, 1), to: today };
    case "THIS_YEAR": return { from: day(y, 1, 1), to: today };
    case "ALL": return { from: "", to: "" };
    case "CUSTOM":
      // typed the wrong way round: read them in order
      return custom.from && custom.to && custom.from > custom.to ? { from: custom.to, to: custom.from } : custom;
    default: return { from: day(y, m, 1), to: today };
  }
}

const show = (s: string, opts: Intl.DateTimeFormatOptions) => {
  const d = new Date(`${s}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? s : new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...opts }).format(d);
};

/** "1 – 14 Dec 2026", "28 Nov – 4 Dec 2026", "From 1 Dec 2026", "All time" */
export function rangeText({ from, to }: DateRange): string {
  const full = { day: "numeric", month: "short", year: "numeric" } as const;
  if (!from && !to) return "All time";
  if (!from) return `Until ${show(to, full)}`;
  if (!to) return `From ${show(from, full)}`;
  if (from === to) return show(from, full);
  if (from.slice(0, 7) === to.slice(0, 7)) return `${show(from, { day: "numeric" })} – ${show(to, full)}`;
  if (from.slice(0, 4) === to.slice(0, 4)) return `${show(from, { day: "numeric", month: "short" })} – ${show(to, full)}`;
  return `${show(from, full)} – ${show(to, full)}`;
}
