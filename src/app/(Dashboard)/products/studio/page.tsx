'use client';

// AI Product Studio: staff add product names (typed, or read from another shop's page); the AI
// researches each one in the background; staff open a researched one, check it, add photo and
// prices, and create the product. Nothing reaches the shop before that.
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowRight, CheckCircle2, Globe, Loader2, PenLine, Plus, RefreshCw, Search, Sparkles, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { apiErrorMessage } from '@/lib/apiError';
import { useGetAllCategoriesAdminQuery } from '@/redux/store/api/category/categoryApi';
import { useGetStudioDraftsQuery, useImportStudioPageMutation, useQueueStudioNamesMutation } from '@/redux/store/api/productStudio/productStudioApi';
import type { Category } from '@/types/category.types';
import type { DraftRow, DraftStatus, PageImport } from '@/types/productStudio.types';
import { CONFIDENCE, Pill } from '../../scent-review/_components/shared';

type Tab = 'READY' | 'WORKING' | 'FAILED' | 'CREATED' | 'DISCARDED';
const TABS: { key: Tab; label: string; statuses: DraftStatus[] }[] = [
  { key: 'READY', label: 'Ready to check', statuses: ['READY'] },
  { key: 'WORKING', label: 'Researching', statuses: ['QUEUED', 'RESEARCHING'] },
  { key: 'FAILED', label: 'Problems', statuses: ['FAILED'] },
  { key: 'CREATED', label: 'Created', statuses: ['CREATED'] },
  { key: 'DISCARDED', label: 'Discarded', statuses: ['DISCARDED'] },
];

const STATUS_PILL: Record<DraftStatus, { label: string; cls: string }> = {
  QUEUED: { label: 'Waiting', cls: 'bg-gray-50 text-gray-700 border-gray-200' },
  RESEARCHING: { label: 'AI researching…', cls: 'bg-sky-50 text-sky-800 border-sky-200' },
  READY: { label: 'Ready to check', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  FAILED: { label: 'Problem', cls: 'bg-rose-50 text-rose-800 border-rose-200' },
  CREATED: { label: 'Created', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  DISCARDED: { label: 'Discarded', cls: 'bg-gray-50 text-gray-500 border-gray-200' },
};

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const parseLines = (text: string) => {
  const seen = new Set<string>();
  const out: { name: string; hint: string | null; note: string | null }[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim().replace(/^([-*•]|\d{1,3}[.)])\s+/, '');
    if (!line) continue;
    const [n, h, ...rest] = line.split('|').map((x) => x.trim());
    if (!n || n.length < 2 || seen.has(n.toLowerCase())) continue;
    seen.add(n.toLowerCase());
    out.push({ name: n.slice(0, 120), hint: h ? h.slice(0, 160) : null, note: rest.join(' | ').slice(0, 600) || null });
  }
  return out;
};

function HowItWorks() {
  const steps = [
    ['1', 'Add names', 'Type them, or read them from another shop’s page.'],
    ['2', 'AI researches', 'About 1–3 minutes each, on the web. Only pages it really opened count as sources.'],
    ['3', 'You check & create', 'Fix anything, add the photo and prices, then create. Scent facts wait for the owner’s approval.'],
  ];
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
      {steps.map(([n, t, d]) => (
        <div key={n} className="flex gap-2 rounded-lg border border-gray-200 bg-white p-2.5">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white">{n}</span>
          <div className="min-w-0">
            <p className="text-xs font-bold text-gray-900">{t}</p>
            <p className="text-[11px] leading-snug text-gray-500">{d}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function AddNames({ categories }: { categories: Category[] }) {
  const [mode, setMode] = useState<'type' | 'page'>('type');
  const [text, setText] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [url, setUrl] = useState('');
  const [page, setPage] = useState<PageImport | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [queue, { isLoading: queueing }] = useQueueStudioNamesMutation();
  const [importPage, { isLoading: reading }] = useImportStudioPageMutation();
  const items = useMemo(() => parseLines(text), [text]);

  const send = async (list: { name: string; hint?: string | null; note?: string | null }[], source: string | null) => {
    if (!list.length) return;
    if (list.length > 60) { toast.error('At most 60 names at a time.'); return; }
    try {
      const res = await queue({ items: list, categoryId: categoryId || null, source }).unwrap();
      const dupes = res.added.filter((a) => a.lookAlikes.length);
      toast.success(`${res.added.length} added. The AI researches them one by one (about 1–3 minutes each).`, {
        description: [
          res.skipped.length ? `${res.skipped.length} skipped (already in the studio).` : '',
          dupes.length ? `${dupes.length} look like products we already have: check them before creating.` : '',
        ].filter(Boolean).join(' ') || undefined,
      });
      if (source === null) setText('');
      else { setPage(null); setPicked(new Set()); }
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not add the names.'));
    }
  };

  const read = async () => {
    try {
      const res = await importPage({ url: url.trim() }).unwrap();
      setPage(res);
      setPicked(new Set(res.names.filter((n) => !n.weHave && !n.inStudio).map((n) => n.name)));
      if (!res.names.length) toast.message('No product names found on that page.', { description: res.note || undefined });
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not read that page.'));
    }
  };

  const select = 'h-9 rounded-md border border-gray-300 bg-white px-2 text-sm';
  return (
    <section className="space-y-3 rounded-xl border border-emerald-200 bg-white p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-sm font-bold text-gray-900"><Plus className="h-4 w-4 text-emerald-600" /> Add products to research</h2>
        <div className="flex rounded-lg border border-gray-200 p-0.5 text-xs font-semibold">
          {([['type', 'Type names', PenLine], ['page', 'From a shop page', Globe]] as const).map(([k, label, Icon]) => (
            <button key={k} type="button" onClick={() => setMode(k)} className={cn('flex items-center gap-1 rounded-md px-2.5 py-1.5', mode === k ? 'bg-emerald-600 text-white' : 'text-gray-600 hover:bg-gray-50')}>
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="studio-cat" className="text-xs font-semibold text-gray-700">Category</label>
        <select id="studio-cat" className={select} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          <option value="">Let the AI suggest one</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.categoryName}</option>)}
        </select>
        <span className="text-[11px] text-gray-500">Used for every name in this batch.</span>
      </div>

      {mode === 'type' ? (
        <div className="space-y-2">
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={6}
            placeholder={'One product per line. Add what it is after a | if you know it:\nHawas Ice | Rasasi Hawas Ice\nShaghaf Oud Abyad | Swiss Arabian\nRose Taifi | natural rose attar | our oil smells of fresh roses, light'}
            className="border-gray-300 font-mono text-sm"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-gray-500">
              {items.length ? `${items.length} product${items.length === 1 ? '' : 's'}` : 'Tip: the more you tell the AI (original perfume, maker, how our oil smells), the better the research.'}
            </p>
            <Button type="button" size="sm" disabled={!items.length || queueing} onClick={() => send(items, null)} className="h-9 bg-emerald-700 text-xs font-bold text-white hover:bg-emerald-800">
              {queueing ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Sparkles className="mr-1 h-4 w-4" />}
              Research {items.length || ''} with AI
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://another-shop.com/product-category/attar/" className="h-9 border-gray-300 text-sm" />
            <Button type="button" size="sm" disabled={!/^https:\/\/\S+\.\S+/.test(url.trim()) || reading} onClick={read} className="h-9 shrink-0 text-xs font-bold">
              {reading ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Search className="mr-1 h-4 w-4" />}
              {reading ? 'Reading the page (up to a minute)…' : 'Read product names'}
            </Button>
          </div>
          <p className="text-[11px] text-gray-500">Open a competitor&apos;s category or shop page, copy its address here. The AI lists the products on it and marks the ones we already sell.</p>
          {page && (
            <div className="space-y-2 rounded-lg border border-gray-200 p-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-gray-700"><b>{page.names.length}</b> products found. <b>{page.names.filter((n) => n.weHave).length}</b> we already have. {page.note}</p>
                <div className="flex gap-2">
                  <Button type="button" size="sm" variant="outline" className="h-8 text-xs" onClick={() => setPicked(new Set(page.names.filter((n) => !n.weHave && !n.inStudio).map((n) => n.name)))}>Pick all new</Button>
                  <Button type="button" size="sm" disabled={!picked.size || queueing} onClick={() => send(page.names.filter((n) => picked.has(n.name)).slice(0, 60).map((n) => ({ name: n.name, hint: n.hint })), `PAGE:${page.url}`.slice(0, 400))} className="h-8 bg-emerald-700 text-xs font-bold text-white hover:bg-emerald-800">
                    <Sparkles className="mr-1 h-3.5 w-3.5" /> Research {picked.size} with AI
                  </Button>
                </div>
              </div>
              <ul className="max-h-80 divide-y divide-gray-100 overflow-y-auto text-sm">
                {page.names.map((n) => {
                  const on = picked.has(n.name);
                  return (
                    <li key={n.name} className="flex items-start gap-2 py-1.5">
                      <input
                        type="checkbox" className="mt-1 h-4 w-4 accent-emerald-600" checked={on} disabled={n.inStudio}
                        onChange={() => setPicked((s) => { const x = new Set(s); if (x.has(n.name)) x.delete(n.name); else x.add(n.name); return x; })}
                        aria-label={`Pick ${n.name}`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-gray-900 break-words">{n.name}{n.hint && <span className="font-normal text-gray-500"> · {n.hint}</span>}</p>
                        <div className="mt-0.5 flex flex-wrap gap-1">
                          {n.weHave && <Pill className="border-emerald-200 bg-emerald-50 text-emerald-800">We have: {n.weHave.name}</Pill>}
                          {n.maybe && <Pill className="border-amber-200 bg-amber-50 text-amber-800">Maybe ours: {n.maybe.name}</Pill>}
                          {n.inStudio && <Pill className="border-gray-200 bg-gray-50 text-gray-600">Already in the studio</Pill>}
                          {n.kind && <Pill className="border-gray-200 bg-white text-gray-500">{n.kind}</Pill>}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function Row({ r, onOpen }: { r: DraftRow; onOpen: () => void }) {
  const conf = r.confidence ? CONFIDENCE[r.confidence] : null;
  return (
    <button type="button" onClick={onOpen} className="flex w-full items-start gap-3 rounded-lg border border-gray-200 bg-white p-2.5 text-left hover:border-emerald-300 hover:bg-emerald-50/30">
      <div className="min-w-0 flex-1 space-y-1">
        <p className="text-sm font-semibold text-gray-900 break-words">{r.name}</p>
        {(r.inspiredBy || r.hint) && <p className="text-xs text-gray-500 break-words">{r.inspiredBy ? `Inspired by ${r.inspiredBy}` : r.hint}</p>}
        <div className="flex flex-wrap gap-1">
          <Pill className={STATUS_PILL[r.status].cls}>
            {r.status === 'RESEARCHING' && <Loader2 className="h-3 w-3 animate-spin" />}
            {STATUS_PILL[r.status].label}
          </Pill>
          {conf && <Pill className={conf.cls} title={conf.hint}>{conf.label}</Pill>}
          {r.found === false && <Pill className="border-rose-200 bg-rose-50 text-rose-800">Not found on the web</Pill>}
          {r.productType === 'ACCESSORY' && <Pill className="border-violet-200 bg-violet-50 text-violet-800">Accessory</Pill>}
          {r.categoryName && <Pill className="border-gray-200 bg-white text-gray-600">{r.categoryName}</Pill>}
          {r.sourceCount > 0 && <Pill className="border-gray-200 bg-white text-gray-600">{r.sourceCount} source{r.sourceCount === 1 ? '' : 's'}</Pill>}
          {r.wrongCount > 0 && <Pill className="border-rose-200 bg-rose-50 text-rose-800"><TriangleAlert className="h-3 w-3" /> {r.wrongCount} wrong</Pill>}
          {r.flagCount - r.wrongCount > 0 && <Pill className="border-amber-200 bg-amber-50 text-amber-800">{r.flagCount - r.wrongCount} to check</Pill>}
        </div>
        {r.error && r.status === 'FAILED' && <p className="text-xs text-rose-700">{r.error}</p>}
      </div>
      <div className="shrink-0 text-right">
        <p className="text-[11px] text-gray-500">{when(r.updatedAt)}</p>
        <ArrowRight className="ml-auto mt-1 h-4 w-4 text-gray-400" />
      </div>
    </button>
  );
}

export default function ProductStudioPage() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('READY');
  const { data: catData } = useGetAllCategoriesAdminQuery();
  const categories: Category[] = catData?.data?.data ?? [];
  const [poll, setPoll] = useState(0);
  const { data, isFetching, refetch, isLoading } = useGetStudioDraftsQuery(undefined, { pollingInterval: poll });
  // re-read every 15 s while the AI is working, not otherwise
  const busy = !!data && data.counts.QUEUED + data.counts.RESEARCHING > 0;
  useEffect(() => setPoll(busy ? 15000 : 0), [busy]);

  const counts = data?.counts;
  const rows = (data?.rows ?? []).filter((r) => TABS.find((t) => t.key === tab)!.statuses.includes(r.status));
  const u = data?.usage;

  return (
    <div className="w-full space-y-3">
      <div className="flex flex-col gap-2 rounded-xl border border-gray-200 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <div className="rounded-lg border border-emerald-100 bg-emerald-50 p-1.5 text-emerald-700"><Sparkles className="h-5 w-5" /></div>
          <div>
            <h1 className="text-base font-bold text-gray-900">AI Product Studio</h1>
            <p className="text-xs text-gray-500">Add many products fast. The AI researches, you check, the owner approves the scent facts.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {u && (
            <Pill className={u.ready ? 'border-gray-200 bg-white text-gray-700' : 'border-rose-200 bg-rose-50 text-rose-800'} title="AI spending today (Dhaka day) and the daily cap">
              {u.ready ? `Today $${u.spentUsd.toFixed(2)} of $${u.capUsd} · ${u.researches} researched` : 'AI is not set up on the server'}
            </Pill>
          )}
          <Button type="button" variant="outline" size="sm" onClick={() => refetch()} className="h-8 text-xs" disabled={isFetching}>
            <RefreshCw className={cn('mr-1 h-3.5 w-3.5', isFetching && 'animate-spin')} /> Refresh
          </Button>
          <Button type="button" variant="outline" size="sm" asChild className="h-8 text-xs"><Link href="/products/add">Add by hand</Link></Button>
        </div>
      </div>

      <HowItWorks />
      <AddNames categories={categories} />

      <section className="space-y-2">
        <div className="flex gap-1 overflow-x-auto pb-1">
          {TABS.map((t) => {
            const n = counts ? t.statuses.reduce((s, st) => s + (counts[st] ?? 0), 0) : 0;
            return (
              <button key={t.key} type="button" onClick={() => setTab(t.key)} className={cn('shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold', tab === t.key ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-gray-300 bg-white text-gray-700 hover:border-gray-400')}>
                {t.label} <span className={cn('ml-1 tabular-nums', tab === t.key ? 'text-emerald-100' : 'text-gray-400')}>{n}</span>
              </button>
            );
          })}
        </div>
        {tab === 'WORKING' && counts && counts.QUEUED + counts.RESEARCHING > 0 && (
          <p className="text-xs text-gray-500">One product at a time, about 1–3 minutes each. You can leave this page; the work continues on the server.</p>
        )}
        {isLoading ? (
          <p className="flex items-center gap-2 py-6 text-sm text-gray-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>
        ) : rows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-300 bg-white p-6 text-center text-sm text-gray-500">
            {tab === 'READY' ? <><CheckCircle2 className="mx-auto mb-1 h-5 w-5 text-emerald-600" />Nothing waiting for a check. Add names above.</> : 'Nothing here.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
            {rows.map((r) => <Row key={r.id} r={r} onOpen={() => router.push(`/products/studio/${r.id}`)} />)}
          </div>
        )}
      </section>
    </div>
  );
}
