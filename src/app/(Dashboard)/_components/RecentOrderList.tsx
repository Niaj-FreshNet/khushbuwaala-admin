"use client";

// The newest orders on the Overview, for the tab chosen above it (All, Website, Manual).
//
// Before 2026-12-03 "All" fetched a page of website orders and a page of manual sales and mixed
// them in the browser, so the order and the page count were wrong, the list could look stale,
// and phones got a wide table. Now one list comes from the server already sorted by order time
// (newest first), phones get cards, and the list refreshes by itself every minute.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, FileText, Loader2, Phone, RefreshCw, Search, StickyNote, Truck } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useGetAllOrdersQuery, useGetOrderByIdQuery } from "@/redux/store/api/order/ordersApi";
import { useGetAllSalesQuery } from "@/redux/store/api/sales/salesApi";
import OrderInvoice from "../orders/_components/OrderInvoice";
import OrderDetailsModal from "../orders/_components/OrderDetailsModal";
import SaleDetailsModal from "../sales/_components/SaleDetailsModal";
import { paymentMethodLabel } from "@/lib/paymentMethods";
import { formatTaka } from "@/lib/money";
import type { Order, OrderListQuery } from "@/types/order.types";
import { OrderMessageButton } from "@/components/admin/OrderMessage";

type Scope = "all" | "website" | "manual";
const PAGE = 10;

const SOURCE: Record<string, { label: string; cls: string }> = {
  WEBSITE: { label: "Website", cls: "bg-sky-50 text-sky-800 border-sky-200" },
  SHOWROOM: { label: "Showroom", cls: "bg-violet-50 text-violet-800 border-violet-200" },
  MANUAL: { label: "Manual", cls: "bg-violet-50 text-violet-800 border-violet-200" },
  WHOLESALE: { label: "Wholesale", cls: "bg-violet-50 text-violet-800 border-violet-200" },
};

const STATUS: Record<string, string> = {
  PENDING: "bg-orange-100 text-orange-800",
  PROCESSING: "bg-amber-100 text-amber-800",
  SHIPPED: "bg-indigo-100 text-indigo-800",
  DELIVERED: "bg-blue-100 text-blue-800",
  COMPLETED: "bg-emerald-100 text-emerald-800",
  CANCELED: "bg-gray-900 text-white",
  RETURNED: "bg-rose-100 text-rose-800",
};

function useDebounced<T>(value: T, delay = 350) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}

const when = (o: Order) => {
  const d = new Date(o.orderTime || o.createdAt);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Dhaka" });
};
const customerName = (o: Order) => o.shipping?.name || o.customer?.name || o.name || "Walk-in customer";
const customerPhone = (o: Order) => o.shipping?.phone || o.phone || o.customer?.phone || "";
const itemsText = (o: Order) =>
  (o.orderItems ?? [])
    .map((it) => `${it.product?.name ?? "Item"}${it.variant?.size ? ` ${it.variant.size}${String(it.variant.unit || "").toLowerCase()}` : ""} ×${it.quantity}`)
    .join(", ");
const isManual = (o: Order) => String(o.orderSource || "WEBSITE") !== "WEBSITE";

export default function RecentOrderList({ type = "all" }: { type?: Scope }) {
  const [search, setSearch] = useState("");
  const q = useDebounced(search.trim());
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [type, q]);

  const args = useMemo<OrderListQuery>(
    () => ({ page, limit: PAGE, sort: "-orderTime", searchTerm: q || undefined, ...(type === "website" ? { orderSource: "WEBSITE" } : {}) }),
    [page, q, type]
  );
  const ordersQ = useGetAllOrdersQuery(args, { skip: type === "manual", pollingInterval: 60_000, refetchOnFocus: true });
  const salesQ = useGetAllSalesQuery(args, { skip: type !== "manual", pollingInterval: 60_000, refetchOnFocus: true });
  const q2 = type === "manual" ? salesQ : ordersQ;
  const rows: Order[] = q2.data?.data ?? [];
  const totalPages = q2.data?.meta?.totalPage ?? 1;

  const [detailsOrder, setDetailsOrder] = useState<Order | null>(null);
  const [invoiceId, setInvoiceId] = useState<string | null>(null);
  const { data: invoiceData, isFetching: loadingInvoice } = useGetOrderByIdQuery(invoiceId || "", { skip: !invoiceId });

  const listHref = `/orders?tab=${type}`;

  return (
    <div className="w-full space-y-3 p-3 sm:p-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold leading-tight text-gray-900">
            {type === "website" ? "Latest website orders" : type === "manual" ? "Latest manual sales" : "Latest orders and sales"}
          </h2>
          <p className="text-xs text-gray-500">Newest first · updates every minute</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64 sm:flex-none">
            <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Invoice, name or phone"
              className="h-10 bg-white pl-8 text-sm"
            />
          </div>
          <Button
            variant="outline"
            size="icon"
            onClick={() => q2.refetch()}
            disabled={q2.isFetching}
            aria-label="Refresh"
            className="h-10 w-10 shrink-0"
          >
            <RefreshCw className={cn("h-4 w-4", q2.isFetching && "animate-spin")} />
          </Button>
        </div>
      </div>

      {q2.isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-xl border border-gray-100 bg-gray-50" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 py-10 text-center text-sm text-gray-500">
          {q ? "Nothing matches this search." : "No orders yet."}
        </div>
      ) : (
        <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200">
          {rows.map((o) => {
            const src = SOURCE[String(o.orderSource || "WEBSITE")] ?? SOURCE.MANUAL;
            const phone = customerPhone(o);
            const off = ["CANCELED", "RETURNED"].includes(String(o.status));
            return (
              <li key={o.id} className="grid grid-cols-1 gap-2 p-3 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1.6fr)_auto_auto] md:items-center md:gap-4">
                {/* who and when */}
                <button type="button" onClick={() => setDetailsOrder(o)} className="min-w-0 text-left">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-bold text-blue-700">#{o.invoice}</span>
                    <span className={cn("rounded border px-1.5 py-px text-[10px] font-bold uppercase", src.cls)}>{src.label}</span>
                    <span className={cn("rounded px-1.5 py-px text-[10px] font-bold", STATUS[String(o.status)] ?? "bg-gray-100 text-gray-700")}>{o.status}</span>
                  </div>
                  <p className="mt-0.5 truncate text-sm font-semibold text-gray-900">{customerName(o)}</p>
                  <p className="text-xs text-gray-500">{when(o)}</p>
                </button>

                {/* what */}
                <div className="min-w-0 text-xs text-gray-700">
                  <p className={cn("line-clamp-2", off && "text-gray-400 line-through")}>{itemsText(o) || "—"}</p>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-gray-500">
                    {phone ? (
                      <a href={`tel:${phone}`} className="inline-flex items-center gap-1 hover:text-emerald-700">
                        <Phone className="h-3 w-3" /> {phone}
                      </a>
                    ) : null}
                    {o.consignmentId ? (
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Truck className="h-3 w-3" /> {o.consignmentId}
                      </span>
                    ) : null}
                  </div>
                  {o.additionalNotes ? (
                    <p className="mt-1 flex items-start gap-1 rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[11px] text-amber-900">
                      <StickyNote className="mt-px h-3 w-3 shrink-0" /> <span className="line-clamp-2">{o.additionalNotes}</span>
                    </p>
                  ) : null}
                </div>

                {/* money and actions: one row on phones; separate grid cells from md */}
                <div className="flex items-center justify-between gap-2 md:contents">
                <div className="min-w-0 md:block md:text-right">
                  <p className={cn("text-sm font-bold text-gray-900", off && "text-gray-400 line-through")}>{formatTaka(Number(o.amount || 0))}</p>
                  <p className="text-[11px] text-gray-500">
                    <span className={cn("font-bold", o.isPaid ? "text-emerald-700" : "text-rose-600")}>{o.isPaid ? "Paid" : "Due"}</span>
                    {" · "}
                    {paymentMethodLabel(o.method)}
                  </p>
                </div>

                {/* actions */}
                <div className="flex shrink-0 items-center gap-1.5 md:justify-end">
                  <OrderMessageButton order={o} />
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 gap-1.5 px-2.5 text-xs"
                    onClick={() => setInvoiceId(o.id)}
                    disabled={loadingInvoice && invoiceId === o.id}
                  >
                    {loadingInvoice && invoiceId === o.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5" />}
                    Invoice
                  </Button>
                </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex items-center justify-between gap-2">
        <Link href={listHref} className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 hover:underline">
          Open all in Orders <ArrowRight className="h-4 w-4" />
        </Link>
        {totalPages > 1 ? (
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="sm" className="h-9" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Newer
            </Button>
            <span className="text-xs text-gray-500 tabular-nums">
              {page} / {totalPages}
            </span>
            <Button variant="outline" size="sm" className="h-9" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
              Older
            </Button>
          </div>
        ) : null}
      </div>

      {detailsOrder && !isManual(detailsOrder) ? (
        <OrderDetailsModal orderId={detailsOrder.id} visible onClose={() => setDetailsOrder(null)} />
      ) : null}
      {detailsOrder && isManual(detailsOrder) ? (
        <SaleDetailsModal saleId={detailsOrder.id} visible onClose={() => setDetailsOrder(null)} />
      ) : null}

      <OrderInvoice order={invoiceData?.data ?? undefined} visible={!!invoiceId && !!invoiceData?.data} onClose={() => setInvoiceId(null)} />
    </div>
  );
}
