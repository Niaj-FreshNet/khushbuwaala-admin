"use client";

// Add Sales: one page for every sale the team enters, with two tabs.
//   Retail    – a normal sale (showroom, Facebook, WhatsApp…), opens first
//   Wholesale – many lines at a time with a wholesale discount (was "Bulk Sales")
// The tab is kept in the address (?tab=wholesale), so a link or a refresh opens the same form.
import { ShoppingBag, Boxes } from "lucide-react";
import { cn } from "@/lib/utils";
import { useUrlParam } from "@/lib/useUrlParam";
import RetailSaleForm from "../_components/RetailSaleForm";
import WholesaleSaleForm from "../_components/WholesaleSaleForm";

const TABS = [
  { key: "retail", label: "Retail", Icon: ShoppingBag },
  { key: "wholesale", label: "Wholesale", Icon: Boxes },
] as const;
type Tab = (typeof TABS)[number]["key"];

export default function AddSalesPage() {
  const [raw, setTab] = useUrlParam<string>("tab", "retail");
  const tab: Tab = raw === "wholesale" ? "wholesale" : "retail";

  return (
    <div className="w-full">
      <div className="z-20 md:sticky md:top-0 bg-gray-50/95 px-2 pt-2 pb-1.5 backdrop-blur sm:px-3">
        <div
          role="tablist"
          aria-label="Kind of sale"
          className="grid w-full grid-cols-2 gap-1 rounded-xl border border-gray-200 bg-white p-1 shadow-2xs sm:inline-grid sm:w-auto sm:min-w-[320px]"
        >
          {TABS.map(({ key, label, Icon }) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(key)}
                className={cn(
                  "inline-flex h-10 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition",
                  active ? "bg-gray-900 text-white shadow-sm" : "text-gray-600 hover:bg-gray-50"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* each form keeps its own state; switching tabs starts the other form fresh */}
      {tab === "retail" ? <RetailSaleForm key="retail" /> : <WholesaleSaleForm key="wholesale" />}
    </div>
  );
}
