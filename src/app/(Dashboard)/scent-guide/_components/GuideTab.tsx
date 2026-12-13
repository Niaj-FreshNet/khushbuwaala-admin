'use client';

// The Khushbuwaala scent guide: is it open, what it costs today, what it knows, its settings, and the
// chats customers had with it (read-only). Only the Super Admin changes settings.
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Copy, ExternalLink, KeyRound, Loader2, ThumbsDown, ThumbsUp, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { apiErrorMessage } from '@/lib/apiError';
import { useConfirm } from '@/components/admin/ConfirmProvider';
import {
  useGetGuideChatQuery,
  useGetGuideChatsQuery,
  useGetGuideOverviewQuery,
  useNewGuidePreviewKeyMutation,
  useSaveGuideSettingsMutation,
  type GuideOverview,
  type GuideSettings,
} from '@/redux/store/api/khushbuwaali/khushbuwaaliApi';

const SHOP = 'https://khushbuwaala.com';
const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const errText = (e: unknown) => apiErrorMessage(e, 'Could not save');

export function Card({ title, children, className }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn('min-w-0 rounded-xl border border-gray-200 bg-white p-4', className)}>
      {title && <h2 className="mb-3 text-sm font-semibold text-gray-900">{title}</h2>}
      {children}
    </section>
  );
}

export function Num({ label, value, onChange, step = 1, hint }: { label: string; value: number; onChange: (n: number) => void; step?: number; hint?: string }) {
  return (
    <label className="block text-xs font-medium text-gray-700">
      {label}
      <input
        type="number"
        inputMode="decimal"
        step={step}
        value={Number.isFinite(value) ? value : ''}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 h-10 w-full rounded-lg border border-gray-300 px-3 text-sm"
      />
      {hint && <span className="mt-0.5 block font-normal text-gray-500">{hint}</span>}
    </label>
  );
}

function ChatDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const { data, isLoading } = useGetGuideChatQuery(id);
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onClick={onClose}>
      <div className="h-full w-full max-w-xl overflow-y-auto bg-white p-4" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-semibold text-gray-900">Chat</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-2 hover:bg-gray-100">
            <X className="h-4 w-4" />
          </button>
        </div>
        {isLoading || !data ? (
          <Skeleton className="h-40" />
        ) : (
          <>
            <p className="text-xs text-gray-500">
              {data.chat.signedIn ? 'Signed-in customer' : 'Guest'} · {data.chat.lang === 'bn' ? 'Bangla' : 'English'} · {data.chat.preview ? 'preview' : 'live'} · ${data.chat.costUsd.toFixed(3)}
            </p>
            {data.chat.quiz ? (
              <pre className="mt-2 overflow-x-auto rounded-lg bg-gray-50 p-2 text-[11px] text-gray-700">{JSON.stringify(data.chat.quiz)}</pre>
            ) : null}
            {data.chat.picks.length > 0 && <p className="mt-2 text-xs text-gray-600">Suggested: {data.chat.picks.join(', ')}</p>}
            <div className="mt-3 space-y-2">
              {data.messages.map((m) => (
                <div
                  key={m.id}
                  className={cn(
                    'rounded-lg p-2.5 text-sm',
                    m.role === 'USER' ? 'ml-8 bg-emerald-50' : m.role === 'NUDGE' ? 'bg-amber-50 text-xs text-amber-900' : 'mr-8 bg-gray-100'
                  )}
                >
                  <p className="whitespace-pre-wrap">{m.role === 'NUDGE' ? 'Invited to sign in' : m.text}</p>
                  {(m.picks.length > 0 || m.rating || m.feedback) && (
                    <p className="mt-1 text-[11px] text-gray-500">
                      {m.picks.length > 0 && `picks: ${m.picks.join(', ')} `}
                      {m.rating === 1 && '👍 '}
                      {m.rating === -1 && '👎 '}
                      {m.feedback && `“${m.feedback}”`}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** What the guide brings in: each step from visiting to ordering, real customers only. */
function Funnel({ d }: { d: GuideOverview['last30'] }) {
  const steps = [
    { label: 'Started (chat or questions)', n: d.chats },
    { label: 'Asked it something', n: d.talked },
    { label: 'Opened a suggestion', n: d.opened },
    { label: 'Added to cart', n: d.carts },
    { label: 'Ordered', n: d.orders },
  ];
  const top = Math.max(1, ...steps.map((s) => s.n));
  return (
    <Card title="From chat to order (customers, last 30 days)">
      <div className="grid gap-4 lg:grid-cols-3">
        <ul className="space-y-2 lg:col-span-2">
          {steps.map((s) => (
            <li key={s.label} className="grid grid-cols-[9rem_1fr_3rem] items-center gap-2 text-xs sm:grid-cols-[11rem_1fr_3rem]">
              <span className="text-gray-600">{s.label}</span>
              <span className="h-3 overflow-hidden rounded bg-gray-100">
                <span className="block h-full rounded bg-emerald-600" style={{ width: `${(s.n / top) * 100}%` }} />
              </span>
              <span className="text-right font-semibold tabular-nums text-gray-900">{s.n}</span>
            </li>
          ))}
        </ul>
        <dl className="grid grid-cols-2 gap-3 text-sm lg:grid-cols-1">
          <div>
            <dt className="text-xs text-gray-500">Order value after a chat</dt>
            <dd className="text-lg font-bold text-gray-900">৳{Math.round(d.orderValue).toLocaleString('en-US')}</dd>
            <dd className="text-[11px] text-gray-500">{d.boughtPick} times a suggested product was bought</dd>
          </div>
          <div>
            <dt className="text-xs text-gray-500">AI cost</dt>
            <dd className="text-lg font-bold text-gray-900">${d.costUsd.toFixed(2)}</dd>
            <dd className="text-[11px] text-gray-500">{d.visitors} people, {d.quiz} used the quick questions</dd>
          </div>
        </dl>
      </div>
    </Card>
  );
}

export default function GuideTab({ isSuperAdmin }: { isSuperAdmin: boolean }) {
  const { data, isLoading } = useGetGuideOverviewQuery();
  const [save, saving] = useSaveGuideSettingsMutation();
  const [newKey, keying] = useNewGuidePreviewKeyMutation();
  const [form, setForm] = useState<GuideSettings | null>(null);
  const [page, setPage] = useState(1);
  const [withPreview, setWithPreview] = useState(true);
  const chats = useGetGuideChatsQuery({ page, preview: withPreview });
  const [open, setOpen] = useState<string | null>(null);
  const confirm = useConfirm();

  useEffect(() => {
    if (data) setForm(data.settings);
  }, [data]);

  if (isLoading || !data || !form) return <Skeleton className="h-64" />;

  const s = data.settings;
  const link = `${SHOP}/scent-guide?preview=${s.previewKey}`;
  const set = <K extends keyof GuideSettings>(k: K, v: GuideSettings[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));
  const dirty = (['name', 'nameBn', 'guestNudgeAfter', 'guestDailyMessages', 'userDailyMessages', 'dailyUsd', 'facts'] as const).some((k) => form[k] !== s[k]);

  const saveAll = async () => {
    try {
      await save({
        name: form.name,
        nameBn: form.nameBn,
        guestNudgeAfter: form.guestNudgeAfter,
        guestDailyMessages: form.guestDailyMessages,
        userDailyMessages: form.userDailyMessages,
        dailyUsd: form.dailyUsd,
        facts: form.facts,
      }).unwrap();
      toast.success('Saved');
    } catch (e) {
      toast.error(errText(e));
    }
  };
  const goLive = async (live: boolean) => {
    if (
      live &&
      !(await confirm({
        title: 'Open the scent guide to every customer?',
        description: `Customers will get suggestions from ${data.catalogue.total} products. Products you approved in Scent Review use your data; the rest use our research until you approve them.`,
        confirmText: 'Open it',
      }))
    )
      return;
    try {
      await save({ live }).unwrap();
      toast.success(live ? 'Open to every customer' : 'Back to preview only');
    } catch (e) {
      toast.error(errText(e));
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Status" className="lg:col-span-2">
          <div className="flex flex-wrap items-center gap-3">
            <span className={cn('rounded-full px-2.5 py-1 text-xs font-semibold', s.live ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800')}>
              {s.live ? 'LIVE for all customers' : 'Preview only (customers cannot see it)'}
            </span>
            {isSuperAdmin && (
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <Switch checked={s.live} disabled={saving.isLoading} onCheckedChange={goLive} /> Open to everyone
              </label>
            )}
            {!data.ready && <span className="text-xs font-semibold text-rose-700">ANTHROPIC_API_KEY missing: chat cannot answer</span>}
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-xs text-gray-500">Products it can suggest</dt>
              <dd className="text-lg font-bold text-gray-900">{data.catalogue.total}</dd>
              <dd className="text-[11px] text-gray-500">and {data.catalogue.gifts} gift sets</dd>
            </div>
            <div>
              <dt className="text-xs text-gray-500">Approved by you</dt>
              <dd className="text-lg font-bold text-gray-900">
                {data.catalogue.verified} of {data.catalogue.total}
              </dd>
              <dd className="text-[11px] text-gray-500">the rest use our research</dd>
            </div>
            <div>
              <dt className="text-xs text-gray-500">AI cost today</dt>
              <dd className="text-lg font-bold text-gray-900">${data.usage.spentUsd.toFixed(2)}</dd>
              <dd className="text-[11px] text-gray-500">
                cap ${data.usage.capUsd} · {data.usage.answers} answers
              </dd>
            </div>
            <div>
              <dt className="text-xs text-gray-500">Answers, last 30 days</dt>
              <dd className="text-lg font-bold text-gray-900">{data.last30.answers}</dd>
              <dd className="flex items-center gap-2 text-[11px] text-gray-500">
                <ThumbsUp className="h-3 w-3" /> {data.last30.helpful} <ThumbsDown className="h-3 w-3" /> {data.last30.notHelpful}
              </dd>
            </div>
          </dl>
          <p className="mt-3 text-[11px] text-gray-500">Model {data.model}. When you approve a product in Scent Review, the guide uses your data from the next answer.</p>
          {data.catalogue.missing.length > 0 && (
            <details className="mt-2 text-xs text-gray-600">
              <summary className="cursor-pointer font-medium text-amber-800">{data.catalogue.missing.length} published products the guide leaves out</summary>
              <p className="mt-1">No photo, size or scent data yet: {data.catalogue.missing.join(', ')}</p>
            </details>
          )}
        </Card>

        <Card title="Preview link">
          <p className="text-xs text-gray-600">Open this on any phone to try the guide and home visits before customers can. Anyone with the link can use it, so share it only with staff.</p>
          <p className="mt-2 break-all rounded-lg bg-gray-50 p-2 font-mono text-[11px] text-gray-800">{link}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                navigator.clipboard.writeText(link).then(() => toast.success('Link copied'));
              }}
            >
              <Copy className="mr-1 h-3.5 w-3.5" /> Copy
            </Button>
            <Button size="sm" variant="outline" asChild>
              <a href={link} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="mr-1 h-3.5 w-3.5" /> Open
              </a>
            </Button>
            {isSuperAdmin && (
              <Button
                size="sm"
                variant="ghost"
                disabled={keying.isLoading}
                onClick={async () => {
                  if (!(await confirm({ title: 'Make a new preview link?', description: 'The old link stops working.', confirmText: 'New link' }))) return;
                  await newKey().unwrap().catch(() => toast.error('Could not change the link'));
                }}
              >
                <KeyRound className="mr-1 h-3.5 w-3.5" /> New link
              </Button>
            )}
          </div>
        </Card>
      </div>

      <Funnel d={data.last30} />

      <Card title="Settings">
        <fieldset disabled={!isSuperAdmin} className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <label className="block text-xs font-medium text-gray-700 sm:col-span-3 lg:col-span-2">
            Name customers see (English pages)
            <input value={form.name} onChange={(e) => set('name', e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-gray-300 px-3 text-sm" />
          </label>
          <label className="block text-xs font-medium text-gray-700 sm:col-span-3 lg:col-span-2">
            Name on Bangla pages
            <input value={form.nameBn} onChange={(e) => set('nameBn', e.target.value)} placeholder="খুশবুওয়ালা" className="mt-1 h-10 w-full rounded-lg border border-gray-300 px-3 text-sm" />
          </label>
          <Num label="Invite guests to sign in after" value={form.guestNudgeAfter} onChange={(n) => set('guestNudgeAfter', n)} hint="answers" />
          <Num label="Guest answers a day" value={form.guestDailyMessages} onChange={(n) => set('guestDailyMessages', n)} hint="then must sign in" />
          <Num label="Customer answers a day" value={form.userDailyMessages} onChange={(n) => set('userDailyMessages', n)} />
          <Num label="Daily AI cost cap ($)" value={form.dailyUsd} step={0.5} onChange={(n) => set('dailyUsd', n)} hint="for all chats together" />
          <label className="block text-xs font-medium text-gray-700 sm:col-span-3 lg:col-span-6">
            Shop facts the guide may tell customers (one per line: delivery, returns, testers, offers...)
            <textarea value={form.facts} onChange={(e) => set('facts', e.target.value)} rows={4} className="mt-1 w-full rounded-lg border border-gray-300 p-3 text-sm" />
          </label>
        </fieldset>
        {isSuperAdmin && (
          <div className="mt-3 flex justify-end">
            <Button onClick={saveAll} disabled={!dirty || saving.isLoading}>
              {saving.isLoading && <Loader2 className="mr-1 h-4 w-4 animate-spin" />} Save settings
            </Button>
          </div>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Chats" className="lg:col-span-2">
          <label className="mb-2 flex items-center gap-2 text-xs text-gray-600">
            <input type="checkbox" checked={withPreview} onChange={(e) => (setWithPreview(e.target.checked), setPage(1))} /> Include preview (staff) chats
          </label>
          {chats.isLoading ? (
            <Skeleton className="h-32" />
          ) : !chats.data?.chats.length ? (
            <p className="text-sm text-gray-500">No chats yet.</p>
          ) : (
            <>
              <ul className="divide-y divide-gray-100">
                {chats.data.chats.map((c) => (
                  <li key={c.id}>
                    <button type="button" onClick={() => setOpen(c.id)} className="w-full py-2 text-left hover:bg-gray-50">
                      <p className="truncate text-sm text-gray-900">{c.firstQuestion ?? (c.quiz ? 'Quiz only' : '(no question)')}</p>
                      <p className="text-[11px] text-gray-500">
                        {when(c.updatedAt)} · {c.messages} msgs · {c.signedIn ? 'customer' : 'guest'} · {c.lang}
                        {c.preview && ' · preview'} · ${c.costUsd.toFixed(3)}
                        {c.inCart > 0 && <span className="font-semibold text-amber-700"> · {c.inCart} added to cart</span>}
                        {c.orders > 0 && <span className="font-semibold text-emerald-700"> · {c.orders === 1 ? 'ordered' : `${c.orders} orders`}</span>}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
              {chats.data.total > 30 && (
                <div className="mt-2 flex justify-between text-xs">
                  <Button size="sm" variant="ghost" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
                    Newer
                  </Button>
                  <Button size="sm" variant="ghost" disabled={page * 30 >= chats.data.total} onClick={() => setPage((p) => p + 1)}>
                    Older
                  </Button>
                </div>
              )}
            </>
          )}
        </Card>
        <Card title="Most suggested (30 days)">
          {data.topPicks.length === 0 ? (
            <p className="text-sm text-gray-500">Nothing yet.</p>
          ) : (
            <ol className="space-y-1 text-sm">
              {data.topPicks.map((p) => (
                <li key={p.slug} className="flex justify-between gap-2">
                  <span className="truncate">{p.name}</span>
                  <span className="text-gray-500">{p.n}</span>
                </li>
              ))}
            </ol>
          )}
          {data.flagged.length > 0 && (
            <>
              <h3 className="mb-1 mt-4 text-xs font-semibold text-gray-900">Customer comments</h3>
              <ul className="space-y-1 text-xs">
                {data.flagged.map((f) => (
                  <li key={f.id}>
                    <button type="button" className="text-left text-gray-700 hover:underline" onClick={() => setOpen(f.chatId)}>
                      “{f.feedback}”
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      </div>
      {open && <ChatDetail id={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
