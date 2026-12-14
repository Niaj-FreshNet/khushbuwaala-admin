"use client";

// A whole set of list filters kept in the page address: refresh, bookmark, share or go back and the
// list is the same. The address is the one source of truth, so the filters on screen, the tabs and
// the side menu can never disagree.
//
// `replaceState(null, ...)` matters: Next then keeps useSearchParams in step with the address.
// (Passing window.history.state skips that, which is how a tab change used to bring back filters
// that had been cleared, or drop the ones that were set.)
//
// A value equal to its default is left out of the address. Needs a <Suspense> boundary above it.
import { useCallback, useMemo } from "react";
import { useSearchParams } from "next/navigation";

export type FilterValues = Record<string, string | number>;

/** `defaults` must be a constant outside the component. */
export function useUrlFilters<T extends FilterValues>(defaults: T) {
  const search = useSearchParams().toString();

  const values = useMemo(() => {
    const params = new URLSearchParams(search);
    const out: FilterValues = { ...defaults };
    for (const key of Object.keys(defaults)) {
      const raw = params.get(key);
      if (raw === null) continue;
      if (typeof defaults[key] === "number") {
        const n = Number(raw);
        if (Number.isFinite(n) && n > 0) out[key] = n;
      } else out[key] = raw;
    }
    return out as T;
  }, [search, defaults]);

  const update = useCallback(
    (patch: Partial<T>) => {
      const url = new URL(window.location.href);
      for (const [key, value] of Object.entries(patch)) {
        if (value === undefined || value === defaults[key]) url.searchParams.delete(key);
        else url.searchParams.set(key, String(value));
      }
      if (url.href !== window.location.href) window.history.replaceState(null, "", url);
    },
    [defaults]
  );

  return [values, update] as const;
}
