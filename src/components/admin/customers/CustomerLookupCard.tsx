'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { formatTaka } from '@/lib/money';
import { cn } from '@/lib/utils';
import { useLazyLookupCustomerQuery } from '@/redux/store/api/customers/customersApi';
import { stageTone } from './stage';

const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' }) : '—');

/** Sale forms: who is this number? Shown once 11 digits are typed (staff see the customer before they finish saying hello). */
export default function CustomerLookupCard({ phone, className }: { phone: string; className?: string }) {
    const digits = phone.replace(/\D/g, '').replace(/^88/, '');
    const ready = /^01[3-9]\d{8}$/.test(digits);
    const [lookup, { data, isFetching, originalArgs }] = useLazyLookupCustomerQuery();

    useEffect(() => {
        if (!ready) return;
        const t = setTimeout(() => void lookup(digits, true), 250);
        return () => clearTimeout(t);
    }, [ready, digits, lookup]);

    if (!ready || originalArgs !== digits || isFetching) return null;
    if (!data) return <p className={cn('text-[11px] text-gray-500', className)}>New customer: no earlier purchase with this number.</p>;

    return (
        <div className={cn('rounded-lg border border-gray-200 bg-gray-50/70 p-2 text-[11px] text-gray-700', className)}>
            <div className="flex flex-wrap items-center gap-1.5">
                <Link href={`/customer-list/${data.id}`} target="_blank" className="font-semibold text-gray-900 hover:underline">{data.name || 'Customer'}</Link>
                <span className={cn('rounded border px-1 text-[10px] font-semibold', stageTone(data.stage))}>{data.stageLabel}</span>
                {data.vip && data.stage !== 'VIP' && <span className="rounded border border-amber-300 bg-amber-50 px-1 text-[10px] font-semibold text-amber-800">VIP</span>}
            </div>
            <div className="mt-0.5">
                {data.orders} {data.orders === 1 ? 'order' : 'orders'} · {formatTaka(data.spent)} · last {fmt(data.lastOrderAt)}
                {data.openOrders ? ` · ${data.openOrders} on the way` : ''}
            </div>
            {data.favourites.length > 0 && <div className="truncate">Buys: {data.favourites.slice(0, 3).map((f) => f.name).join(', ')}{data.sizes[0] ? ` · usually ${data.sizes[0].size}` : ''}</div>}
            {data.latestNote && <div className="mt-0.5 truncate text-gray-600" title={data.latestNote.text}>Note: {data.latestNote.text}</div>}
            {data.openFollowUps > 0 && <div className="mt-0.5 font-semibold text-orange-700">{data.openFollowUps} open follow-up{data.openFollowUps > 1 ? 's' : ''}</div>}
        </div>
    );
}
