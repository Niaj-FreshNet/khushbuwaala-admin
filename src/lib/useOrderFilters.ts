"use client";

// The filters shared by the three order lists (Website, All, Manual) and the request they make.
import { useCallback, useMemo, useState } from "react";
import { rangeOfPeriod, useDhakaToday } from "@/lib/datePeriods";
import { useUrlFilters } from "@/lib/useUrlFilters";
import type { OrderListQuery } from "@/types/order.types";

const DEFAULTS = {
  q: "",
  /** "1": a search keeps to the chosen dates. Otherwise it looks through every date. */
  inDates: "",
  period: "THIS_MONTH",
  from: "",
  to: "",
  status: "ALL",
  payment: "ALL",
  method: "ALL",
  district: "",
  platform: "ALL",
  product: "",
  productName: "",
  sort: "orderTime",
  dir: "desc",
  page: 1,
  limit: 20,
};
export type OrderFilterValues = typeof DEFAULTS;
export type SetOrderFilters = (patch: Partial<OrderFilterValues>) => void;

export type OrderListKind = "WEBSITE" | "ALL" | "MANUAL";

export function useOrderFilters(kind: OrderListKind) {
  const [values, update] = useUrlFilters(DEFAULTS);
  const today = useDhakaToday();

  /** Any change of filter starts again from page 1. */
  const set = useCallback<SetOrderFilters>((patch) => update({ page: 1, ...patch }), [update]);

  const range = useMemo(
    () => rangeOfPeriod(values.period, today, { from: values.from, to: values.to }),
    [values.period, values.from, values.to, today]
  );
  const q = values.q.trim();
  const allDates = !!q && !values.inDates;

  const query = useMemo(() => {
    const v = values;
    const args: OrderListQuery = { page: v.page, limit: v.limit, sort: `${v.dir === "asc" ? "" : "-"}${v.sort}` };
    if (q) args.searchTerm = q;
    // a search on the Website tab looks through manual sales too, so nobody has to guess the tab
    if (kind === "WEBSITE" && !q) args.orderSource = "WEBSITE";
    if (v.status !== "ALL") args.status = v.status;
    if (v.payment !== "ALL") args.payment = v.payment;
    if (v.method !== "ALL") args.method = v.method;
    if (v.district) args.district = v.district;
    if (v.product) args.productId = v.product;
    if (kind === "MANUAL" && v.platform !== "ALL") {
      // Showroom is the order source: an edited showroom sale can have an empty platform
      if (v.platform === "SHOWROOM") args.source = "SHOWROOM";
      else args.platform = v.platform;
    }
    if (!allDates) {
      if (range.from) args.dateFrom = range.from;
      if (range.to) args.dateTo = range.to;
    }
    return args;
  }, [values, q, allDates, range, kind]);

  /** Filters in use besides the search, the dates and the status row */
  const extraCount = [
    values.payment !== "ALL",
    values.method !== "ALL",
    !!values.district,
    !!values.product,
    kind === "MANUAL" && values.platform !== "ALL",
  ].filter(Boolean).length;
  const anyFilter = extraCount > 0 || values.status !== "ALL";

  const clearFilters = useCallback(
    () => set({ status: "ALL", payment: "ALL", method: "ALL", district: "", platform: "ALL", product: "", productName: "" }),
    [set]
  );

  return { kind, values, set, update, range, query, allDates, extraCount, anyFilter, clearFilters };
}
export type OrderFilterState = ReturnType<typeof useOrderFilters>;

/**
 * Ticked rows. They belong to the list they were ticked on: changing a filter or the page unticks
 * them, and a row that left the list no longer counts, so "Delete" can never include an order that
 * is not on screen.
 */
export function useTickedRows(listKey: string, rows: { id: string }[] | undefined) {
  const [ticked, setTicked] = useState<{ key: string; ids: string[] }>({ key: listKey, ids: [] });
  const ids = useMemo(() => {
    if (ticked.key !== listKey) return [];
    const shown = new Set((rows ?? []).map((r) => r.id));
    return ticked.ids.filter((id) => shown.has(id));
  }, [ticked, listKey, rows]);
  const setIds = useCallback(
    (next: string[] | ((prev: string[]) => string[])) =>
      setTicked((prev) => {
        const current = prev.key === listKey ? prev.ids : [];
        return { key: listKey, ids: typeof next === "function" ? next(current) : next };
      }),
    [listKey]
  );
  return [ids, setIds] as const;
}
