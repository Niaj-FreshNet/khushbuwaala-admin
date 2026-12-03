"use client";

// A filter that lives in the page address, so a filtered list can be refreshed, bookmarked,
// sent to someone or opened in a new tab and shows exactly the same thing.
//
// Works like useState: the value changes at once on screen, and the address is updated quietly
// (no page reload, no scroll). A value equal to its default is left out of the address, so a
// plain list keeps a clean link. Needs a <Suspense> boundary above it (useSearchParams).
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

export function useUrlParam<T extends string | number>(key: string, defaultValue: T) {
  const params = useSearchParams();
  const [value, setValue] = useState<T>(() => {
    const raw = params.get(key);
    if (raw === null) return defaultValue;
    if (typeof defaultValue === "number") {
      const n = Number(raw);
      return (Number.isFinite(n) && n > 0 ? n : defaultValue) as T;
    }
    return raw as T;
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    // An empty value that is not the default is kept as "key=" (e.g. "all time" clears the dates,
    // and a refresh must not bring back this month's range).
    if (value === defaultValue || value === null || value === undefined) url.searchParams.delete(key);
    else url.searchParams.set(key, String(value));
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, "", url);
  }, [key, value, defaultValue]);

  return [value, setValue] as const;
}

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** The first day of this month and today, as yyyy-mm-dd (the lists' default date range). */
export const thisMonthRange = () => {
  const now = new Date();
  return { from: ymd(new Date(now.getFullYear(), now.getMonth(), 1)), to: ymd(now) };
};
