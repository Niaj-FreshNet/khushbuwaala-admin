// The summary cards for the rows a person ticked: the backend sends each row's part
// (`summaryShare`, same rule as the whole-list summary); this adds the ticked ones up.
import type { Order, OrderListSummary } from "@/types/order.types";

export const EMPTY_SUMMARY: OrderListSummary = { totalCount: 0, totalValidCount: 0, totalCodAmount: 0, totalBillAmount: 0, totalRcvAmount: 0, paidCount: 0, dueCount: 0 };

export const summaryOfRows = (rows: Order[]): OrderListSummary => {
  const s: OrderListSummary = { totalCount: rows.length, totalValidCount: 0, totalCodAmount: 0, totalBillAmount: 0, totalRcvAmount: 0, paidCount: 0, dueCount: 0 };
  for (const r of rows) {
    const p = r.summaryShare;
    if (!p) continue;
    s.totalValidCount += p.valid;
    s.totalCodAmount += p.cod;
    s.totalBillAmount += p.bill;
    s.totalRcvAmount += p.rcv;
    if (p.counted) {
      if (p.paid) s.paidCount += 1;
      else s.dueCount += 1;
    }
  }
  return s;
};

/** Net profit of one order (Super Admin): the backend's figure, a whole-order coupon already taken off. */
export const profitOfOrder = (o: Order): number =>
  o.summaryShare?.profit ?? (o.orderItemCosts ?? []).reduce((sum, ic) => sum + Number(ic.profit || 0), 0);

export const profitOfRows = (rows: Order[]): number => rows.reduce((sum, r) => sum + profitOfOrder(r), 0);
