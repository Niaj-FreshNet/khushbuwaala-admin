// Small mark on order and sale lists: "Exchange −৳990" on a sale that took items back,
// "Exchanged" on an earlier order whose item came back. Title shows the details on hover.
import { exchangeCreditOf, exchangeItemLabel, exchangeItemsOf, type ExchangeItem, type ExchangedOut } from "@/lib/exchange";

type Props = {
    order: { exchange?: { items?: ExchangeItem[] } | null; exchangeCredit?: number | null; exchangedOut?: ExchangedOut[] | null };
};

export default function ExchangeBadge({ order }: Props) {
    const items = exchangeItemsOf(order);
    const out = Array.isArray(order.exchangedOut) ? order.exchangedOut : [];
    const badge = "ml-1 inline-block rounded bg-teal-100 px-1 py-0.5 align-middle text-[10px] font-bold uppercase text-teal-800";
    if (items.length) {
        return (
            <span className={badge} title={`Items brought back: ${items.map(exchangeItemLabel).join(", ")}`}>
                Exchange −৳{Math.round(exchangeCreditOf(order)).toLocaleString("en-US")}
            </span>
        );
    }
    if (out.length) {
        return (
            <span className={badge} title={`Item brought back in sale ${[...new Set(out.map((o) => `#${o.toInvoice}`))].join(", ")}`}>
                Exchanged
            </span>
        );
    }
    return null;
}
