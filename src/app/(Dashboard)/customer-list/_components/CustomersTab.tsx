'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ChevronLeft, ChevronRight, Download, Search, SlidersHorizontal } from 'lucide-react';
import { useUrlParam } from '@/lib/useUrlParam';
import { formatTaka } from '@/lib/money';
import { cn } from '@/lib/utils';
import { apiErrorMessage } from '@/lib/apiError';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { MobileCard, MobileCardList, MobileField } from '@/components/admin/MobileCards';
import { useGetCustomersQuery, useLazyGetCustomersQuery } from '@/redux/store/api/customers/customersApi';
import type { CustomerListQuery, CustomerRow, CustomerStage } from '@/types/customer.types';
import { STAGE_HELP, STAGE_ORDER, stageTone } from '@/components/admin/customers/stage';

const LAST_ORDER: Record<string, { label: string; min?: number; max?: number }> = {
    '': { label: 'Any time' },
    w30: { label: 'Within 30 days', max: 30 },
    w60: { label: 'Within 60 days', max: 60 },
    w120: { label: 'Within 120 days', max: 120 },
    o60: { label: 'Over 60 days ago', min: 61 },
    o120: { label: 'Over 120 days ago', min: 121 },
    o365: { label: 'Over a year ago', min: 366 },
};

const SORTS: Record<string, string> = {
    recent: 'Latest activity',
    lastOrder: 'Last order',
    spent: 'Total spent',
    spent12m: 'Spent in 12 months',
    orders: 'Most orders',
    newest: 'Newest customers',
    name: 'Name A–Z',
};

const CHANNEL_LABEL: Record<string, string> = { WEBSITE: 'Website', SHOWROOM: 'Showroom', MANUAL: 'Manual', WHOLESALE: 'Wholesale' };

export const fmtDate = (iso: string | null | undefined) =>
    iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' }) : '—';

export const agoText = (days: number | null | undefined) =>
    days === null || days === undefined ? '' : days === 0 ? 'today' : days === 1 ? 'yesterday' : days < 60 ? `${days} days ago` : days < 730 ? `${Math.round(days / 30)} months ago` : `${Math.round(days / 365)} years ago`;

export function StageChip({ stage, label, className }: { stage: CustomerStage | string; label: string; className?: string }) {
    return <span className={cn('inline-block whitespace-nowrap rounded border px-1.5 py-px text-[10px] font-semibold', stageTone(stage), className)}>{label}</span>;
}

const csvCell = (v: unknown) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export default function CustomersTab() {
    const router = useRouter();
    const [page, setPage] = useUrlParam<number>('page', 1);
    const [limit, setLimit] = useUrlParam<number>('limit', 20);
    const [search, setSearch] = useUrlParam<string>('q', '');
    const [stage, setStage] = useUrlParam<string>('stage', '');
    const [channel, setChannel] = useUrlParam<string>('channel', '');
    const [district, setDistrict] = useUrlParam<string>('district', '');
    const [lastOrder, setLastOrder] = useUrlParam<string>('last', '');
    const [minOrders, setMinOrders] = useUrlParam<string>('minOrders', '');
    const [minSpent, setMinSpent] = useUrlParam<string>('minSpent', '');
    const [account, setAccount] = useUrlParam<string>('account', '');
    const [offers, setOffers] = useUrlParam<string>('offers', '');
    const [vip, setVip] = useUrlParam<string>('vip', '');
    const [sort, setSort] = useUrlParam<string>('sort', 'recent');
    const [showFilters, setShowFilters] = useState(() => !!(channel || district || lastOrder || minOrders || minSpent || account || offers || vip));
    const [debounced, setDebounced] = useState(() => search.trim());

    useEffect(() => {
        const next = search.trim();
        if (next === debounced) return;
        const t = setTimeout(() => { setDebounced(next); setPage(1); }, 300);
        return () => clearTimeout(t);
    }, [search, debounced, setPage]);

    const filters: CustomerListQuery = useMemo(() => {
        const lo = LAST_ORDER[lastOrder] ?? LAST_ORDER[''];
        return {
            searchTerm: debounced || undefined,
            channel: channel || undefined,
            district: district.trim() || undefined,
            lastOrderMinDays: lo.min,
            lastOrderMaxDays: lo.max,
            minOrders: Number(minOrders) > 0 ? Number(minOrders) : undefined,
            minSpent: Number(minSpent) > 0 ? Number(minSpent) : undefined,
            account: account === 'yes' || account === 'no' ? account : undefined,
            offers: offers === 'yes' || offers === 'no' ? offers : undefined,
            vip: vip === 'yes' ? 'yes' : undefined,
            sort,
        };
    }, [debounced, channel, district, lastOrder, minOrders, minSpent, account, offers, vip, sort]);

    const { data, isLoading, isFetching, isError, error } = useGetCustomersQuery({ ...filters, stage: stage || undefined, page, limit });
    const [fetchAll, { isFetching: exporting }] = useLazyGetCustomersQuery();

    const rows = data?.data ?? [];
    const summary = data?.summary;
    const counts = data?.counts.stage ?? {};
    const allCount = Object.values(counts).reduce((s, n) => s + (n ?? 0), 0);
    const totalPages = data?.meta.totalPage ?? 1;
    const activeFilters = [channel, district, lastOrder, minOrders, minSpent, account, offers, vip].filter(Boolean).length;

    const set = <T,>(fn: (v: T) => void) => (v: T) => { fn(v); setPage(1); };
    const clearFilters = () => {
        setChannel(''); setDistrict(''); setLastOrder(''); setMinOrders(''); setMinSpent(''); setAccount(''); setOffers(''); setVip(''); setPage(1);
    };

    const exportCsv = async () => {
        try {
            const res = await fetchAll({ ...filters, stage: stage || undefined, all: '1' }).unwrap();
            const head = ['Number', 'Name', 'Phone', 'Other phones', 'Email', 'District', 'Stage', 'VIP', 'Orders', 'Total spent', 'Spent 12 months', 'Average order', 'First order', 'Last order', 'Channels', 'Has account', 'Offers allowed', 'Tags'];
            const lines = res.data.map((r) => [
                r.ref ? `#${r.ref}` : '', r.name, r.phone, r.phones.slice(1).join(' '), r.email, r.district, r.stageLabel, r.vip ? 'yes' : '', r.orders,
                Math.round(r.spent), Math.round(r.spent12m), r.avgOrder, r.firstOrderAt?.slice(0, 10), r.lastOrderAt?.slice(0, 10),
                r.channels.map((c) => CHANNEL_LABEL[c] ?? c).join(' '), r.hasAccount ? 'yes' : 'no', r.offers ? 'yes' : 'no', r.tags.join('; '),
            ].map(csvCell).join(','));
            const blob = new Blob(['\uFEFF' + [head.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `customers-${new Date().toISOString().slice(0, 10)}.csv`;
            a.click();
            URL.revokeObjectURL(a.href);
            toast.success(`${res.data.length} customers exported`);
        } catch (e) {
            toast.error(apiErrorMessage(e, 'Export failed'));
        }
    };

    const open = (r: CustomerRow) => router.push(`/customer-list/${r.id}`);
    const selectCls = 'h-8 rounded-md border border-gray-300 bg-white px-2 text-xs text-gray-800';

    return (
        <div className="flex flex-col gap-3">
            {/* Search, sort, export */}
            <div className="flex flex-col gap-2 rounded-xl border border-gray-200/85 bg-white p-2.5 shadow-2xs">
                <div className="flex flex-wrap items-center gap-2">
                    <div className="relative min-w-[200px] flex-1">
                        <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
                        <Input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Name, phone, email, #number or tag"
                            className="h-8 border-gray-300 pl-8 text-xs"
                        />
                    </div>
                    <select aria-label="Sort" value={sort} onChange={(e) => set(setSort)(e.target.value)} className={selectCls}>
                        {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                    <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" onClick={() => setShowFilters((v) => !v)}>
                        <SlidersHorizontal className="h-3.5 w-3.5" /> Filters{activeFilters ? ` (${activeFilters})` : ''}
                    </Button>
                    <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" onClick={exportCsv} disabled={exporting || !summary?.total}>
                        <Download className="h-3.5 w-3.5" /> {exporting ? 'Exporting…' : 'Export CSV'}
                    </Button>
                </div>

                {showFilters && (
                    <div className="grid grid-cols-2 gap-2 border-t border-gray-100 pt-2 sm:grid-cols-3 lg:grid-cols-5">
                        <label className="flex flex-col gap-0.5 text-[11px] text-gray-500">Last order
                            <select value={lastOrder} onChange={(e) => set(setLastOrder)(e.target.value)} className={selectCls}>
                                {Object.entries(LAST_ORDER).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                            </select>
                        </label>
                        <label className="flex flex-col gap-0.5 text-[11px] text-gray-500">Bought through
                            <select value={channel} onChange={(e) => set(setChannel)(e.target.value)} className={selectCls}>
                                <option value="">Any channel</option>
                                {Object.entries(CHANNEL_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                            </select>
                        </label>
                        <label className="flex flex-col gap-0.5 text-[11px] text-gray-500">District
                            <Input value={district} onChange={(e) => set(setDistrict)(e.target.value)} placeholder="e.g. Dhaka" className="h-8 border-gray-300 text-xs" />
                        </label>
                        <label className="flex flex-col gap-0.5 text-[11px] text-gray-500">At least orders
                            <Input type="number" min={0} value={minOrders} onChange={(e) => set(setMinOrders)(e.target.value)} placeholder="Any" className="h-8 border-gray-300 text-xs" />
                        </label>
                        <label className="flex flex-col gap-0.5 text-[11px] text-gray-500">Spent at least (৳)
                            <Input type="number" min={0} value={minSpent} onChange={(e) => set(setMinSpent)(e.target.value)} placeholder="Any" className="h-8 border-gray-300 text-xs" />
                        </label>
                        <label className="flex flex-col gap-0.5 text-[11px] text-gray-500">Shop account
                            <select value={account} onChange={(e) => set(setAccount)(e.target.value)} className={selectCls}>
                                <option value="">Any</option><option value="yes">Has an account</option><option value="no">No account</option>
                            </select>
                        </label>
                        <label className="flex flex-col gap-0.5 text-[11px] text-gray-500">Offers
                            <select value={offers} onChange={(e) => set(setOffers)(e.target.value)} className={selectCls}>
                                <option value="">Any</option><option value="yes">May receive offers</option><option value="no">Asked for no offers</option>
                            </select>
                        </label>
                        <label className="flex items-end gap-1.5 pb-1.5 text-xs text-gray-700">
                            <input type="checkbox" checked={vip === 'yes'} onChange={(e) => set(setVip)(e.target.checked ? 'yes' : '')} className="h-4 w-4 accent-amber-600" />
                            VIP only
                        </label>
                        {activeFilters > 0 && (
                            <div className="flex items-end">
                                <Button variant="ghost" size="sm" className="h-8 text-xs text-gray-600" onClick={clearFilters}>Clear filters</Button>
                            </div>
                        )}
                    </div>
                )}

                {/* Stages, each counted with the other filters on */}
                <div className="flex flex-wrap gap-1.5 border-t border-gray-100 pt-2">
                    <button
                        onClick={() => set(setStage)('')}
                        className={cn('h-7 rounded-md border px-2 text-[11px] font-semibold', !stage ? 'border-gray-800 bg-gray-800 text-white' : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50')}
                    >
                        All <span className="opacity-70">{allCount}</span>
                    </button>
                    {STAGE_ORDER.map((s) => (
                        <button
                            key={s}
                            title={STAGE_HELP[s]}
                            onClick={() => set(setStage)(stage === s ? '' : s)}
                            className={cn('h-7 rounded-md border px-2 text-[11px] font-semibold', stage === s ? 'ring-2 ring-gray-800 ring-offset-1' : '', stageTone(s))}
                        >
                            {STAGE_LABEL_SHORT[s]} <span className="opacity-70">{counts[s] ?? 0}</span>
                        </button>
                    ))}
                </div>
            </div>

            {/* Totals of the whole result */}
            {summary && (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                    {[
                        ['Customers', summary.total.toLocaleString('en-US')],
                        ['Bought at least once', summary.buyers.toLocaleString('en-US')],
                        ['Bought again', `${summary.repeatBuyers.toLocaleString('en-US')}${summary.buyers ? ` (${Math.round((summary.repeatBuyers / summary.buyers) * 100)}%)` : ''}`],
                        ['Orders', summary.orders.toLocaleString('en-US')],
                        ['Total spent', formatTaka(summary.spent)],
                        ['VIP', summary.vip.toLocaleString('en-US')],
                    ].map(([k, v]) => (
                        <div key={k} className="rounded-xl border border-gray-200/85 bg-white px-3 py-2 shadow-2xs">
                            <div className="text-[10px] font-medium uppercase tracking-wide text-gray-500">{k}</div>
                            <div className="text-sm font-bold text-gray-900">{v}</div>
                        </div>
                    ))}
                </div>
            )}

            {isError && <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-700">{apiErrorMessage(error, 'Could not load customers')}</div>}

            {/* Desktop table */}
            <div className={cn('hidden md:block overflow-hidden rounded-xl border border-gray-200/85 bg-white shadow-2xs', isFetching && !isLoading && 'opacity-70')}>
                <Table>
                    <TableHeader>
                        <TableRow className="bg-gray-50/80 text-[11px]">
                            <TableHead className="h-8">Customer</TableHead>
                            <TableHead className="h-8">Stage</TableHead>
                            <TableHead className="h-8 text-right">Orders</TableHead>
                            <TableHead className="h-8 text-right">Spent</TableHead>
                            <TableHead className="h-8">Last order</TableHead>
                            <TableHead className="h-8">District</TableHead>
                            <TableHead className="h-8">Bought through</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {isLoading
                            ? Array.from({ length: 8 }).map((_, i) => (
                                <TableRow key={i}><TableCell colSpan={7}><Skeleton className="h-5 w-full" /></TableCell></TableRow>
                            ))
                            : rows.map((r) => (
                                <TableRow key={r.id} onClick={() => open(r)} className="cursor-pointer text-xs hover:bg-orange-50/40">
                                    <TableCell className="py-2">
                                        <div className="font-semibold text-gray-900">{r.name || 'No name'}{r.vip && <span className="ml-1.5 rounded bg-amber-100 px-1 text-[10px] font-bold text-amber-800">VIP</span>}</div>
                                        <div className="text-[11px] text-gray-500">{r.phone || r.email || '—'}{r.ref ? ` · #${r.ref}` : ''}{!r.offers ? ' · no offers' : ''}</div>
                                        {r.tags.length > 0 && <div className="mt-0.5 flex flex-wrap gap-1">{r.tags.slice(0, 3).map((t) => <span key={t} className="rounded bg-gray-100 px-1 text-[10px] text-gray-600">{t}</span>)}</div>}
                                    </TableCell>
                                    <TableCell className="py-2"><StageChip stage={r.stage} label={r.stageLabel} /></TableCell>
                                    <TableCell className="py-2 text-right font-semibold">{r.orders}{r.openOrders ? <span className="ml-1 text-[10px] font-normal text-sky-700">+{r.openOrders} open</span> : null}</TableCell>
                                    <TableCell className="py-2 text-right font-semibold">{formatTaka(r.spent)}</TableCell>
                                    <TableCell className="py-2">{fmtDate(r.lastOrderAt)}<div className="text-[10px] text-gray-500">{agoText(r.daysSinceOrder)}</div></TableCell>
                                    <TableCell className="py-2 text-gray-700">{r.district || '—'}</TableCell>
                                    <TableCell className="py-2 text-gray-700">{r.channels.map((c) => CHANNEL_LABEL[c] ?? c).join(', ') || '—'}</TableCell>
                                </TableRow>
                            ))}
                        {!isLoading && !rows.length && (
                            <TableRow><TableCell colSpan={7} className="py-10 text-center text-gray-500">No customers match these filters.</TableCell></TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>

            {/* Phone cards */}
            <MobileCardList className="md:hidden" isLoading={isLoading} isEmpty={!rows.length} emptyText="No customers match these filters.">
                {rows.map((r) => (
                    <MobileCard
                        key={r.id}
                        onOpen={() => open(r)}
                        title={<span>{r.name || 'No name'}{r.vip && <span className="ml-1.5 rounded bg-amber-100 px-1 text-[10px] font-bold text-amber-800">VIP</span>}</span>}
                        subtitle={`${r.phone || r.email || '—'}${r.ref ? ` · #${r.ref}` : ''}`}
                        badge={<StageChip stage={r.stage} label={r.stageLabel} />}
                    >
                        <MobileField label="Orders">{r.orders}{r.openOrders ? ` (+${r.openOrders} open)` : ''}</MobileField>
                        <MobileField label="Spent">{formatTaka(r.spent)}</MobileField>
                        <MobileField label="Last order">{fmtDate(r.lastOrderAt)}</MobileField>
                        <MobileField label="District">{r.district || '—'}</MobileField>
                    </MobileCard>
                ))}
            </MobileCardList>

            {/* Pages */}
            {data && data.meta.total > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-200/85 bg-white px-3 py-2 shadow-2xs">
                    <span className="text-gray-600">
                        {(page - 1) * limit + 1}–{Math.min(page * limit, data.meta.total)} of {data.meta.total.toLocaleString('en-US')}
                    </span>
                    <div className="flex items-center gap-2">
                        <select aria-label="Rows per page" value={limit} onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }} className={selectCls}>
                            {[20, 50, 100].map((n) => <option key={n} value={n}>{n} per page</option>)}
                        </select>
                        <Button variant="outline" size="sm" className="h-8 w-8 p-0" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></Button>
                        <span className="text-gray-700">{page} / {totalPages}</span>
                        <Button variant="outline" size="sm" className="h-8 w-8 p-0" disabled={page >= totalPages} onClick={() => setPage(page + 1)} aria-label="Next page"><ChevronRight className="h-4 w-4" /></Button>
                    </div>
                </div>
            )}
        </div>
    );
}

const STAGE_LABEL_SHORT: Record<CustomerStage, string> = {
    FIRST_ORDER_ON_WAY: 'First order on the way',
    FIRST_TIME: 'First-time',
    RETURNING: 'Returning',
    REGULAR: 'Regular',
    VIP: 'VIP',
    COOLING: 'Cooling',
    LAPSED: 'Lapsed',
    NO_ORDER: 'No order yet',
};
