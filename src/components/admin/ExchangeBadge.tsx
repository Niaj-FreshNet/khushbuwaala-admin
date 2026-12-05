// Small mark on order and sale lists: "Exchange −৳990" on a sale that took items back,
// "Exchanged" on an earlier order whose item came back. Title shows the details on hover.
import { exchangeCreditOf, exchangeItemLabel, exchangeItemsOf, type ExchangeItem, type ExchangedOut } from "@/lib/exchange";

type Props = {
    order: { exchange?: { items?: ExchangeItem[] } | null; exchangeCredit?: number | null; exchangedOut?: ExchangedOut[] | null };
    /** Phone cards: the mark plus a short line saying what came back (wraps instead of hiding) */
    detail?: boolean;
};

export default function ExchangeBadge({ order, detail }: Props) {
    const items = exchangeItemsOf(order);
    const out = Array.isArray(order.exchangedOut) ? order.exchangedOut : [];
    const badge = (detail ? "mr-1" : "ml-1") + " inline-block rounded bg-teal-100 px-1 py-0.5 align-middle text-[10px] font-bold uppercase text-teal-800";
    if (items.length) {
        const what = items.map(exchangeItemLabel).join(", ");
        return (
            <>
                <span className={badge} title={`Items brought back: ${what}`}>
                    Exchange −৳{Math.round(exchangeCreditOf(order)).toLocaleString("en-US")}
                </span>
                {detail ? <span className="whitespace-normal text-xs text-gray-600">{what}</span> : null}
            </>
        );
    }
    if (out.length) {
        const where = `Item brought back in sale ${[...new Set(out.map((o) => `#${o.toInvoice}`))].join(", ")}`;
        return (
            <>
                <span className={badge} title={where}>
                    Exchanged
                </span>
                {detail ? <span className="whitespace-normal text-xs text-gray-600">{where}</span> : null}
            </>
        );
    }
    return null;
}
