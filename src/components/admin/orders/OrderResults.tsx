"use client";

// What sits between the filter bar and the list: how many orders matched, sorting and tools, and the
// totals. The totals come from the backend and cover every matching order, not the rows on the page.
import type { ReactNode } from "react";
import { Loader2, MoreHorizontal, RefreshCw } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { rangeText } from "@/lib/datePeriods";
import type { OrderFilterState } from "@/lib/useOrderFilters";
import type { OrderListSummary } from "@/types/order.types";
import { cn } from "@/lib/utils";

const taka = (n: number) => `${n < 0 ? "-" : ""}৳${Math.abs(Math.round(n)).toLocaleString("en-US")}`;

const SORTS = [
  { value: "orderTime:desc", label: "Newest first" },
  { value: "orderTime:asc", label: "Oldest first" },
  { value: "amount:desc", label: "Highest amount" },
  { value: "amount:asc", label: "Lowest amount" },
  { value: "status:asc", label: "Status A to Z" },
  { value: "status:desc", label: "Status Z to A" },
];

const iconButton =
  "inline-flex h-9 w-9 items-center justify-center rounded-md border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 md:h-8 md:w-8";

/** "47 orders, 1 – 14 Dec 2026", sorting, refresh, and a menu for the rest. */
export function OrderResultBar({
  state,
  total,
  isUpdating,
  isFetching,
  onRefresh,
  noun = "order",
  menu,
}: {
  state: OrderFilterState;
  total?: number;
  isUpdating: boolean;
  isFetching: boolean;
  onRefresh: () => void;
  noun?: "order" | "sale";
  menu?: ReactNode;
}) {
  const { values, set, range, allDates, kind } = state;
  const searching = !!values.q;
  return (
    <div className="flex items-center justify-between gap-3 px-1 print:hidden">
      <p className="min-w-0 text-xs text-gray-500" aria-live="polite">
        <span className="text-sm font-bold tabular-nums text-gray-900">
          {total === undefined ? "Loading" : `${total.toLocaleString("en-US")} ${noun}${total === 1 ? "" : "s"}`}
        </span>{" "}
        {isUpdating && <Loader2 className="mr-1 inline h-3.5 w-3.5 animate-spin text-gray-500" aria-label="Updating" />}
        <span className="block sm:inline">{searching ? `found in ${allDates ? "all dates" : rangeText(range)}${kind === "WEBSITE" ? ", website and manual" : ""}` : rangeText(range)}</span>
        {searching && values.period !== "ALL" && (
          <button
            type="button"
            onClick={() => set({ inDates: allDates ? "1" : "" })}
            className="font-semibold text-gray-700 underline sm:ml-2 underline-offset-2 hover:text-gray-900"
          >
            {allDates ? `Only ${rangeText(range)}` : "Search all dates"}
          </button>
        )}
      </p>
      <div className="flex shrink-0 items-center gap-1.5">
        <Select
          value={`${values.sort}:${values.dir}`}
          onValueChange={(v) => {
            const [sort, dir] = v.split(":");
            set({ sort, dir });
          }}
        >
          <SelectTrigger
            aria-label="Sort"
            className="gap-1.5 border-gray-200 bg-white px-2.5 text-xs font-medium text-gray-600 shadow-none data-[size=default]:h-9 md:data-[size=default]:h-8"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end">
            {SORTS.map((s) => (
              <SelectItem key={s.value} value={s.value} className="text-xs">
                {s.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <button type="button" aria-label="Refresh" title="Refresh" onClick={onRefresh} disabled={isFetching} className={iconButton}>
          <RefreshCw className={cn("h-3.5 w-3.5", isFetching && "animate-spin")} />
        </button>
        {menu && (
          <DropdownMenu>
            <DropdownMenuTrigger aria-label="More" title="More" className={iconButton}>
              <MoreHorizontal className="h-4 w-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">{menu}</DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </div>
  );
}

function Figure({ label, value, note, tone, className }: { label: string; value: string; note?: string; tone?: string; className?: string }) {
  return (
    <div className={cn("min-w-0 bg-white px-3 py-2", className)}>
      <p className="truncate text-[11px] font-medium text-gray-500">{label}</p>
      <p className={cn("truncate text-sm font-bold tabular-nums", tone ?? "text-gray-900")}>{value}</p>
      {note && <p className="text-[10px] leading-3.5 text-gray-400">{note}</p>}
    </div>
  );
}

/** Totals of the whole result, or of the ticked rows. `profit` only for the Super Admin. */
export function OrderTotals({
  summary: s,
  profit,
  ticked,
  dim,
  onUntick,
  actions,
}: {
  summary: OrderListSummary;
  profit?: number;
  ticked: number;
  dim: boolean;
  onUntick: () => void;
  actions?: ReactNode;
}) {
  const lost = s.totalCount - s.totalValidCount;
  return (
    <div className={cn("overflow-hidden rounded-xl border transition-opacity duration-200", ticked ? "border-gray-900" : "border-gray-200", dim && "opacity-50")}>
      {ticked > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 bg-gray-50 px-3 py-1.5 text-xs">
          <span className="font-semibold text-gray-900">Totals of {ticked} ticked</span>
          <button type="button" onClick={onUntick} className="h-8 font-semibold text-gray-600 underline underline-offset-2 hover:text-gray-900">
            Untick
          </button>
          <span className="ml-auto flex items-center gap-2">{actions}</span>
        </div>
      )}
      <div className={cn("grid grid-cols-3 gap-px bg-gray-200", profit === undefined ? "lg:grid-cols-6" : "lg:grid-cols-7")}>
        <Figure label="Orders" value={s.totalCount.toLocaleString("en-US")} note={lost ? `${lost} canceled or returned` : "none canceled"} />
        <Figure label="Paid" value={s.paidCount.toLocaleString("en-US")} note="orders" tone="text-emerald-700" />
        <Figure label="Due" value={s.dueCount.toLocaleString("en-US")} note="orders" tone={s.dueCount ? "text-rose-600" : undefined} />
        <Figure label="Total COD" value={taka(s.totalCodAmount)} note="with delivery" />
        <Figure label="Total bill" value={taka(s.totalBillAmount)} note="products only" />
        <Figure label="Received" value={taka(s.totalRcvAmount)} note="delivered and paid" />
        {profit !== undefined && (
          <Figure
            label="Net profit"
            value={taka(profit)}
            note="before shop expenses"
            tone={profit >= 0 ? "text-emerald-700" : "text-rose-600"}
            className="col-span-3 lg:col-span-1"
          />
        )}
      </div>
    </div>
  );
}

/** Nothing matched: say why, and offer the one step that helps. */
export function NoOrders({ state, noun = "order" }: { state: OrderFilterState; noun?: "order" | "sale" }) {
  const { values, anyFilter, allDates, clearFilters, set, range } = state;
  const searching = !!values.q;
  const step = anyFilter
    ? { text: searching ? "Search without the filters" : "Clear filters", run: clearFilters }
    : searching && !allDates && values.period !== "ALL"
      ? { text: "Search all dates", run: () => set({ inDates: "" }) }
      : !searching && values.period !== "ALL"
        ? { text: "Show all time", run: () => set({ period: "ALL", from: "", to: "" }) }
        : null;
  const where = searching ? `match “${values.q}”` : values.period === "ALL" ? "found" : `in ${rangeText(range)}`;
  return (
    <div className="px-4 py-10 text-center">
      <p className="text-sm font-semibold text-gray-900">
        No {noun}s {where}
        {anyFilter ? " with these filters" : ""}
      </p>
      {step && (
        <button
          type="button"
          onClick={step.run}
          className="mt-2 h-9 rounded-md border border-gray-300 bg-white px-3 text-xs font-semibold text-gray-700 hover:bg-gray-50"
        >
          {step.text}
        </button>
      )}
    </div>
  );
}
