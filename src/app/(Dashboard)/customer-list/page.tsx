'use client';

import { useUrlParam } from '@/lib/useUrlParam';
import CustomersTab from './_components/CustomersTab';
import FollowUpsTab from './_components/FollowUpsTab';
import { useGetFollowUpsQuery } from '@/redux/store/api/customers/customersApi';
import { cn } from '@/lib/utils';

// Customers: one record per person (by mobile number), built from every website order, showroom
// sale, manual sale and shop account. Plan: KHUSHBUWAALA_CUSTOMER_JOURNEY_PLAN.md, Phase 1.
export default function CustomersPage() {
    const [tab, setTab] = useUrlParam<string>('tab', 'customers');
    const { data: due } = useGetFollowUpsQuery('due', { pollingInterval: 5 * 60_000 });
    const dueCount = due?.dueCount ?? 0;

    return (
        <div className="w-full min-h-[calc(100vh-60px)] bg-gray-50/50 px-3 sm:px-4 py-2.5 flex flex-col gap-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-white px-3.5 py-2.5 rounded-xl border border-gray-200/85 shadow-2xs">
                <div>
                    <h1 className="text-sm font-bold text-gray-900 leading-tight">Customers</h1>
                    <p className="text-[11px] text-gray-500">Every buyer as one person: website, showroom and manual sales together, found by mobile number.</p>
                </div>
                <div className="flex rounded-lg border border-gray-200 bg-gray-50 p-0.5" role="tablist">
                    {[
                        { id: 'customers', label: 'Customers' },
                        { id: 'follow-ups', label: `Follow-ups${dueCount ? ` (${dueCount} due)` : ''}` },
                    ].map((t) => (
                        <button
                            key={t.id}
                            role="tab"
                            aria-selected={tab === t.id}
                            onClick={() => setTab(t.id)}
                            className={cn(
                                'h-7 rounded-md px-3 text-xs font-semibold transition',
                                tab === t.id ? 'bg-white text-gray-900 shadow-2xs border border-gray-200' : 'text-gray-500 hover:text-gray-800',
                                t.id === 'follow-ups' && dueCount > 0 && tab !== t.id && 'text-orange-700',
                            )}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>
            </div>

            {tab === 'follow-ups' ? <FollowUpsTab /> : <CustomersTab />}
        </div>
    );
}
