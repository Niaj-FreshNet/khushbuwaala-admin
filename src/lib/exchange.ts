// Exchange: a customer brings back an item from an earlier order and it counts toward a new sale.
// The backend decides everything (khushbuwaala-backend src/modules/Sales/exchange.pure.ts): the credit is
// what the customer paid for the item (never delivery), it comes off the new sale's total, and the
// total can go below zero (the shop gives that back). Outside the 7-day policy is a warning only.

/** One returned item, as stored on the new sale. */
export type ExchangeItem = {
    fromOrderId: string;
    fromInvoice: string;
    fromLineId: string;
    productId: string;
    variantId: string | null;
    name: string;
    size: number | null;
    unit: string | null;
    quantity: number;
    unitCredit: number;
    unitCost?: number; // the backend sends it; never shown here
    costMissing?: boolean;
    days: number | null;
    daysFrom: 'delivered' | 'ordered';
    outsidePolicy: string[];
};

/** One exchange recorded on the old order. */
export type ExchangedOut = { lineId: string; quantity: number; toOrderId: string; toInvoice: string; at: string };

/** An earlier order the customer can bring items back from (GET /sales/exchangeable/:phone). */
export type ExchangeableOrder = {
    orderId: string;
    invoice: string;
    orderTime: string;
    deliveredAt: string | null;
    status: string;
    orderSource: string;
    lines: {
        lineId: string;
        productId: string;
        variantId: string | null;
        name: string;
        size: number | null;
        unit: string | null;
        quantity: number;
        exchanged: number;
        returnable: number;
        unitCredit: number;
        days: number | null;
        daysFrom: 'delivered' | 'ordered';
        outsidePolicy: string[];
    }[];
};

type WithExchange = { exchange?: { items?: ExchangeItem[] } | null; exchangeCredit?: number | null } | null | undefined;

export const exchangeItemsOf = (order: WithExchange): ExchangeItem[] =>
    Array.isArray(order?.exchange?.items) ? order!.exchange!.items! : [];

/** A new sale that took items back, or an earlier order whose item came back. */
export const hasExchange = (order: WithExchange & { exchangedOut?: ExchangedOut[] | null }) =>
    exchangeItemsOf(order).length > 0 || (Array.isArray(order?.exchangedOut) && order!.exchangedOut!.length > 0);

export const exchangeCreditOf = (order: WithExchange) => Number(order?.exchangeCredit) || 0;

export const sizeLabel = (size: number | null | undefined, unit: string | null | undefined) =>
    size ? `${size} ${String(unit || '').toLowerCase()}`.trim() : '';

/** "Kathgolap 12 ml × 1 (from #155123)" */
export const exchangeItemLabel = (i: Pick<ExchangeItem, 'name' | 'size' | 'unit' | 'quantity' | 'fromInvoice'>) => {
    const size = sizeLabel(i.size, i.unit);
    return `${i.name}${size ? ` ${size}` : ''}${i.quantity > 1 ? ` × ${i.quantity}` : ''} (from #${i.fromInvoice})`;
};
