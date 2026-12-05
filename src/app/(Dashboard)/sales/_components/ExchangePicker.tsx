'use client';

// "Exchange": in the New sale form, staff tick items the customer brings back from an earlier
// delivered order. Each one comes off the total as credit (what the customer paid for it, never the
// old delivery charge). Outside the shop policy (over 7 days, bought at a discount) shows a warning
// and can still go ahead: the owner wants it flexible. The backend checks everything again on save.
import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowLeftRight, Loader2, Minus, Plus, RefreshCw, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { apiErrorMessage } from '@/lib/apiError';
import { sizeLabel, type ExchangeableOrder } from '@/lib/exchange';
import { useLazyGetExchangeableQuery } from '@/redux/store/api/sales/salesApi';

export type PickedExchange = {
    orderId: string;
    invoice: string;
    lineId: string;
    name: string;
    size: number | null;
    unit: string | null;
    quantity: number;
    returnable: number;
    unitCredit: number;
    outsidePolicy: string[];
};

const money = (n: number) => Math.round(n).toLocaleString('en-US');

const dayText = (iso: string | null) =>
    iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

export const pickedCredit = (picked: PickedExchange[]) => picked.reduce((s, p) => s + p.unitCredit * p.quantity, 0);

export default function ExchangePicker({
    phone,
    value,
    onChange,
}: {
    phone: string;
    value: PickedExchange[];
    onChange: (next: PickedExchange[]) => void;
}) {
    const [open, setOpen] = useState(false);
    const [load, { data, isFetching, error, originalArgs }] = useLazyGetExchangeableQuery();
    const digits = phone.replace(/\D/g, '');
    const ready = digits.length >= 10;

    // Open with a phone typed: look up that customer's earlier items (again when the phone changes).
    useEffect(() => {
        if (open && ready && originalArgs !== digits) void load(digits);
    }, [open, ready, digits, originalArgs, load]);

    const orders: ExchangeableOrder[] = originalArgs === digits ? data?.data ?? [] : [];
    const credit = pickedCredit(value);

    const pickedOf = (lineId: string) => value.find((p) => p.lineId === lineId);
    const toggle = (order: ExchangeableOrder, line: ExchangeableOrder['lines'][number]) => {
        if (pickedOf(line.lineId)) {
            onChange(value.filter((p) => p.lineId !== line.lineId));
            return;
        }
        onChange([
            ...value,
            {
                orderId: order.orderId,
                invoice: order.invoice,
                lineId: line.lineId,
                name: line.name,
                size: line.size,
                unit: line.unit,
                quantity: 1,
                returnable: line.returnable,
                unitCredit: line.unitCredit,
                outsidePolicy: line.outsidePolicy,
            },
        ]);
    };
    const setQty = (lineId: string, q: number) =>
        onChange(value.map((p) => (p.lineId === lineId ? { ...p, quantity: Math.min(p.returnable, Math.max(1, q)) } : p)));

    if (!open && !value.length) {
        return (
            <button
                type="button"
                onClick={() => setOpen(true)}
                className="flex w-full items-center gap-2 rounded-xl border border-dashed border-gray-300 bg-white px-3 py-2.5 text-left text-sm font-medium text-gray-700 hover:border-emerald-500 hover:bg-emerald-50"
            >
                <ArrowLeftRight className="h-4 w-4 shrink-0 text-emerald-600" />
                <span className="min-w-0">
                    Exchange an earlier item
                    <span className="block text-[11px] font-normal text-gray-500">The customer brings back something they bought before</span>
                </span>
            </button>
        );
    }

    return (
        <section className="rounded-xl border bg-white p-3 shadow-2xs">
            <div className="mb-2 flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-1.5 text-sm font-bold text-gray-800">
                    <ArrowLeftRight className="h-4 w-4 text-emerald-600" />
                    Exchange
                </h2>
                <div className="flex items-center gap-1">
                    {ready && (
                        <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => void load(digits)} disabled={isFetching}>
                            <RefreshCw className={cn('h-3.5 w-3.5', isFetching && 'animate-spin')} />
                        </Button>
                    )}
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs"
                        onClick={() => {
                            onChange([]);
                            setOpen(false);
                        }}
                    >
                        <X className="mr-1 h-3.5 w-3.5" /> No exchange
                    </Button>
                </div>
            </div>

            {!ready ? (
                <p className="rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-600">
                    Type the customer&apos;s phone number above to see what they bought before.
                </p>
            ) : isFetching && !orders.length ? (
                <p className="flex items-center gap-2 px-1 py-2 text-xs text-gray-500">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Looking up earlier orders…
                </p>
            ) : error ? (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{apiErrorMessage(error, 'Could not load earlier orders')}</p>
            ) : !orders.length ? (
                <p className="rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-600">
                    No delivered order with this phone number has items left to exchange.
                </p>
            ) : (
                <div className="max-h-80 space-y-2 overflow-y-auto overscroll-contain pr-0.5">
                    {orders.map((order) => (
                        <div key={order.orderId} className="rounded-lg border border-gray-200">
                            <div className="flex flex-wrap items-baseline justify-between gap-x-2 border-b bg-gray-50 px-2.5 py-1.5 text-[11px] text-gray-600">
                                <span className="font-semibold text-gray-800">#{order.invoice}</span>
                                <span>
                                    {order.deliveredAt ? `Delivered ${dayText(order.deliveredAt)}` : `Ordered ${dayText(order.orderTime)}`}
                                </span>
                            </div>
                            <ul className="divide-y">
                                {order.lines.map((line) => {
                                    const picked = pickedOf(line.lineId);
                                    const size = sizeLabel(line.size, line.unit);
                                    return (
                                        <li key={line.lineId} className={cn('px-2.5 py-2', picked && 'bg-emerald-50')}>
                                            <div className="flex items-start gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => toggle(order, line)}
                                                    aria-pressed={!!picked}
                                                    className="flex min-w-0 flex-1 items-start gap-2 text-left"
                                                >
                                                    <span
                                                        className={cn(
                                                            'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] font-bold',
                                                            picked ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-gray-400 bg-white',
                                                        )}
                                                    >
                                                        {picked ? '✓' : ''}
                                                    </span>
                                                    <span className="min-w-0">
                                                        <span className="block text-sm font-medium text-gray-900">
                                                            {line.name}
                                                            {size ? <span className="font-normal text-gray-500"> · {size}</span> : null}
                                                        </span>
                                                        <span className="block text-[11px] text-gray-500">
                                                            Paid ৳{money(line.unitCredit)} each
                                                            {line.returnable < line.quantity
                                                                ? ` · ${line.returnable} of ${line.quantity} left`
                                                                : line.quantity > 1
                                                                    ? ` · bought ${line.quantity}`
                                                                    : ''}
                                                            {line.days != null ? ` · ${line.days} day${line.days === 1 ? '' : 's'} ago` : ''}
                                                        </span>
                                                    </span>
                                                </button>
                                                {picked && line.returnable > 1 && (
                                                    <div className="flex shrink-0 items-center rounded-md border bg-white">
                                                        <button type="button" aria-label="One less" className="p-1.5" onClick={() => setQty(line.lineId, picked.quantity - 1)}>
                                                            <Minus className="h-3 w-3" />
                                                        </button>
                                                        <span className="w-5 text-center text-xs font-semibold tabular-nums">{picked.quantity}</span>
                                                        <button type="button" aria-label="One more" className="p-1.5" onClick={() => setQty(line.lineId, picked.quantity + 1)}>
                                                            <Plus className="h-3 w-3" />
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                            {line.outsidePolicy.length > 0 && (
                                                <div
                                                    className={cn(
                                                        'mt-1.5 ml-6 flex gap-1.5 rounded-md px-2 py-1 text-[11px]',
                                                        picked ? 'bg-amber-100 text-amber-900' : 'bg-amber-50 text-amber-800',
                                                    )}
                                                >
                                                    <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" />
                                                    <span>
                                                        Outside the exchange policy: {line.outsidePolicy.join('; ')}.
                                                        {picked ? ' You can still exchange it.' : ''}
                                                    </span>
                                                </div>
                                            )}
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    ))}
                </div>
            )}

            {value.length > 0 && (
                <div className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                    <div className="flex justify-between font-semibold">
                        <span>Exchange credit ({value.reduce((s, p) => s + p.quantity, 0)} item{value.length === 1 && value[0].quantity === 1 ? '' : 's'})</span>
                        <span className="tabular-nums">−৳{money(credit)}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-emerald-800">
                        Comes off the total. The old delivery charge is not credited; this sale&apos;s delivery is paid as usual. The item goes back into stock.
                    </p>
                </div>
            )}
        </section>
    );
}
