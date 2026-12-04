'use client';

import { Suspense, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { FlaskConical, HelpCircle, Search, ShieldCheck, XCircle } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import Thumb from '@/components/admin/Thumb';
import { cn } from '@/lib/utils';
import { useGetScentReviewsQuery } from '@/redux/store/api/scentReview/scentReviewApi';
import type { ReviewRow, ReviewStatus } from '@/types/scentReview.types';
import { ReviewDetail } from './_components/ReviewDetail';
import { CONFIDENCE, Pill, STATUS } from './_components/shared';

/**
 * Scent review: every product's scent facts (accords, notes, seasons, who it is for), researched
 * from the original perfume and other shops, checked and approved one by one by the owner.
 * Approving writes the product; nothing changes on the shop before that.
 */
const TABS: (ReviewStatus | 'ALL')[] = ['PENDING', 'NEEDS_WORK', 'APPROVED', 'REJECTED', 'ALL'];

function Row({ r, active, onOpen }: { r: ReviewRow; active: boolean; onOpen: () => void }) {
  const conf = CONFIDENCE[r.confidence];
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn('flex w-full items-center gap-2.5 border-b border-gray-100 px-3 py-2 text-left hover:bg-gray-50', active && 'bg-emerald-50 hover:bg-emerald-50')}
    >
      {r.image ? <Thumb src={r.image} alt={r.name} size={40} className="shrink-0 rounded-md" /> : <div className="h-10 w-10 shrink-0 rounded-md bg-gray-100" />}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-sm font-semibold text-gray-900">{r.name}</span>
          {!r.published && <span className="text-[10px] text-gray-400">hidden</span>}
        </div>
        <p className="truncate text-[11px] text-gray-500">{r.inspiredBy ? `≈ ${r.inspiredBy}` : r.category}</p>
        <div className="mt-1 flex flex-wrap gap-1">
          <Pill className={conf.cls}>{conf.label}</Pill>
          {r.wrongCount > 0 && <Pill className="border-rose-200 bg-rose-50 text-rose-800"><XCircle className="h-3 w-3" />{r.wrongCount} wrong now</Pill>}
          {r.questionCount > 0 && <Pill className="border-violet-200 bg-violet-50 text-violet-800"><HelpCircle className="h-3 w-3" />{r.questionCount}</Pill>}
          {r.status !== 'PENDING' && <Pill className={STATUS[r.status].cls}>{STATUS[r.status].label}</Pill>}
        </div>
      </div>
      <span className="text-[11px] tabular-nums text-gray-400" title="Sold">{r.salesCount}</span>
    </button>
  );
}

function ScentReviewPage() {
  const { data, isLoading, isError, refetch } = useGetScentReviewsQuery();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const openId = params.get('id');
  const [tab, setTab] = useState<ReviewStatus | 'ALL'>('PENDING');
  const [search, setSearch] = useState('');
  const [onlyWrong, setOnlyWrong] = useState(false);

  const rows = useMemo(() => {
    const t = search.trim().toLowerCase();
    return (data?.rows ?? []).filter((r) => (tab === 'ALL' || r.status === tab)
      && (!onlyWrong || r.wrongCount > 0)
      && (!t || r.name.toLowerCase().includes(t) || (r.inspiredBy ?? '').toLowerCase().includes(t)));
  }, [data, tab, search, onlyWrong]);

  const open = (id: string | null) => router.replace(id ? `${pathname}?id=${id}` : pathname, { scroll: false });

  if (isLoading) return <div className="space-y-3 p-4"><Skeleton className="h-16 w-full" /><Skeleton className="h-96 w-full" /></div>;
  if (isError || !data) {
    return (
      <div className="p-10 text-center">
        <p className="text-sm font-semibold">The scent review list could not be loaded.</p>
        <Button className="mt-3" variant="outline" onClick={() => refetch()}>Try again</Button>
      </div>
    );
  }

  const approved = data.counts.APPROVED ?? 0;
  const pct = data.total ? Math.round((approved / data.total) * 100) : 0;

  return (
    <div className="min-h-[calc(100vh-60px)] w-full space-y-3 bg-gray-50/50 px-3 py-2.5 sm:px-4">
      <div className="flex flex-col gap-2 rounded-xl border border-gray-200/80 bg-white px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <div className="rounded-lg border border-emerald-100 bg-emerald-50 p-1.5 text-emerald-700"><FlaskConical className="h-4 w-4" /></div>
          <div>
            <h1 className="text-base font-bold text-gray-900">Scent review</h1>
            <p className="text-xs text-gray-500">Researched scent facts for every product. Check each one, fix what is wrong, approve. Nothing changes on the shop until you approve.</p>
          </div>
        </div>
        <div className="min-w-[180px]">
          <div className="flex items-center justify-between text-xs text-gray-600">
            <span className="flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />{approved} of {data.total} approved</span>
            <span>{pct}%</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-gray-200"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} /></div>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-[340px_minmax(0,1fr)]">
        <aside className={cn('overflow-hidden rounded-xl border border-gray-200 bg-white lg:sticky lg:top-3 lg:block lg:max-h-[calc(100vh-110px)] lg:overflow-y-auto', openId && 'hidden')}>
          <div className="space-y-2 border-b border-gray-100 p-2.5">
            <div className="flex flex-wrap gap-1">
              {TABS.map((t) => (
                <button
                  key={t} type="button" onClick={() => setTab(t)}
                  className={cn('rounded-full border px-2.5 py-1 text-xs font-medium', tab === t ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 bg-white text-gray-700')}
                >
                  {t === 'ALL' ? `All ${data.total}` : `${STATUS[t].label} ${data.counts[t] ?? 0}`}
                </button>
              ))}
            </div>
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-400" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Product or original perfume" className="h-9 w-full rounded-md border border-gray-300 pl-8 pr-2 text-sm" />
            </div>
            <label className="flex items-center gap-1.5 text-xs text-gray-700">
              <input type="checkbox" className="accent-rose-600" checked={onlyWrong} onChange={(e) => setOnlyWrong(e.target.checked)} /> Only products showing wrong facts now
            </label>
          </div>
          {rows.length ? rows.map((r) => <Row key={r.id} r={r} active={r.id === openId} onOpen={() => open(r.id)} />) : <p className="p-6 text-center text-xs text-gray-500">Nothing here.</p>}
        </aside>

        <main className={cn(!openId && 'hidden lg:block')}>
          {openId ? <ReviewDetail id={openId} onBack={() => open(null)} /> : (
            <div className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center text-sm text-gray-500">Choose a product on the left. Best sellers are at the top.</div>
          )}
        </main>
      </div>
    </div>
  );
}

export default function Page() {
  return <Suspense fallback={<Skeleton className="m-4 h-96" />}><ScentReviewPage /></Suspense>;
}
