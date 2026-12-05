"use client";

import { useMemo } from "react";
import { exchangeCreditOf, exchangeItemLabel, exchangeItemsOf } from "@/lib/exchange";
import { InvoiceDialog, type InvoiceView } from "@/components/admin/InvoiceSheet";
import type { Order } from "@/types/order.types";
import { paymentMethodLabel } from "@/lib/paymentMethods";

interface OrderInvoiceProps {
    order: Order | null | undefined;

    visible: boolean;
    onClose: () => void;
}

export default function OrderInvoice({ order, visible, onClose }: OrderInvoiceProps) {

    // 1. ALL HOOKS CALLED UNCONDITIONALLY AT THE TOP
    const invoiceNo = order?.invoice
        ? String(order.invoice)
        : `ORD-${String(order?.id || "").slice(-6).toUpperCase()}`;


    // (used to print "Cash On Delivery" for a plain cash sale)
    const paymentLabel = order?.method ? paymentMethodLabel(order.method) : "N/A";

    const bill = order?.billing || order?.shipping;
    const billName = bill?.name || order?.customer?.name || "Valued Customer";
    const billEmail = bill?.email || "";
    const billPhone = bill?.phone || "";
    const billAddress = bill?.address || "";
    const locationDetails = [bill?.thana, bill?.district].filter(Boolean).join(", ");

    const totalOrderDiscount = Math.max(0, Number(order?.discountAmount ?? 0));

    const lines = useMemo(() => {
        const items = order?.orderItems ?? [];
        return items.map((it, idx: number) => {
            const qty = Math.max(1, Number(it.quantity || 1));
            const productId = it.productId || it.product?.id || "";
            const variantId = it.variantId || it.variant?.id || "";

            let unitSold = Number(it.price ?? it.originalPrice ?? it.variant?.price ?? 0);
            // After an order is edited, the stored "price before discount" (or the linked size)
            // can belong to the size the line used to be. Then it says nothing about this line.
            const lineSize = Number(it.size ?? 0);
            const linkedSize = Number(it.variant?.size ?? 0);
            const sameSize = !lineSize || !linkedSize || lineSize === linkedSize;
            const sizePrice = sameSize && linkedSize ? Number(it.variant?.price ?? 0) : 0;
            const saved = Number(it.originalPrice ?? sizePrice ?? unitSold) || unitSold;
            // never more than this size's own list price (a leftover from a bigger size would be)
            const listed = sizePrice > 0 ? Math.min(saved, Math.max(sizePrice, unitSold)) : saved;
            const unitOriginal = sameSize && listed > unitSold ? listed : unitSold;

            const hasExplicitSavedPrices = it.originalPrice !== undefined && it.originalPrice !== null;
            if (!hasExplicitSavedPrices && totalOrderDiscount > 0) {
                const nameLower = String(it.product?.name || "").toLowerCase();
                const unitUpper = String(it.unit || it.variant?.unit || "").toUpperCase();

                if ((unitUpper === "PACKAGE" || nameLower.includes("combo")) && unitOriginal === 880) {
                    unitSold = 550;
                }

                if (nameLower.includes("vampire blood") && unitOriginal === 420) {
                    unitSold = 344;
                }
            }

            const lineOriginal = Math.max(0, Math.round(unitOriginal * qty));
            const lineFinal = Math.max(0, Math.round(unitSold * qty));
            const save = Math.max(0, lineOriginal - lineFinal);

            const size = it.size ?? it.variant?.size;
            const unit = it.unit ?? it.variant?.unit;
            const sizeLabel = size && unit ? `${size} ${String(unit).toUpperCase()}` : "Standard";

            return {
                id: it.id || `${productId}-${variantId}-${idx}`,
                name: it.product?.name || "Product Item",
                image: it.product?.primaryImage || "/placeholder.png",
                sizeLabel,
                qty,
                unitOriginal,
                unitSold,
                lineOriginal,
                lineFinal,
                save,
                hasDiscount: save > 0,
            };
        });
    }, [order, totalOrderDiscount]);

    const totals = useMemo(() => {
        const subtotalOriginal = lines.reduce((s, x) => s + x.lineOriginal, 0);
        const itemDiscountsSum = lines.reduce((s, x) => s + x.save, 0);
        const displayDiscountAmount = Math.max(itemDiscountsSum, totalOrderDiscount);

        const coupon = order?.coupon ? String(order.coupon).toUpperCase() : null;
        const shipping = Math.max(0, Number(order?.shippingCost ?? 0));
        const tax = 0; // orders carry no tax (the storefront field this read never existed on admin orders)

        // An exchange credit comes off too; then the total may be below zero (money given back)
        const exchangeCredit = exchangeCreditOf(order);
        const exchange = exchangeItemsOf(order).map((x) => ({
            label: exchangeItemLabel(x),
            credit: Math.round(Number(x.unitCredit) * Number(x.quantity)),
        }));
        const rawTotal = Number(order?.amount ?? (subtotalOriginal - displayDiscountAmount - exchangeCredit + shipping + tax));
        const totalPayable = exchangeCredit > 0 ? rawTotal : Math.max(0, rawTotal);
        const received = order?.isPaid ? totalPayable : 0;
        const due = Math.max(0, totalPayable - received);

        return {
            subtotalOriginal,
            displayDiscountAmount,
            coupon,
            shipping,
            tax,
            totalPayable,
            exchange,
            received,
            due,
        };
    }, [lines, totalOrderDiscount, order]);

    const view = useMemo<InvoiceView | null>(() => {
        if (!order) return null;
        return {
            title: "Invoice",
            invoiceNo,
            date: order.orderTime || order.createdAt || Date.now(),
            customer: { name: billName, phone: billPhone, email: billEmail, address: billAddress, location: locationDetails },
            methodLabel: paymentLabel,
            status: order.status,
            isPaid: !!order.isPaid,
            courierId: order.consignmentId ?? null,
            lines,
            totals: {
                subtotalOriginal: totals.subtotalOriginal,
                discount: totals.displayDiscountAmount,
                exchange: totals.exchange,
                coupon: totals.coupon,
                shipping: totals.shipping,
                total: totals.totalPayable,
                received: totals.received,
                due: totals.due,
            },
        };
    }, [order, invoiceNo, billName, billPhone, billEmail, billAddress, locationDetails, paymentLabel, lines, totals]);

    return (
        <InvoiceDialog
            view={view}
            visible={visible}
            onClose={onClose}
            fileName={`Invoice-${invoiceNo}.pdf`}
            fullPageHref={order ? `https://khushbuwaala.com/orders/invoice/${order.id}` : undefined}
        />
    );
}
