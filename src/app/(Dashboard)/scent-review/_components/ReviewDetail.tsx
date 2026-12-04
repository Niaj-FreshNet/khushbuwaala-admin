'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { AlertTriangle, ArrowLeft, CheckCircle2, ExternalLink, HelpCircle, Info, RotateCcw, Save, ShieldCheck, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useConfirm } from '@/components/admin/ConfirmProvider';
import Thumb from '@/components/admin/Thumb';
import { apiErrorMessage } from '@/lib/apiError';
import { cn } from '@/lib/utils';
import { useAuth } from '@/redux/store/hooks/useAuth';
import {
  useApproveScentReviewMutation, useGetScentReviewQuery, useUndoScentReviewMutation, useUpdateScentReviewMutation,
} from '@/redux/store/api/scentReview/scentReviewApi';
import type { ReviewDetail as Detail, ScentDecision } from '@/types/scentReview.types';
import { DecisionEditor } from './DecisionEditor';
import { AccordBars, Box, CONFIDENCE, KIND, Pill, STATUS, safeUrl, startDecision } from './shared';

const SHOP = 'https://khushbuwaala.com';

const FLAG = {
  WRONG: { icon: XCircle, cls: 'border-rose-200 bg-rose-50 text-rose-900', label: 'Wrong now' },
  UNSURE: { icon: HelpCircle, cls: 'border-amber-200 bg-amber-50 text-amber-900', label: 'Not sure' },
  CHECK: { icon: Info, cls: 'border-sky-200 bg-sky-50 text-sky-900', label: 'Please check' },
} as const;

function NowOnSite({ product }: { product: NonNullable<Detail['product']> }) {
  const n = product.perfumeNotes;
  const row = (label: string, value: string) => (
    <div className="grid grid-cols-[92px_1fr] gap-2 py-1 text-xs">
      <span className="text-gray-500">{label}</span>
      <span className="text-gray-800">{value || '—'}</span>
    </div>
  );
  return (
    <div className="divide-y divide-gray-100">
      {row('Accords', product.accords.join(', '))}
      {row('Top', n?.top.join(', ') ?? '')}
      {row('Middle', n?.middle.join(', ') ?? '')}
      {row('Base', n?.base.join(', ') ?? '')}
      {row('Best for', product.bestFor.join(', '))}
      {row('For', product.gender ?? '')}
      {row('Performance', [product.longevity, product.projection, product.sillage].filter(Boolean).join(' · '))}
      {row('Description', product.description.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 220) + (product.description.length > 220 ? '…' : ''))}
    </div>
  );
}

function Research({ detail }: { detail: Detail }) {
  const p = detail.review.proposal;
  const conf = CONFIDENCE[detail.review.confidence];
  return (
    <div className="space-y-3">
      <Box title="What research found" right={<Pill className={conf.cls} title={conf.hint}>{conf.label}</Pill>}>
        {p.summary && <p className="whitespace-pre-line text-sm leading-relaxed text-gray-800">{p.summary}</p>}
        {!!p.flags?.length && (
          <ul className="mt-3 space-y-1.5">
            {p.flags.map((f, i) => {
              const F = FLAG[f.level] ?? FLAG.CHECK;
              return (
                <li key={i} className={cn('flex gap-2 rounded-lg border px-2.5 py-1.5 text-xs', F.cls)}>
                  <F.icon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span><b>{F.label}:</b> {f.text}</span>
                </li>
              );
            })}
          </ul>
        )}
        {!!p.questions?.length && (
          <div className="mt-3 rounded-lg border border-violet-200 bg-violet-50 px-3 py-2">
            <p className="text-xs font-bold text-violet-900">Questions only you can answer</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-violet-900">{p.questions.map((q, i) => <li key={i}>{q}</li>)}</ul>
          </div>
        )}
        {p.performanceNote && <p className="mt-3 text-xs text-gray-600"><b>Performance:</b> {p.performanceNote}</p>}
      </Box>

      {!!p.candidates?.length && (
        <Box title="Possible originals">
          <ul className="space-y-1 text-xs">
            {p.candidates.map((c, i) => (
              <li key={i}>
                {safeUrl(c.url) ? <a className="font-semibold text-emerald-700 underline" href={safeUrl(c.url)} target="_blank" rel="noopener noreferrer nofollow">{c.label}</a> : <b>{c.label}</b>}
                {c.why && <span className="text-gray-600"> — {c.why}</span>}
              </li>
            ))}
          </ul>
        </Box>
      )}

      <Box title="Sources">
        {p.sources?.length ? (
          <ul className="space-y-1 text-xs">
            {p.sources.map((s, i) => (
              <li key={i} className="flex gap-1.5">
                <ExternalLink className="mt-0.5 h-3 w-3 shrink-0 text-gray-400" />
                <span>
                  {safeUrl(s.url) ? <a className="font-medium text-emerald-700 underline" href={safeUrl(s.url)} target="_blank" rel="noopener noreferrer nofollow">{s.label}</a> : <b>{s.label}</b>}
                  {s.what && <span className="text-gray-600"> — {s.what}</span>}
                </span>
              </li>
            ))}
          </ul>
        ) : <p className="text-xs text-gray-500">No public source found.</p>}
      </Box>
    </div>
  );
}

export function ReviewDetail({ id, onBack }: { id: string; onBack: () => void }) {
  const { data, isLoading, isError, refetch } = useGetScentReviewQuery(id);
  const { user } = useAuth();
  const isSuper = user?.role === 'SUPER_ADMIN';
  const confirm = useConfirm();
  const [update, { isLoading: saving }] = useUpdateScentReviewMutation();
  const [approve, { isLoading: approving }] = useApproveScentReviewMutation();
  const [undo, { isLoading: undoing }] = useUndoScentReviewMutation();
  const [decision, setDecision] = useState<ScentDecision | null>(null);
  const [note, setNote] = useState('');
  const [dirty, setDirty] = useState(false);

  // Fill the editor once per review (never over the owner's typing).
  useEffect(() => {
    if (!data) return;
    setDecision(startDecision(data.review.proposal, data.review.draft, data.product?.gender ?? null));
    setNote(data.review.ownerNote ?? '');
    setDirty(false);
  }, [data?.review.id, data?.review.status]); // eslint-disable-line react-hooks/exhaustive-deps

  if (isLoading) return <div className="space-y-3 p-3"><Skeleton className="h-24 w-full" /><Skeleton className="h-64 w-full" /></div>;
  if (isError || !data || !decision) {
    return (
      <div className="p-6 text-center">
        <p className="text-sm font-semibold">This review could not be loaded.</p>
        <Button className="mt-3" variant="outline" onClick={() => refetch()}>Try again</Button>
      </div>
    );
  }

  const { review, product, vocab } = data;
  const approved = review.status === 'APPROVED';
  const readOnly = approved || review.status === 'REJECTED';

  const run = async (fn: () => Promise<unknown>, ok: string, fail: string) => {
    try { await fn(); toast.success(ok); setDirty(false); } catch (e) { toast.error(apiErrorMessage(e, fail)); }
  };
  const saveDraft = () => run(() => update({ id, draft: decision, ownerNote: note }).unwrap(), 'Saved. Nothing on the shop changed yet.', 'Could not save');
  const setStatus = async (status: 'NEEDS_WORK' | 'REJECTED' | 'PENDING') => {
    if (status === 'REJECTED' && !(await confirm({ title: 'Reject this research?', description: 'The product keeps what it shows now. You can reopen it later.', confirmText: 'Reject' }))) return;
    await run(() => update({ id, status, ownerNote: note, ...(readOnly ? {} : { draft: decision }) }).unwrap(), status === 'NEEDS_WORK' ? 'Sent back for more research' : status === 'REJECTED' ? 'Rejected' : 'Reopened', 'Could not change it');
  };
  const doApprove = async () => {
    const ok = await confirm({
      title: `Approve ${product?.name ?? 'this product'}?`,
      description: (
        <span className="block space-y-1 text-sm">
          <span className="block">This writes the accords, notes, &quot;best for&quot; and who it is for to the live product{decision.performance ? ', and the performance you tested' : ''}. The shop search uses them within a minute.</span>
          <span className="block">{decision.ownOilMatches ? 'It will count as verified by Khushbuwaala.' : 'It will NOT count as verified, because you did not tick that you smelled our oil.'}</span>
          <span className="block text-gray-500">You can undo it later; the old values are kept.</span>
        </span>
      ),
      confirmText: 'Approve',
    });
    if (!ok) return;
    if (note !== (review.ownerNote ?? '')) await update({ id, ownerNote: note }).unwrap().catch(() => undefined);
    await run(() => approve({ id, decision }).unwrap(), 'Approved and saved to the product', 'Could not approve');
  };
  const doUndo = async () => {
    if (!(await confirm({ title: 'Undo this approval?', description: 'The product gets back exactly the scent details it had before.', confirmText: 'Undo', danger: true }))) return;
    await run(() => undo(id).unwrap(), 'Undone: the old values are back', 'Could not undo');
  };
  const change = (d: ScentDecision) => { setDecision(d); setDirty(true); };
  const st = STATUS[review.status];

  return (
    <div className="@container space-y-3 pb-24">
      <div className="flex items-start gap-3 rounded-xl border border-gray-200 bg-white p-3">
        <button type="button" onClick={onBack} className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100 lg:hidden" aria-label="Back to the list"><ArrowLeft className="h-4 w-4" /></button>
        {product?.primaryImage && <Thumb src={product.primaryImage} alt={product.name} size={56} className="shrink-0 rounded-lg" />}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h2 className="text-base font-bold text-gray-900">{product?.name ?? 'Deleted product'}</h2>
            <Pill className={st.cls}>{st.label}</Pill>
            {approved && (product?.scentProfile as { verified?: boolean } | null)?.verified && <Pill className="border-emerald-300 bg-emerald-600 text-white"><ShieldCheck className="h-3 w-3" /> Verified</Pill>}
          </div>
          <p className="mt-0.5 text-xs text-gray-500">
            {product?.category?.categoryName} · {review.proposal.identity?.kind ? KIND[review.proposal.identity.kind] : 'Kind unknown'}
            {product?.supplier ? ` · supplier: ${product.supplier}` : ''} · sold {product?.salesCount ?? 0}
          </p>
          {product?.slug && <a className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-emerald-700 underline" href={`${SHOP}/product/${product.slug}`} target="_blank" rel="noopener noreferrer">See it on the shop <ExternalLink className="h-3 w-3" /></a>}
        </div>
      </div>

      {approved && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4" /> Approved by {review.approvedBy} on {review.approvedAt ? new Date(review.approvedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Dhaka' }) : ''}</span>
          {isSuper && <Button size="sm" variant="outline" disabled={undoing} onClick={doUndo}><RotateCcw className="mr-1 h-3.5 w-3.5" /> Undo</Button>}
        </div>
      )}

      <div className="grid gap-3 @4xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Research detail={data} />
        <div className="space-y-3">
          <Box title="Now on the site (before)">{product ? <NowOnSite product={product} /> : <p className="text-xs">The product was deleted.</p>}</Box>
          <Box title={approved ? 'Approved accords' : 'Proposed accords'}><AccordBars accords={decision.accords} vocab={vocab} /></Box>
        </div>
      </div>

      <DecisionEditor key={`${review.id}-${review.status}`} value={decision} onChange={change} vocab={vocab} readOnly={readOnly} />

      <Box title="Your note">
        <textarea
          rows={3} value={note} onChange={(e) => { setNote(e.target.value); setDirty(true); }}
          placeholder="Anything to remember: what you smelled, which supplier batch, what to research again…"
          className="w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-sm"
        />
      </Box>

      {!!review.history.length && (
        <details className="rounded-xl border border-gray-200 bg-white p-3 text-xs">
          <summary className="cursor-pointer font-semibold text-gray-700">History ({review.history.length})</summary>
          <ul className="mt-2 space-y-0.5 text-gray-600">
            {[...review.history].reverse().map((h, i) => (
              <li key={i}>{new Date(h.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Dhaka' })} · {h.by}: {h.what}</li>
            ))}
          </ul>
        </details>
      )}

      <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center justify-end gap-2 rounded-xl border border-gray-200 bg-white/95 px-3 py-2 shadow-lg backdrop-blur">
        {dirty && <span className="mr-auto flex items-center gap-1 text-xs text-amber-700"><AlertTriangle className="h-3.5 w-3.5" /> Not saved</span>}
        {!readOnly && <Button variant="outline" size="sm" disabled={saving} onClick={saveDraft}><Save className="mr-1 h-3.5 w-3.5" /> Save</Button>}
        {!readOnly && review.status !== 'NEEDS_WORK' && <Button variant="outline" size="sm" disabled={saving} onClick={() => setStatus('NEEDS_WORK')}>Needs more research</Button>}
        {!readOnly && <Button variant="outline" size="sm" disabled={saving} onClick={() => setStatus('REJECTED')}>Reject</Button>}
        {review.status === 'REJECTED' && <Button variant="outline" size="sm" disabled={saving} onClick={() => setStatus('PENDING')}>Reopen</Button>}
        {readOnly && !approved && note !== (review.ownerNote ?? '') && <Button variant="outline" size="sm" onClick={() => run(() => update({ id, ownerNote: note }).unwrap(), 'Note saved', 'Could not save')}>Save note</Button>}
        {approved && note !== (review.ownerNote ?? '') && <Button variant="outline" size="sm" onClick={() => run(() => update({ id, ownerNote: note }).unwrap(), 'Note saved', 'Could not save')}>Save note</Button>}
        {!readOnly && (isSuper
          ? <Button size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700" disabled={approving} onClick={doApprove}><CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Approve</Button>
          : <span className="text-xs text-gray-500">Only the Super Admin can approve.</span>)}
      </div>
    </div>
  );
}
