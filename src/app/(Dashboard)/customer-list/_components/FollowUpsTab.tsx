'use client';

import Link from 'next/link';
import { toast } from 'sonner';
import { useUrlParam } from '@/lib/useUrlParam';
import { cn } from '@/lib/utils';
import { apiErrorMessage } from '@/lib/apiError';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { usePrompt } from '@/components/admin/ConfirmProvider';
import { useGetFollowUpsQuery, useUpdateFollowUpMutation } from '@/redux/store/api/customers/customersApi';
import type { FollowUpRow } from '@/types/customer.types';
import { StageChip, fmtDate } from './CustomersTab';

const SCOPES = [
    { id: 'due', label: 'Due now' },
    { id: 'upcoming', label: 'Coming up' },
    { id: 'done', label: 'Done (30 days)' },
] as const;

const waLink = (phone: string) => `https://wa.me/88${phone.replace(/\D/g, '').replace(/^88/, '')}`;

/** Reminders staff set on customer pages: who to contact, when and why. */
export default function FollowUpsTab() {
    const [scope, setScope] = useUrlParam<string>('scope', 'due');
    const s = (SCOPES.find((x) => x.id === scope)?.id ?? 'due') as 'due' | 'upcoming' | 'done';
    const { data, isLoading } = useGetFollowUpsQuery(s);
    const [update, { isLoading: saving }] = useUpdateFollowUpMutation();
    const prompt = usePrompt();

    const finish = async (f: FollowUpRow, status: 'DONE' | 'CANCELED' | 'OPEN') => {
        let outcome: string | undefined;
        if (status === 'DONE') {
            const v = await prompt({ title: 'Mark as done', label: 'What happened? (optional)', placeholder: 'e.g. Called, will order 12 ml next week', confirmText: 'Done' });
            if (v === null) return;
            outcome = v.trim() || undefined;
        }
        try {
            await update({ id: f.id, status, outcome }).unwrap();
            toast.success(status === 'OPEN' ? 'Opened again' : status === 'DONE' ? 'Marked done' : 'Cancelled');
        } catch (e) {
            toast.error(apiErrorMessage(e, 'Could not save'));
        }
    };

    const rows = data?.data ?? [];
    const today = new Date();
    return (
        <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-200/85 bg-white p-2.5 shadow-2xs">
                <div className="flex gap-1.5">
                    {SCOPES.map((x) => (
                        <button
                            key={x.id}
                            onClick={() => setScope(x.id)}
                            className={cn('h-7 rounded-md border px-2.5 text-[11px] font-semibold', s === x.id ? 'border-gray-800 bg-gray-800 text-white' : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50')}
                        >
                            {x.label}{x.id === 'due' && data?.dueCount ? ` (${data.dueCount})` : ''}
                        </button>
                    ))}
                </div>
                <p className="text-[11px] text-gray-500">Add a follow-up from any customer&apos;s page.</p>
            </div>

            <div className="overflow-hidden rounded-xl border border-gray-200/85 bg-white shadow-2xs">
                {isLoading ? (
                    <div className="space-y-2 p-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
                ) : !rows.length ? (
                    <div className="py-10 text-center text-gray-500">{s === 'due' ? 'Nothing due. Good work.' : 'Nothing here.'}</div>
                ) : (
                    <ul className="divide-y divide-gray-100">
                        {rows.map((f) => {
                            const late = f.status === 'OPEN' && new Date(f.dueAt) < new Date(today.toDateString());
                            return (
                                <li key={f.id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between">
                                    <div className="min-w-0 space-y-0.5">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <span className={cn('text-[11px] font-semibold', late ? 'text-rose-700' : 'text-gray-600')}>
                                                {s === 'done' ? `${f.status === 'DONE' ? 'Done' : 'Cancelled'} ${fmtDate(f.doneAt)}${f.doneByName ? ` by ${f.doneByName}` : ''}` : `${late ? 'Late · ' : ''}${fmtDate(f.dueAt)}`}
                                            </span>
                                            {f.customer && (
                                                <>
                                                    <Link href={`/customer-list/${f.customer.id}`} className="text-xs font-bold text-gray-900 hover:underline">{f.customer.name || 'No name'}</Link>
                                                    <StageChip stage={f.customer.stage} label={f.customer.stageLabel} />
                                                    {f.customer.vip && f.customer.stage !== 'VIP' && <span className="rounded bg-amber-100 px-1 text-[10px] font-bold text-amber-800">VIP</span>}
                                                </>
                                            )}
                                        </div>
                                        <p className="text-xs text-gray-800">{f.reason}</p>
                                        {f.outcome && <p className="text-[11px] text-gray-500">Result: {f.outcome}</p>}
                                        <p className="text-[10px] text-gray-400">Set by {f.byName || 'staff'}</p>
                                    </div>
                                    <div className="flex shrink-0 flex-wrap gap-1.5">
                                        {f.customer?.phone && f.status === 'OPEN' && (
                                            <>
                                                <a href={`tel:${f.customer.phone}`} className="inline-flex h-8 items-center rounded-md border border-gray-300 px-2.5 text-xs font-semibold text-gray-700 hover:bg-gray-50">Call</a>
                                                <a href={waLink(f.customer.phone)} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center rounded-md border border-gray-300 px-2.5 text-xs font-semibold text-gray-700 hover:bg-gray-50">WhatsApp</a>
                                            </>
                                        )}
                                        {f.status === 'OPEN' ? (
                                            <>
                                                <Button size="sm" className="h-8 bg-emerald-700 text-xs hover:bg-emerald-800" disabled={saving} onClick={() => finish(f, 'DONE')}>Done</Button>
                                                <Button size="sm" variant="ghost" className="h-8 text-xs text-gray-600" disabled={saving} onClick={() => finish(f, 'CANCELED')}>Cancel</Button>
                                            </>
                                        ) : (
                                            <Button size="sm" variant="outline" className="h-8 text-xs" disabled={saving} onClick={() => finish(f, 'OPEN')}>Open again</Button>
                                        )}
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>
        </div>
    );
}
