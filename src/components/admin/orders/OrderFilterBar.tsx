"use client";

// The filter bar of the order lists. Search and dates are always in view; on a phone the other
// filters open under them. Every change applies at once.
import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Loader2, Search, SlidersHorizontal, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { useGetAllProductsAdminQuery } from "@/redux/store/api/product/productApi";
import { PERIODS, rangeText } from "@/lib/datePeriods";
import { PAYMENT_METHOD_FILTERS } from "@/lib/paymentMethods";
import { PLATFORMS } from "@/lib/salePlatforms";
import type { OrderFilterState } from "@/lib/useOrderFilters";
import type { OrderListCounts } from "@/types/order.types";
import { cn } from "@/lib/utils";

const control = (active: boolean) =>
  cn(
    "inline-flex h-10 w-full min-w-0 items-center justify-between gap-1.5 rounded-lg border bg-white px-2.5 text-left text-xs shadow-none outline-none transition-colors hover:border-gray-400 focus-visible:border-gray-900 focus-visible:ring-0 md:h-9 md:w-auto",
    active ? "border-gray-900 font-semibold text-gray-900" : "border-gray-200 font-medium text-gray-600"
  );

function SearchBox({ value, onSearch }: { value: string; onSearch: (q: string) => void }) {
  const [text, setText] = useState(value);
  const [seen, setSeen] = useState(value);
  const [sent, setSent] = useState(value);
  // changed from outside (a button, the back key): show that. Our own search coming back never
  // touches the box, so typing on while results load is safe.
  if (value !== seen) {
    setSeen(value);
    if (value !== sent) setText(value);
    setSent(value);
  }
  const send = (q: string) => {
    setSent(q);
    onSearch(q);
  };
  const latest = useRef(send);
  useEffect(() => {
    latest.current = send;
  });
  useEffect(() => {
    if (text.trim() === value) return;
    const t = setTimeout(() => latest.current(text.trim()), 300);
    return () => clearTimeout(t);
  }, [text, value]);
  const clear = () => {
    setText("");
    send("");
  };

  return (
    <div className="relative min-w-0 flex-1 md:min-w-56">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
      <input
        type="search"
        enterKeyHint="search"
        aria-label="Search orders"
        placeholder="Phone, name, invoice or address"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") send(text.trim());
          if (e.key === "Escape") clear();
        }}
        className={cn(
          "h-10 w-full rounded-lg border bg-white pl-9 pr-9 text-base text-gray-900 outline-none transition-colors placeholder:text-gray-400 hover:border-gray-400 focus:border-gray-900 md:h-9 md:text-sm [&::-webkit-search-cancel-button]:hidden",
          text ? "border-gray-900" : "border-gray-200"
        )}
      />
      {text && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={clear}
          className="absolute right-0 top-0 flex h-full w-9 items-center justify-center text-gray-400 hover:text-gray-900"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

const isFullDate = (s: string) => /^20\d{2}-\d{2}-\d{2}$/.test(s);

function DateFilter({ state }: { state: OrderFilterState }) {
  const { values, set, range, allDates } = state;
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(range);
  const name = values.period === "CUSTOM" ? "" : PERIODS.find((p) => p.value === values.period)?.label ?? "This month";
  // choosing dates during a search means: search inside them
  const keep = values.q ? { inDates: "1" } : {};

  const setDate = (patch: Partial<typeof draft>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    // a year half typed (0202) is not a date yet
    if ([next.from, next.to].every((d) => !d || isFullDate(d)) && (next.from || next.to)) set({ period: "CUSTOM", ...next, ...keep });
  };

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setDraft(range);
      }}
    >
      <PopoverTrigger className={cn(control(!allDates), "md:min-w-52")} aria-label="Dates">
        <span className="min-w-0 truncate">
          {allDates ? (
            "All dates"
          ) : values.period === "ALL" ? (
            "All time"
          ) : (
            <>
              {name} <span className={name ? "font-normal text-gray-500" : ""}>{rangeText(range)}</span>
            </>
          )}
        </span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-gray-400" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-3">
        <div className="grid grid-cols-2 gap-1">
          {PERIODS.map((p) => (
            <button
              key={p.value}
              type="button"
              onClick={() => {
                set({ period: p.value, from: "", to: "", ...keep });
                setOpen(false);
              }}
              className={cn(
                "h-9 rounded-md px-2.5 text-left text-xs font-medium md:h-8",
                !allDates && values.period === p.value ? "bg-gray-900 text-white" : "text-gray-700 hover:bg-gray-100"
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 border-t border-gray-100 pt-3">
          {(["from", "to"] as const).map((k) => (
            <label key={k} className="text-[11px] font-medium text-gray-500">
              {k === "from" ? "From" : "To"}
              <input
                type="date"
                value={draft[k]}
                onChange={(e) => setDate({ [k]: e.target.value })}
                className="mt-1 h-9 w-full min-w-0 rounded-md border border-gray-200 bg-white px-2 text-xs text-gray-900 outline-none focus:border-gray-900"
              />
            </label>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

const SPECIAL_DISTRICTS: Record<string, string> = { OUTSIDE_DHAKA: "Outside Dhaka", NONE: "No district" };

function DistrictFilter({ state, counts }: { state: OrderFilterState; counts?: OrderListCounts }) {
  const { values, set } = state;
  const picked = values.district.split(",").filter(Boolean);
  const list = counts?.district ?? [];
  const countOf = (name: string) => list.find((d) => d.name === name)?.count ?? 0;
  const outside = list.reduce((n, d) => (d.name === "Dhaka" || d.name === "NONE" ? n : n + d.count), 0);
  const names = [...list.map((d) => d.name), ...picked].filter((n, i, all) => !SPECIAL_DISTRICTS[n] && all.indexOf(n) === i);

  // "Outside Dhaka" and "No district" stand alone; districts can be combined
  const toggle = (name: string) => {
    if (SPECIAL_DISTRICTS[name]) return set({ district: values.district === name ? "" : name });
    const plain = picked.filter((p) => !SPECIAL_DISTRICTS[p]);
    set({ district: (plain.includes(name) ? plain.filter((p) => p !== name) : [...plain, name]).join(",") });
  };
  const label = !picked.length ? "District" : picked.length === 1 ? SPECIAL_DISTRICTS[picked[0]] ?? picked[0] : `${picked.length} districts`;

  const row = (name: string, text: string, n: number) => (
    <CommandItem key={name} value={text} onSelect={() => toggle(name)} className="h-9 cursor-pointer text-xs md:h-8">
      <Check className={cn("h-3.5 w-3.5", picked.includes(name) ? "opacity-100" : "opacity-0")} />
      <span className="flex-1 truncate">{text}</span>
      <span className="tabular-nums text-gray-400">{n}</span>
    </CommandItem>
  );

  return (
    <Popover>
      <PopoverTrigger className={control(picked.length > 0)} aria-label={`District: ${picked.length ? label : "all"}`}>
        <span className="truncate">{label}</span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-gray-400" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-60 p-0">
        <Command>
          <CommandInput placeholder="Find a district" className="text-base md:text-sm" />
          <CommandList className="max-h-72">
            <CommandEmpty className="px-3 py-6 text-center text-xs text-gray-500">No orders from that district here.</CommandEmpty>
            <CommandGroup>
              {row("OUTSIDE_DHAKA", "Outside Dhaka", outside)}
              {names.map((n) => row(n, n, countOf(n)))}
              {row("NONE", "No district", countOf("NONE"))}
            </CommandGroup>
          </CommandList>
        </Command>
        {picked.length > 0 && (
          <button
            type="button"
            onClick={() => set({ district: "" })}
            className="h-9 w-full border-t border-gray-100 text-xs font-semibold text-gray-700 hover:bg-gray-50"
          >
            Show every district
          </button>
        )}
      </PopoverContent>
    </Popover>
  );
}

function ProductFilter({ state }: { state: OrderFilterState }) {
  const { values, set } = state;
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [term, setTerm] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setTerm(text.trim()), 250);
    return () => clearTimeout(t);
  }, [text]);
  const { data, isFetching } = useGetAllProductsAdminQuery({ page: 1, limit: 50, searchTerm: term }, { skip: !open });
  const pick = (id: string, name: string) => {
    set({ product: id, productName: name });
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className={cn(control(!!values.product), "md:max-w-48")} aria-label="Product">
        <span className="truncate">{values.product ? values.productName || "One product" : "Product"}</span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-gray-400" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-0">
        <Command shouldFilter={false}>
          <CommandInput placeholder="Find a product" value={text} onValueChange={setText} className="text-base md:text-sm" />
          <CommandList className="max-h-72">
            <CommandEmpty className="flex justify-center px-3 py-6 text-xs text-gray-500">
              {isFetching ? <Loader2 className="h-4 w-4 animate-spin" /> : "No product found."}
            </CommandEmpty>
            <CommandGroup>
              {(data?.data ?? []).map((p) => (
                <CommandItem key={p.id} value={p.id} onSelect={() => pick(p.id, p.name)} className="h-9 cursor-pointer text-xs md:h-8">
                  <Check className={cn("h-3.5 w-3.5", values.product === p.id ? "opacity-100" : "opacity-0")} />
                  <span className="truncate">{p.name}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
        {values.product && (
          <button
            type="button"
            onClick={() => pick("", "")}
            className="h-9 w-full border-t border-gray-100 text-xs font-semibold text-gray-700 hover:bg-gray-50"
          >
            Show every product
          </button>
        )}
      </PopoverContent>
    </Popover>
  );
}

function ChoiceFilter({
  name,
  value,
  options,
  onChange,
}: {
  name: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  const active = value !== "ALL";
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={name} className={cn(control(active), "data-[size=default]:h-10 md:data-[size=default]:h-9")}>
        <span className="truncate">{active ? options.find((o) => o.value === value)?.label ?? value : name}</span>
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value} className="text-xs">
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

const PAYMENTS = [
  { value: "ALL", label: "Paid and due" },
  { value: "PAID", label: "Paid" },
  { value: "DUE", label: "Due" },
] as const;
const PLATFORM_CHOICES = [{ value: "ALL", label: "All platforms" }, ...PLATFORMS.map((p) => ({ value: p.value, label: p.full }))];

const STATUSES = [
  { value: "PENDING", label: "Pending", dot: "bg-orange-500" },
  { value: "PROCESSING", label: "Processing", dot: "bg-amber-500" },
  { value: "SHIPPED", label: "Shipped", dot: "bg-indigo-600" },
  { value: "DELIVERED", label: "Delivered", dot: "bg-blue-600" },
  { value: "COMPLETED", label: "Completed", dot: "bg-green-600" },
  { value: "CANCELED", label: "Canceled", dot: "bg-gray-500" },
  { value: "RETURNED", label: "Returned", dot: "bg-red-600" },
] as const;

function StatusButton({ label, count, active, dot, onClick }: { label: string; count?: number; active: boolean; dot?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors md:h-8",
        active ? "bg-gray-900 text-white" : count === 0 ? "text-gray-400 hover:bg-gray-100" : "text-gray-600 hover:bg-gray-100"
      )}
    >
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full", dot)} />}
      {label}
      {count !== undefined && <span className={cn("tabular-nums", active ? "text-white/70" : "text-gray-400")}>{count}</span>}
    </button>
  );
}

/** One tap per status, each with the number of orders it would show. */
function StatusRow({ state, counts }: { state: OrderFilterState; counts?: OrderListCounts }) {
  const { values, set, kind } = state;
  const all = counts && Object.values(counts.status).reduce((a, b) => a + b, 0);
  const unpaidOnline = values.status === "PENDING" && values.payment === "DUE" && values.method === "online";
  return (
    <div
      role="group"
      aria-label="Order status"
      className="-mx-2 flex gap-0.5 overflow-x-auto px-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <StatusButton label="All" count={all} active={values.status === "ALL"} onClick={() => set({ status: "ALL" })} />
      {STATUSES.map((s) => (
        <StatusButton
          key={s.value}
          label={s.label}
          dot={s.dot}
          count={counts && (counts.status[s.value] ?? 0)}
          active={values.status === s.value}
          onClick={() => set({ status: values.status === s.value ? "ALL" : s.value })}
        />
      ))}
      {kind !== "MANUAL" && (
        <>
          <span className="mx-1 my-2 w-px shrink-0 bg-gray-200" />
          <StatusButton
            label="Unpaid online"
            active={unpaidOnline}
            onClick={() =>
              set(unpaidOnline ? { status: "ALL", payment: "ALL", method: "ALL" } : { status: "PENDING", payment: "DUE", method: "online" })
            }
          />
        </>
      )}
    </div>
  );
}

export default function OrderFilterBar({ state, counts }: { state: OrderFilterState; counts?: OrderListCounts }) {
  const { values, set, kind, extraCount, anyFilter, clearFilters } = state;
  const [more, setMore] = useState(false);

  return (
    <div className="space-y-2 rounded-xl border border-gray-200 bg-white p-2 print:hidden">
      <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center">
        <SearchBox
          value={values.q}
          onSearch={(q) => {
            if (q !== values.q) set(q ? { q } : { q, inDates: "" });
          }}
        />
        <div className="flex gap-2">
          <div className="min-w-0 flex-1 md:flex-none">
            <DateFilter state={state} />
          </div>
          <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className={cn(control(extraCount > 0), "w-auto shrink-0 md:hidden")}>
            <SlidersHorizontal className="h-3.5 w-3.5" /> Filters{extraCount > 0 && ` (${extraCount})`}
          </button>
        </div>
        <div className={cn("grid-cols-2 gap-2 md:flex md:flex-wrap md:items-center", more ? "grid" : "hidden")}>
          <DistrictFilter state={state} counts={counts} />
          <ChoiceFilter name="Payment" value={values.payment} options={PAYMENTS} onChange={(payment) => set({ payment })} />
          <ChoiceFilter name="Method" value={values.method} options={PAYMENT_METHOD_FILTERS} onChange={(method) => set({ method })} />
          {kind === "MANUAL" && (
            <ChoiceFilter name="Platform" value={values.platform} options={PLATFORM_CHOICES} onChange={(platform) => set({ platform })} />
          )}
          <ProductFilter state={state} />
          {anyFilter && (
            <button
              type="button"
              onClick={clearFilters}
              className="h-10 px-2 text-xs font-semibold text-gray-600 underline underline-offset-2 hover:text-gray-900 md:h-9"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>
      <StatusRow state={state} counts={counts} />
    </div>
  );
}
