"use client";

import { Suspense } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Globe, Layers, Store } from "lucide-react";
import { cn } from "@/lib/utils";
import { useGetDashboardMetricsQuery } from "@/redux/store/api/order/ordersApi";
import { OrderList } from "./_components/OrderList";
import SaleListClient from "../sales/_components/SelectListClient";

// One page for every order: website orders and manual sales (showroom, social, wholesale).
//   Website – orders placed on the website (opens first)
//   All     – both together, with one set of totals
//   Manual  – sales entered by the team
// Each tab shows how many came in today (Dhaka day). The tab is kept in the address
// (?tab=all, ?tab=manual), so a link or a refresh opens the same view.
const TABS = [
  { key: "all", label: "All", type: "all", Icon: Layers },
  { key: "website", label: "Website", type: "website", Icon: Globe },
  { key: "manual", label: "Manual", type: "manual", Icon: Store },
] as const;
type TabKey = (typeof TABS)[number]["key"];

function TodayCount({ type }: { type: "all" | "website" | "manual" }) {
  const { data, isLoading } = useGetDashboardMetricsQuery({ type }, { pollingInterval: 120_000 });
  const n = data?.data?.today?.orders;
  return (
    <span
      className="ml-1 inline-flex min-w-6 items-center justify-center rounded-full bg-black/10 px-1.5 text-[11px] font-bold tabular-nums"
      title="Today"
      aria-label={isLoading ? "loading today's count" : `${n ?? 0} today`}
    >
      {isLoading ? "·" : n ?? 0}
    </span>
  );
}

function OrdersHub() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const raw = params.get("tab");
  const tab: TabKey = raw === "all" || raw === "manual" ? raw : "website";

  const choose = (key: TabKey) => {
    const next = new URLSearchParams(params.toString());
    if (key === "website") next.delete("tab");
    else next.set("tab", key);
    // the filters stay when the tab changes; the page number and the manual-only filter do not
    next.delete("page");
    next.delete("platform");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  return (
    <div className="w-full">
      <div className="z-20 md:sticky md:top-0 -mx-0 bg-gray-50/95 px-2 pt-2 pb-1.5 backdrop-blur sm:px-3">
        <div role="tablist" aria-label="Which orders" className="grid w-full grid-cols-3 gap-1 rounded-xl border border-gray-200 bg-white p-1 shadow-2xs sm:inline-grid sm:w-auto sm:min-w-[420px]">
          {TABS.map(({ key, label, type, Icon }) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => choose(key)}
                className={cn(
                  "inline-flex h-10 min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-semibold transition",
                  active ? "bg-gray-900 text-white shadow-sm" : "text-gray-600 hover:bg-gray-50"
                )}
              >
                <Icon className="hidden h-4 w-4 shrink-0 sm:block" />
                <span className="truncate">{label}</span>
                <TodayCount type={type} />
              </button>
            );
          })}
        </div>
      </div>

      {tab === "all" && <OrderList key="all" scope="ALL" />}
      {tab === "website" && <OrderList key="website" scope="WEBSITE" />}
      {tab === "manual" && <SaleListClient />}
    </div>
  );
}

export default function OrdersPage() {
  return (
    <Suspense fallback={<div className="p-4 text-sm text-gray-500">Loading orders…</div>}>
      <OrdersHub />
    </Suspense>
  );
}
