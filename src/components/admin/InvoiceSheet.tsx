"use client";

// The one invoice layout for orders and sales: the dialog with its buttons, a paper preview that
// shrinks to fit a phone screen (the paper itself keeps its A4 layout, so nothing gets squeezed),
// and a PDF download that runs onto a second page when an order is long.
import React, { useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { Download, ExternalLink, Loader2 } from "lucide-react";
import { toast } from "sonner";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export const SHOP = {
    name: "KHUSHBUWAALA",
    tagline: "Perfumes & Attars",
    address: "G/138, Eastern Banabithi Shopping Complex, South Banasree, Dhaka-1219",
    phone: "+880 1777-152588",
    email: "khushbuwaala@gmail.com",
    web: "khushbuwaala.com",
};

export type InvoiceLineView = {
    id: string;
    name: string;
    image: string;
    sizeLabel: string;
    qty: number;
    unitOriginal: number;
    unitSold: number;
    lineOriginal: number;
    lineFinal: number;
    save: number;
    hasDiscount: boolean;
};

export type InvoiceView = {
    title: string; // "Invoice" / "Sales invoice"
    invoiceNo: string;
    date: string | number | Date;
    customer: { name: string; phone?: string; email?: string; address?: string; location?: string };
    methodLabel: string;
    status?: string | null;
    isPaid: boolean;
    courierId?: string | number | null;
    lines: InvoiceLineView[];
    totals: {
        subtotalOriginal: number;
        discount: number;
        coupon?: string | null;
        shipping: number;
        total: number;
        received: number;
        due: number;
    };
};

const PAPER_WIDTH = 760; // px: the paper is always drawn this wide, then shrunk to fit the screen

const taka = (n: number) =>
    `৳${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Math.max(0, Math.round(Number(n || 0))))}`;

const niceStatus = (s?: string | null) => (s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : "");

/** Shrinks a fixed-width child to the width of its box (phones), keeping its layout intact. */
function FitToWidth({ width, children }: { width: number; children: React.ReactNode }) {
    const outer = useRef<HTMLDivElement>(null);
    const inner = useRef<HTMLDivElement>(null);
    const [scale, setScale] = useState(1);
    const [height, setHeight] = useState<number | undefined>(undefined);

    useLayoutEffect(() => {
        const o = outer.current;
        const i = inner.current;
        if (!o || !i) return;
        const measure = () => {
            const s = Math.min(1, o.clientWidth / width);
            setScale(s);
            setHeight(i.offsetHeight * s);
        };
        measure();
        const ro = new ResizeObserver(measure);
        ro.observe(o);
        ro.observe(i);
        return () => ro.disconnect();
    }, [width]);

    return (
        <div ref={outer} className="w-full overflow-hidden" style={{ height }}>
            <div ref={inner} style={{ width, transform: `scale(${scale})`, transformOrigin: "top left" }}>
                {children}
            </div>
        </div>
    );
}

/** Draws the paper into a PDF (A4), adding pages when it is taller than one page. */
async function saveAsPdf(node: HTMLElement, fileName: string) {
    const holder = document.createElement("div");
    Object.assign(holder.style, { position: "fixed", left: "-99999px", top: "0", width: `${PAPER_WIDTH}px`, background: "#fff" });
    const copy = node.cloneNode(true) as HTMLElement;
    holder.appendChild(copy);
    document.body.appendChild(holder);
    try {
        await Promise.all(
            Array.from(copy.querySelectorAll("img")).map((img) =>
                img.complete ? Promise.resolve() : new Promise((r) => { img.onload = r; img.onerror = r; })
            )
        );
        const canvas = await html2canvas(copy, {
            scale: 2,
            useCORS: true,
            allowTaint: true,
            backgroundColor: "#ffffff",
            windowWidth: PAPER_WIDTH,
            onclone: (doc) => {
                // html2canvas cannot read the newer colour formats; fall back to plain ones
                doc.querySelectorAll<HTMLElement>("*").forEach((el) => {
                    const c = window.getComputedStyle(el);
                    if (/lab|lch/.test(c.backgroundColor)) el.style.backgroundColor = "#ffffff";
                    if (/lab|lch/.test(c.color)) el.style.color = "#111827";
                    if (/lab|lch/.test(c.borderColor)) el.style.borderColor = "#e5e7eb";
                });
            },
        });

        const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
        const pageW = pdf.internal.pageSize.getWidth();
        const pageH = pdf.internal.pageSize.getHeight();
        const margin = 8;
        const usableW = pageW - margin * 2;
        const usableH = pageH - margin * 2;
        const pxPerMm = canvas.width / usableW;
        const slicePx = Math.floor(usableH * pxPerMm);

        for (let y = 0, page = 0; y < canvas.height; y += slicePx, page++) {
            const h = Math.min(slicePx, canvas.height - y);
            const part = document.createElement("canvas");
            part.width = canvas.width;
            part.height = h;
            const ctx = part.getContext("2d");
            if (!ctx) break;
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, part.width, part.height);
            ctx.drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
            if (page > 0) pdf.addPage();
            pdf.addImage(part.toDataURL("image/jpeg", 0.95), "JPEG", margin, margin, usableW, h / pxPerMm);
        }
        pdf.save(fileName);
    } finally {
        document.body.removeChild(holder);
    }
}

/** The printed invoice itself (fixed width; FitToWidth shrinks it on phones). */
export function InvoicePaper({ view }: { view: InvoiceView }) {
    const { customer, totals } = view;
    const date = new Date(view.date || Date.now());
    const trackUrl = `https://${SHOP.web}/track-order?query=${encodeURIComponent(view.invoiceNo)}`;
    const rowCell = "py-2 px-3 align-top";

    return (
        <div className="bg-white p-7 text-gray-900" style={{ width: PAPER_WIDTH }}>
            {/* Shop and invoice number */}
            <div className="flex items-start justify-between gap-6 border-b-2 border-green-700 pb-3">
                <div>
                    <p className="text-2xl font-black leading-none tracking-wide text-green-700">{SHOP.name}</p>
                    <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-gray-500">{SHOP.tagline}</p>
                    <p className="mt-2 text-[11px] leading-snug text-gray-600">{SHOP.address}</p>
                    <p className="text-[11px] leading-snug text-gray-600">
                        {SHOP.phone} · {SHOP.email} · {SHOP.web}
                    </p>
                </div>
                <div className="shrink-0 text-right">
                    <p className="text-xl font-black uppercase leading-none tracking-wider text-gray-900">{view.title}</p>
                    <p className="mt-1.5 font-mono text-sm font-bold text-gray-800">#{view.invoiceNo}</p>
                    <p className="text-[11px] text-gray-500">
                        {date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })},{" "}
                        {date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
                    </p>
                    <span
                        className={`mt-2 inline-block rounded-md border px-2.5 py-1 text-[11px] font-black tracking-wider ${view.isPaid
                            ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                            : "border-rose-300 bg-rose-50 text-rose-700"
                            }`}
                    >
                        {view.isPaid ? "PAID" : `DUE ${taka(totals.due)}`}
                    </span>
                </div>
            </div>

            {/* Customer and order facts */}
            <div className="mt-4 grid grid-cols-2 gap-6 text-xs">
                <div className="space-y-0.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Billed to</p>
                    <p className="text-sm font-bold text-gray-900">{customer.name}</p>
                    {customer.phone ? <p className="text-gray-700">{customer.phone}</p> : null}
                    {customer.email ? <p className="break-all text-gray-700">{customer.email}</p> : null}
                    {customer.address ? <p className="break-words text-gray-700">{customer.address}</p> : null}
                    {customer.location ? <p className="text-gray-700">{customer.location}</p> : null}
                </div>
                <div className="space-y-1 rounded-lg border border-gray-200 bg-gray-50 p-3">
                    <Fact label="Payment method" value={view.methodLabel} />
                    {view.status ? <Fact label="Order status" value={niceStatus(view.status)} /> : null}
                    {view.courierId ? <Fact label="Courier ID" value={`#${view.courierId}`} mono /> : null}
                    <Fact label="Items" value={String(view.lines.reduce((n, l) => n + l.qty, 0))} />
                </div>
            </div>

            {/* Items */}
            <table className="mt-4 w-full border-collapse overflow-hidden rounded-lg text-xs">
                <thead>
                    <tr className="bg-green-700 text-left text-[11px] font-semibold text-white">
                        <th className="w-8 py-2 px-3 text-center">#</th>
                        <th className="py-2 px-3">Item</th>
                        <th className="w-20 py-2 px-3 text-center">Size</th>
                        <th className="w-24 py-2 px-3 text-right">Price</th>
                        <th className="w-12 py-2 px-3 text-center">Qty</th>
                        <th className="w-24 py-2 px-3 text-right">Total</th>
                    </tr>
                </thead>
                <tbody>
                    {view.lines.map((l, i) => (
                        <tr key={l.id} className={`border-b border-gray-100 ${i % 2 ? "bg-gray-50/70" : "bg-white"}`}>
                            <td className={`${rowCell} text-center text-gray-400`}>{i + 1}</td>
                            <td className={rowCell}>
                                <div className="flex items-start gap-2.5">
                                    {/* eslint-disable-next-line @next/next/no-img-element -- the PDF capture needs the picture loaded now; <Image> loads lazily */}
                                    <img
                                        src={l.image}
                                        alt=""
                                        crossOrigin="anonymous"
                                        referrerPolicy="no-referrer"
                                        className="h-9 w-9 shrink-0 rounded border border-gray-200 object-cover"
                                        onError={(e) => { (e.currentTarget as HTMLImageElement).src = "/placeholder.png"; }}
                                    />
                                    <div className="min-w-0">
                                        <p className="font-semibold leading-snug text-gray-900">{l.name}</p>
                                        {l.hasDiscount ? (
                                            <p className="mt-0.5 text-[10px] font-bold text-emerald-700">You saved {taka(l.save)}</p>
                                        ) : null}
                                    </div>
                                </div>
                            </td>
                            <td className={`${rowCell} text-center text-gray-600`}>{l.sizeLabel}</td>
                            <td className={`${rowCell} text-right text-gray-700`}>
                                <span className="font-semibold">{taka(l.unitSold)}</span>
                                {l.hasDiscount ? <span className="block text-[10px] text-gray-400 line-through">{taka(l.unitOriginal)}</span> : null}
                            </td>
                            <td className={`${rowCell} text-center font-medium`}>{l.qty}</td>
                            <td className={`${rowCell} text-right font-bold text-gray-900`}>
                                {taka(l.lineFinal)}
                                {l.hasDiscount ? <span className="block text-[10px] font-normal text-gray-400 line-through">{taka(l.lineOriginal)}</span> : null}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>

            {/* Tracking and totals */}
            <div className="mt-4 flex items-start justify-between gap-6">
                <div className="max-w-[300px] text-[11px] leading-relaxed text-gray-600">
                    <p className="font-bold text-gray-800">Track your order</p>
                    <p className="break-all text-green-700">{trackUrl.replace("https://", "")}</p>
                    <p className="mt-2">Questions? Call or WhatsApp {SHOP.phone}.</p>
                </div>
                <div className="w-64 space-y-1.5 text-xs">
                    <Row label="Subtotal" value={taka(totals.subtotalOriginal)} />
                    {totals.discount > 0 ? (
                        <Row
                            label={totals.coupon ? `Discount (${totals.coupon})` : "Discount"}
                            value={`−${taka(totals.discount)}`}
                            className="font-medium text-emerald-700"
                        />
                    ) : null}
                    <Row label="Delivery" value={totals.shipping === 0 ? "Free" : taka(totals.shipping)} />
                    <div className="flex justify-between border-t-2 border-gray-900 pt-2 text-sm font-black text-gray-900">
                        <span>Total</span>
                        <span className="text-green-700">{taka(totals.total)}</span>
                    </div>
                    <Row label="Paid" value={taka(totals.received)} className="text-gray-500" />
                    <div className={`flex justify-between rounded-md px-2 py-1.5 font-bold ${totals.due > 0 ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}>
                        <span>{totals.due > 0 ? "Amount due" : "Fully paid"}</span>
                        <span>{taka(totals.due)}</span>
                    </div>
                </div>
            </div>

            <div className="mt-6 border-t border-dashed border-gray-300 pt-3 text-center text-[11px] text-gray-500">
                <p className="font-semibold text-gray-700">Thank you for choosing Khushbuwaala.</p>
                <p>This is a computer-generated invoice and needs no signature.</p>
            </div>
        </div>
    );
}

function Fact({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
    return (
        <div className="flex items-center justify-between gap-3">
            <span className="text-gray-500">{label}</span>
            <span className={`text-right font-semibold text-gray-900 ${mono ? "font-mono" : ""}`}>{value}</span>
        </div>
    );
}

function Row({ label, value, className = "text-gray-600" }: { label: string; value: string; className?: string }) {
    return (
        <div className={`flex justify-between ${className}`}>
            <span>{label}</span>
            <span className="font-semibold">{value}</span>
        </div>
    );
}

/** The invoice dialog: buttons on top, the paper below (shrunk to fit on phones). */
export function InvoiceDialog({
    view,
    visible,
    onClose,
    fullPageHref,
    fileName,
}: {
    view: InvoiceView | null;
    visible: boolean;
    onClose: () => void;
    fullPageHref?: string;
    fileName: string;
}) {
    const paperRef = useRef<HTMLDivElement>(null);
    const [busy, setBusy] = useState(false);

    if (!visible) return null;

    const download = async () => {
        if (!paperRef.current || busy) return;
        setBusy(true);
        try {
            await saveAsPdf(paperRef.current, fileName);
        } catch (err) {
            console.error("PDF generation failed:", err);
            toast.error("Could not make the PDF. Please try again.");
        } finally {
            setBusy(false);
        }
    };

    return (
        <Dialog open={visible} onOpenChange={(open) => { if (!open) onClose(); }}>
            <DialogContent className="flex max-h-[96dvh] w-[96vw] max-w-[820px] sm:max-w-[820px] flex-col gap-0 overflow-hidden rounded-2xl border border-gray-200 bg-white p-0 shadow-2xl">
                <DialogHeader className="shrink-0 border-b bg-gray-50 px-4 py-3 pr-12 text-left">
                    <DialogTitle className="text-base font-semibold text-gray-800">
                        {view ? `${view.title} #${view.invoiceNo}` : "Invoice"}
                    </DialogTitle>
                    <DialogDescription className="sr-only">Invoice preview with a PDF download</DialogDescription>
                    {view ? (
                        <div className="mt-2 flex flex-wrap gap-2">
                            <Button onClick={download} disabled={busy} size="sm" className="h-9 gap-1.5 bg-green-700 px-3 text-xs font-semibold text-white hover:bg-green-600">
                                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                                {busy ? "Making PDF…" : "Download PDF"}
                            </Button>
                            {fullPageHref ? (
                                <Button asChild variant="outline" size="sm" className="h-9 gap-1.5 px-3 text-xs">
                                    <Link href={fullPageHref} target="_blank" rel="noopener">
                                        <ExternalLink className="h-3.5 w-3.5" /> Customer&apos;s copy
                                    </Link>
                                </Button>
                            ) : null}
                        </div>
                    ) : null}
                </DialogHeader>

                <div className="flex-1 overflow-y-auto bg-stone-100 p-2 sm:p-4">
                    {view ? (
                        <div className="mx-auto overflow-hidden rounded-md shadow-sm ring-1 ring-black/5" style={{ maxWidth: PAPER_WIDTH }}>
                            <FitToWidth width={PAPER_WIDTH}>
                                <div ref={paperRef}>
                                    <InvoicePaper view={view} />
                                </div>
                            </FitToWidth>
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center py-16 text-sm text-gray-500">
                            <Loader2 className="mb-2 h-7 w-7 animate-spin text-green-700" />
                            Loading the invoice…
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
