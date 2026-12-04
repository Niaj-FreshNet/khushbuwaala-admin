'use client';

// One product in the AI Product Studio: the research, then check and create.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowLeft, CheckCircle2, ExternalLink, Loader2, RefreshCw, RotateCcw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useConfirm } from '@/components/admin/ConfirmProvider';
import { apiErrorMessage } from '@/lib/apiError';
import { useGetStudioDraftQuery, useUpdateStudioDraftMutation } from '@/redux/store/api/productStudio/productStudioApi';
import { Box, Pill } from '../../../scent-review/_components/shared';
import { CreateForm } from '../_components/CreateForm';
import { DuplicateWarning, ResearchPanel } from '../_components/ResearchPanel';

const SHOP = 'https://khushbuwaala.com';

export default function StudioDraftPage() {
  const { id } = useParams<{ id: string }>();
  const confirm = useConfirm();
  const [poll, setPoll] = useState(0);
  const { data, isLoading, isError, refetch } = useGetStudioDraftQuery(id, { pollingInterval: poll });
  const [update, { isLoading: updating }] = useUpdateStudioDraftMutation();
  const status = data?.draft.status;
  useEffect(() => setPoll(status === 'QUEUED' || status === 'RESEARCHING' ? 10000 : 0), [status]);

  const [hint, setHint] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  if (isLoading) return <p className="flex items-center gap-2 p-6 text-sm text-gray-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>;
  if (isError || !data) {
    return (
      <div className="space-y-2 p-6 text-sm">
        <p className="text-rose-700">This draft could not be loaded.</p>
        <Button size="sm" variant="outline" onClick={() => refetch()}>Try again</Button>
      </div>
    );
  }
  const d = data.draft;
  const r = d.research;

  const act = async (action: 'discard' | 'restore' | 'research') => {
    if (action === 'discard' && !(await confirm({ title: 'Discard this draft?', description: 'Nothing is deleted from the shop. You can restore it from the Discarded tab.', confirmText: 'Discard' }))) return;
    if (action === 'research' && r && !(await confirm({ title: 'Research it again?', description: 'The current research is replaced (your saved edits stay). It costs about $0.10–0.30.', confirmText: 'Research again' }))) return;
    try {
      await update({ id, action, ...(hint !== null ? { hint } : {}), ...(note !== null ? { note } : {}) }).unwrap();
      toast.success(action === 'discard' ? 'Discarded' : action === 'restore' ? 'Restored' : 'Queued. The AI starts within a minute.');
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not do that.'));
    }
  };

  const working = d.status === 'QUEUED' || d.status === 'RESEARCHING';
  return (
    <div className="w-full space-y-3">
      <div className="flex flex-col gap-2 rounded-xl border border-gray-200 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <Link href="/products/studio" className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700"><ArrowLeft className="h-3.5 w-3.5" /> AI Product Studio</Link>
          <h1 className="text-base font-bold text-gray-900 break-words">{d.name}</h1>
          <p className="text-[11px] text-gray-500">Added by {d.createdBy ?? 'staff'}{d.costUsd ? ` · AI cost $${d.costUsd.toFixed(2)}` : ''}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {d.status !== 'CREATED' && d.status !== 'DISCARDED' && !working && (
            <Button type="button" size="sm" variant="outline" className="h-8 text-xs" disabled={updating} onClick={() => act('research')}><RefreshCw className="mr-1 h-3.5 w-3.5" /> Research again</Button>
          )}
          {d.status === 'DISCARDED' ? (
            <Button type="button" size="sm" variant="outline" className="h-8 text-xs" disabled={updating} onClick={() => act('restore')}><RotateCcw className="mr-1 h-3.5 w-3.5" /> Restore</Button>
          ) : d.status !== 'CREATED' && !working ? (
            <Button type="button" size="sm" variant="outline" className="h-8 text-xs text-rose-700" disabled={updating} onClick={() => act('discard')}><Trash2 className="mr-1 h-3.5 w-3.5" /> Discard</Button>
          ) : null}
        </div>
      </div>

      {d.status !== 'CREATED' && !working && (
        <Box title="Help the AI (used on the next research)">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="text-xs font-semibold text-gray-700">What it is / original perfume / maker</span>
              <Input value={hint ?? d.hint ?? ''} onChange={(e) => setHint(e.target.value)} maxLength={160} placeholder="e.g. Rasasi Hawas Ice" className="h-9 border-gray-300" />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-semibold text-gray-700">Note about our product</span>
              <Input value={note ?? d.note ?? ''} onChange={(e) => setNote(e.target.value)} maxLength={600} placeholder="e.g. our oil is sweeter, sold as 3/6/12 ml" className="h-9 border-gray-300" />
            </label>
          </div>
        </Box>
      )}

      {working && (
        <div className="flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900">
          <Loader2 className="h-5 w-5 animate-spin" />
          {d.status === 'RESEARCHING' ? 'The AI is researching this product on the web (usually under a minute)…' : 'Waiting its turn. Products are researched one at a time.'}
        </div>
      )}
      {d.status === 'FAILED' && <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{d.error ?? 'The research failed.'} Add a hint above and press Research again.</p>}

      {d.status === 'CREATED' && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <p className="flex items-center gap-1.5 font-bold"><CheckCircle2 className="h-4 w-4" /> Product created</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {d.productId && <Button size="sm" variant="outline" asChild className="h-8 text-xs"><Link href={`/products/${d.productId}`}>Open the product</Link></Button>}
            {d.reviewId && <Button size="sm" variant="outline" asChild className="h-8 text-xs"><Link href={`/scent-review?id=${d.reviewId}`}>Its scent review</Link></Button>}
            {data.product?.published && <a className="inline-flex items-center gap-1 text-xs font-semibold underline" href={`${SHOP}/product/${data.product.slug}`} target="_blank" rel="noopener noreferrer">See it on the shop <ExternalLink className="h-3 w-3" /></a>}
            {data.product && !data.product.published && <Pill className="border-gray-200 bg-white text-gray-600">Hidden</Pill>}
          </div>
        </div>
      )}

      {r && (
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="order-2 min-w-0 space-y-3 xl:order-1">
            {d.status === 'READY' ? <CreateForm key={d.updatedAt} detail={data} /> : null}
          </div>
          <aside className="order-1 min-w-0 space-y-3 xl:order-2">
            {d.status !== 'CREATED' && <DuplicateWarning duplicates={data.duplicates} />}
            <ResearchPanel r={r} />
          </aside>
        </div>
      )}
    </div>
  );
}
