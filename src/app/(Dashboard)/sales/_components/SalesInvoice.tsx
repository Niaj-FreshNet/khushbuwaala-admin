'use client';

import { useMemo } from "react";
import { exchangeCreditOf, exchangeItemLabel, exchangeItemsOf } from "@/lib/exchange";
import { InvoiceDialog, type InvoiceView } from "@/components/admin/InvoiceSheet";
import type { Order } from "@/types/order.types";
import { paymentMethodLabel } from "@/lib/paymentMethods";

/** A line from orderItems or from the JSON copy (cartItems) older sales kept */
type InvoiceLine = {
    id?: string;
    productId?: string;
    variantId?: string | null;
    name?: string;
    primaryImage?: string;
    quantity?: number;
    price?: number;
    originalPrice?: number | null;
    size?: number | string | null;
    unit?: string | null;
    product?: { id?: string; name?: string; primaryImage?: string } | null;
    variant?: { id?: string; price?: number; size?: number; unit?: string } | null;
};
export type InvoiceSale = Omit<Order, "orderItems" | "cartItems"> & { orderItems?: InvoiceLine[]; cartItems?: InvoiceLine[] | null };

interface SalesInvoiceProps {
    sale: InvoiceSale | null | undefined;
    visible: boolean;
    onClose: () => void;
}

export default function SalesInvoice({ sale, visible, onClose }: SalesInvoiceProps) {

    // 1. ALL HOOKS CALLED UNCONDITIONALLY AT THE TOP
    const invoiceNo = sale?.invoice
        ? String(sale.invoice)
        : `SAL-${String(sale?.id || "").slice(-6).toUpperCase()}`;


    // (used to print "Cash On Delivery" for every plain cash showroom sale)
    const paymentLabel = sale?.method ? paymentMethodLabel(sale.method) : "N/A";

    const bill = sale?.billing || sale?.shipping;
    const billName = bill?.name || sale?.name || sale?.customer?.name || "Walk-in Customer";
    const billEmail = bill?.email || sale?.customer?.email || "";
    const billPhone = bill?.phone || sale?.customer?.phone || "";
    const billAddress = bill?.address || sale?.customer?.address || "";
    const locationDetails = [bill?.thana, bill?.district].filter(Boolean).join(", ");

    const totalSaleDiscount = Math.max(0, Number(sale?.discountAmount ?? 0));

    const lines = useMemo(() => {
        const rawItems: InvoiceLine[] = sale?.orderItems ?? (Array.isArray(sale?.cartItems) ? sale.cartItems : []);

        return rawItems.map((it, idx: number) => {
            const qty = Math.max(1, Number(it.quantity || 1));
            const productId = it.productId || it.product?.id || "";
            const variantId = it.variantId || it.variant?.id || "";

            const unitOriginal = Number(it.originalPrice ?? it.variant?.price ?? it.price ?? 0);
            const unitSold = Number(it.price ?? unitOriginal);

            const lineOriginal = Math.max(0, Math.round(unitOriginal * qty));
            const lineFinal = Math.max(0, Math.round(unitSold * qty));
            const save = Math.max(0, lineOriginal - lineFinal);

            const size = it.size ?? it.variant?.size;
            const unit = it.unit ?? it.variant?.unit;
            const sizeLabel = size && unit ? `${size} ${String(unit).toUpperCase()}` : "Standard";

            return {
                id: it.id || `${productId}-${variantId}-${idx}`,
                name: it.product?.name || it.name || "Product Item",
                image: it.product?.primaryImage || it.primaryImage || "/placeholder.png",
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
    }, [sale]);

    const totals = useMemo(() => {
        const subtotalOriginal = lines.reduce((s, x) => s + x.lineOriginal, 0);
        const itemDiscountsSum = lines.reduce((s, x) => s + x.save, 0);
        const displayDiscountAmount = Math.max(itemDiscountsSum, totalSaleDiscount);

        const shipping = Math.max(0, Number(sale?.shippingCost ?? 0));
        const tax = 0; // sales carry no tax (this read a storefront field that sales never had)

        // An exchange credit comes off too; then the total may be below zero (money given back)
        const exchangeCredit = exchangeCreditOf(sale);
        const exchange = exchangeItemsOf(sale).map((x) => ({
            label: exchangeItemLabel(x),
            credit: Math.round(Number(x.unitCredit) * Number(x.quantity)),
        }));
        const rawTotal = Number(sale?.amount ?? (subtotalOriginal - displayDiscountAmount - exchangeCredit + shipping + tax));
        const totalPayable = exchangeCredit > 0 ? rawTotal : Math.max(0, rawTotal);
        const received = sale?.isPaid ? totalPayable : 0;
        const due = Math.max(0, totalPayable - received);

        return {
            subtotalOriginal,
            displayDiscountAmount,
            shipping,
            tax,
            totalPayable,
            exchange,
            received,
            due,
        };
    }, [lines, totalSaleDiscount, sale]);

    const view = useMemo<InvoiceView | null>(() => {
        if (!sale) return null;
        return {
            title: "Invoice",
            invoiceNo,
            date: sale.orderTime || sale.createdAt || Date.now(),
            customer: { name: billName, phone: billPhone, email: billEmail, address: billAddress, location: locationDetails },
            methodLabel: paymentLabel,
            status: sale.status,
            isPaid: !!sale.isPaid,
            courierId: sale.consignmentId ?? null,
            lines,
            totals: {
                subtotalOriginal: totals.subtotalOriginal,
                discount: totals.displayDiscountAmount,
                exchange: totals.exchange,
                shipping: totals.shipping,
                total: totals.totalPayable,
                received: totals.received,
                due: totals.due,
            },
        };
    }, [sale, invoiceNo, billName, billPhone, billEmail, billAddress, locationDetails, paymentLabel, lines, totals]);

    return (
        <InvoiceDialog
            view={view}
            visible={visible}
            onClose={onClose}
            fileName={`Invoice-${invoiceNo}.pdf`}
        />
    );
}
