// Exchange rows for an order's money box (order and sale details).
// New sale: each item the customer brought back, its credit and any policy note.
// Earlier order: which of its items came back, and in which sale (its own money is unchanged).
import { AlertTriangle, ArrowLeftRight } from "lucide-react";
import { exchangeItemLabel, exchangeItemsOf, type ExchangeItem, type ExchangedOut } from "@/lib/exchange";

type Props = {
    order: {
        exchange?: { items?: ExchangeItem[] } | null;
        exchangedOut?: ExchangedOut[] | null;
        orderItems?: { id?: string; product?: { name?: string | null } | null; size?: number | null; unit?: string | null }[];
    };
};

const tk = (n: number) => `৳${Math.round(n).toLocaleString("en-US")}`;

export default function ExchangeSummary({ order }: Props) {
    const items = exchangeItemsOf(order);
    const out = Array.isArray(order.exchangedOut) ? order.exchangedOut : [];
    if (!items.length && !out.length) return null;
    return (
        <div className="space-y-1.5">
            {items.map((x, i) => (
                <div key={i} className="text-xs">
                    <div className="flex items-start justify-between gap-2">
                        <span className="flex items-start gap-1.5 font-medium text-teal-700">
                            <ArrowLeftRight className="mt-px h-3.5 w-3.5 shrink-0" />
                            Exchange: {exchangeItemLabel(x)}
                        </span>
                        <span className="shrink-0 font-bold text-teal-700">-{tk(Number(x.unitCredit) * Number(x.quantity))}</span>
                    </div>
                    {x.outsidePolicy?.length ? (
                        <p className="ml-5 mt-0.5 flex gap-1 text-[11px] text-amber-700">
                            <AlertTriangle className="mt-px h-3 w-3 shrink-0" />
                            Outside policy, exchanged anyway: {x.outsidePolicy.join("; ")}
                        </p>
                    ) : null}
                </div>
            ))}
            {out.map((o, i) => {
                const line = order.orderItems?.find((l) => l.id === o.lineId);
                const name = line?.product?.name || "An item";
                return (
                    <p key={`o${i}`} className="flex items-start gap-1.5 text-xs text-teal-700">
                        <ArrowLeftRight className="mt-px h-3.5 w-3.5 shrink-0" />
                        <span>
                            {name}
                            {o.quantity > 1 ? ` × ${o.quantity}` : ""} came back in exchange, sale #{o.toInvoice} (
                            {new Date(o.at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}). This order&apos;s figures stay as they were.
                        </span>
                    </p>
                );
            })}
        </div>
    );
}
