'use client';

// "Grow sales" (Phase 3 stage 3): four work lists the backend works out from orders and stock each time.
// Nothing here sends a message or changes an order by itself: WhatsApp opens with the text filled in and a person
// presses send; booking and cancelling use the same backend calls (and checks) as the Orders page.
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { ClipboardCopy, ExternalLink, Gift, Loader2, MessageCircle, Package, Phone, PhoneCall, RefreshCw, Settings2, TrendingUp, Truck, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useConfirm } from '@/components/admin/ConfirmProvider';
import { apiErrorMessage } from '@/lib/apiError';
import { formatTaka } from '@/lib/money';
import { cn } from '@/lib/utils';
import { useAddGrowthFollowUpMutation, useGetAiGrowthQuery, useSaveGrowthSettingsMutation } from '@/redux/store/api/aiBriefing/aiBriefingApi';
import { useSendOrderToSteadfastMutation } from '@/redux/store/api/steadfast/steadfastApi';
import { useUpdateOrderStatusMutation } from '@/redux/store/api/order/ordersApi';
import type { GrowthBundle, GrowthCall, GrowthCallGroup, GrowthFollow, GrowthKind, GrowthRefill, GrowthRestock, GrowthSettings } from '@/types/aiBriefing.types';
import { Card, Chip, Section, dayTime, jumpTo, type Tone } from './parts';

type Tab = 'calls' | 'refills' | 'restock' | 'bundles';

const OUTCOME: Record<string, { text: string; tone: Tone }> = {
  NO_ANSWER: { text: 'No answer', tone: 'amber' },
  CALL_BACK: { text: 'Call back', tone: 'blue' },
  CONFIRMED: { text: 'Confirmed', tone: 'green' },
  WRONG_NUMBER: { text: 'Wrong number', tone: 'red' },
  NOT_INTERESTED: { text: 'Not interested', tone: 'red' },
  SENT: { text: 'Message sent', tone: 'green' },
  REPLIED: { text: 'Replied', tone: 'green' },
  ORDERED: { text: 'Ordered', tone: 'green' },
  KEEP: { text: 'Kept', tone: 'green' },
  DISMISS: { text: 'Dismissed', tone: 'gray' },
};

const GROUPS: { id: GrowthCallGroup; text: string; hint?: string }[] = [
  { id: 'FRESH', text: 'Up to a week' },
  { id: 'OLDER', text: '1 week to 2 months' },
  { id: 'STALE', text: 'Over 2 months', hint: 'Call once. If there is no answer or they no longer want it, cancel the order so the stock and the figures are right.' },
];

const PAGE = 10;
const ago = (days: number) => (days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`);
const textOf = (waUrl: string) => {
  try {
    return new URL(waUrl).searchParams.get('text') ?? '';
  } catch {
    return '';
  }
};
const copy = async (text: string, done: string) => {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(done);
  } catch {
    toast.error('Could not copy. Select the text and copy it by hand.');
  }
};

/** Note what happened (no answer, sent, ordered...). One hook per row, so only that row shows as busy. */
function useNote() {
  const [add, { isLoading }] = useAddGrowthFollowUpMutation();
  const note = async (kind: GrowthKind, ref: string, outcome: string, done?: string) => {
    try {
      await add({ kind, ref, outcome }).unwrap();
      if (done) toast.success(done);
    } catch (e) {
      toast.error(apiErrorMessage(e, 'Could not save it'));
    }
  };
  return { note, busy: isLoading };
}

function LastNote({ f }: { f: GrowthFollow }) {
  const o = OUTCOME[f.outcome] ?? { text: f.outcome, tone: 'gray' as Tone };
  return (
    <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-gray-500">
      <Chip tone={o.tone}>{o.text}</Chip>
      <span>
        {f.byName ? `${f.byName}, ` : ''}
        {dayTime(f.at)}
        {f.tries > 1 ? ` · noted ${f.tries} times` : ''}
      </span>
    </p>
  );
}

function Pill({ active, onClick, children, disabled }: { active?: boolean; onClick: () => void; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'inline-flex h-8 items-center gap-1 rounded-full border px-3 text-xs font-medium transition disabled:opacity-50',
        active ? 'border-gray-900 bg-gray-900 text-white' : 'bg-white text-gray-700 hover:bg-gray-50',
      )}
    >
      {children}
    </button>
  );
}

function More({ shown, total, onMore }: { shown: number; total: number; onMore: () => void }) {
  if (shown >= total) return null;
  return (
    <Button variant="outline" className="w-full" onClick={onMore}>
      Show {Math.min(PAGE, total - shown)} more ({total - shown} left)
    </Button>
  );
}

// ---------------------------------------------------------------- calls

function CallCard({ c }: { c: GrowthCall }) {
  const confirm = useConfirm();
  const [book, { isLoading: booking }] = useSendOrderToSteadfastMutation();
  const [setStatus, { isLoading: cancelling }] = useUpdateOrderStatusMutation();
  const { note, busy } = useNote();

  const doBook = async () => {
    const ok = await confirm({
      title: `Book order #${c.invoice} with Steadfast?`,
      description:
        c.group === 'STALE'
          ? 'This order is over two months old. Book it only if the customer confirmed it today.'
          : 'Book it once the customer has confirmed the order and the address.',
      confirmText: 'Book with Steadfast',
    });
    if (!ok) return;
    try {
      await book(c.id).unwrap();
      toast.success(`Order #${c.invoice} is booked with Steadfast`);
    } catch (e) {
      toast.error(apiErrorMessage(e, 'Could not book it'));
    }
  };

  const doCancel = async () => {
    const ok = await confirm({
      title: `Cancel order #${c.invoice}?`,
      description: 'Its stock goes back. Do this when the customer said no, the number is wrong, or the order is too old to send.',
      confirmText: 'Cancel the order',
      danger: true,
    });
    if (!ok) return;
    try {
      await setStatus({ id: c.id, status: 'CANCELED' }).unwrap();
      toast.success(`Order #${c.invoice} is cancelled`);
    } catch (e) {
      toast.error(apiErrorMessage(e, 'Could not cancel it'));
    }
  };

  return (
    <li className="rounded-xl border bg-white p-3 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="break-words font-semibold leading-snug">
            {c.name ?? 'No name given'} <span className="text-xs font-normal text-gray-500">#{c.invoice}</span>
          </p>
          <p className="mt-0.5 text-xs text-gray-500">
            {ago(c.days)} · {c.status.toLowerCase()} · {c.isPaid ? 'paid' : 'cash on delivery'}
            {c.area ? ` · ${c.area}` : ''}
          </p>
        </div>
        <span className="shrink-0 font-semibold tabular-nums">{formatTaka(c.amount)}</span>
      </div>
      <p className="mt-1.5 break-words text-sm text-gray-700">{c.items.join(', ') || 'No items on file'}</p>
      {c.address && <p className="break-words text-xs text-gray-500">{c.address}</p>}
      {c.customerNote && <p className="mt-1.5 break-words rounded-md bg-amber-50 px-2 py-1 text-xs text-amber-900">Customer note: {c.customerNote}</p>}
      {c.last && <LastNote f={c.last} />}

      <div className="mt-3 grid grid-cols-2 gap-2 @xl:grid-cols-4">
        {c.phone ? (
          <Button asChild variant="outline">
            <a href={`tel:${c.phone}`}>
              <Phone /> Call
            </a>
          </Button>
        ) : (
          <Button variant="outline" disabled>
            <Phone /> No number
          </Button>
        )}
        {c.whatsapp ? (
          <Button asChild variant="outline">
            <a href={c.whatsapp} target="_blank" rel="noreferrer">
              <MessageCircle /> WhatsApp
            </a>
          </Button>
        ) : (
          <Button variant="outline" disabled>
            <MessageCircle /> WhatsApp
          </Button>
        )}
        <Button disabled={booking || cancelling} onClick={doBook}>
          {booking ? <Loader2 className="animate-spin" /> : <Truck />} Book courier
        </Button>
        <Button variant="outline" className="text-red-700 hover:text-red-800" disabled={booking || cancelling} onClick={doCancel}>
          {cancelling ? <Loader2 className="animate-spin" /> : <X />} Cancel order
        </Button>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-gray-500">After the call:</span>
        {['NO_ANSWER', 'CALL_BACK', 'CONFIRMED', 'WRONG_NUMBER'].map((o) => (
          <Pill key={o} disabled={busy} active={c.last?.outcome === o} onClick={() => note('CALL', c.id, o)}>
            {OUTCOME[o].text}
          </Pill>
        ))}
        <Link href={`/orders/${c.id}`} className="ml-auto inline-flex h-8 items-center gap-1 px-1 text-xs font-medium text-blue-600 hover:underline">
          Open order <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>
    </li>
  );
}

function Calls({ rows, counts }: { rows: GrowthCall[]; counts: Record<GrowthCallGroup, number> }) {
  const first = GROUPS.find((g) => counts[g.id] > 0)?.id ?? 'FRESH';
  const [group, setGroup] = useState<GrowthCallGroup | null>(null);
  const [shown, setShown] = useState(PAGE);
  const g = group ?? first;
  const list = rows.filter((r) => r.group === g);
  const hint = GROUPS.find((x) => x.id === g)?.hint;

  if (!rows.length) return <Empty text="No website order is waiting for a courier booking." />;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-gray-600">Website orders not booked with the courier yet. Call to confirm, then book or cancel.</p>
      <div className="flex flex-wrap gap-1.5">
        {GROUPS.map((x) => (
          <Pill
            key={x.id}
            active={g === x.id}
            onClick={() => {
              setGroup(x.id);
              setShown(PAGE);
            }}
          >
            {x.text} <span className="opacity-70">{counts[x.id]}</span>
          </Pill>
        ))}
      </div>
      {hint && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">{hint}</p>}
      {list.length ? (
        <ul className="flex flex-col gap-2">
          {list.slice(0, shown).map((c) => (
            <CallCard key={c.id} c={c} />
          ))}
        </ul>
      ) : (
        <Empty text="Nothing in this group." />
      )}
      <More shown={shown} total={list.length} onMore={() => setShown((n) => n + PAGE)} />
    </div>
  );
}

// ---------------------------------------------------------------- refills

function RefillCard({ r }: { r: GrowthRefill }) {
  const { note, busy } = useNote();
  const message = textOf(r.whatsapp);
  const opened = () =>
    toast('Did you send the message?', {
      action: { label: 'Yes, mark sent', onClick: () => void note('REFILL', r.ref, 'SENT', 'Marked as sent. It comes back in 30 days if they do not order.') },
    });

  return (
    <li className="rounded-xl border bg-white p-3 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="break-words font-semibold leading-snug">{r.name ?? 'Customer'}</p>
          <p className="mt-0.5 text-xs text-gray-500">
            {r.phone} · last order {ago(r.days)} · {r.orders} {r.orders === 1 ? 'order' : 'orders'} delivered
          </p>
        </div>
        <span className="shrink-0 text-sm font-semibold tabular-nums text-gray-700">{formatTaka(r.spent)}</span>
      </div>
      <div className="mt-1.5 flex flex-wrap gap-1">
        {r.products.slice(0, 4).map((p) => (
          <Chip key={p}>{p}</Chip>
        ))}
      </div>
      <details className="group mt-2 rounded-lg bg-gray-50 px-3 py-2 text-sm">
        <summary className="cursor-pointer list-none text-xs font-medium text-gray-600">
          <span className="group-open:hidden">Show the message</span>
          <span className="hidden group-open:inline">The message (you can change it in WhatsApp before sending)</span>
        </summary>
        <p className="mt-1.5 whitespace-pre-wrap break-words text-gray-800">{message}</p>
      </details>
      {r.last && <LastNote f={r.last} />}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button asChild>
          <a href={r.whatsapp} target="_blank" rel="noreferrer" onClick={opened}>
            <MessageCircle /> WhatsApp
          </a>
        </Button>
        <Button asChild variant="outline">
          <a href={`tel:${r.phone}`}>
            <Phone /> Call
          </a>
        </Button>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {['SENT', 'REPLIED', 'NOT_INTERESTED'].map((o) => (
          <Pill key={o} disabled={busy} onClick={() => note('REFILL', r.ref, o, o === 'NOT_INTERESTED' ? 'Hidden for 6 months' : 'Hidden for 30 days')}>
            {OUTCOME[o].text}
          </Pill>
        ))}
      </div>
    </li>
  );
}

function Refills({ rows, total, settings }: { rows: GrowthRefill[]; total: number; settings: GrowthSettings }) {
  const [shown, setShown] = useState(PAGE);
  if (!rows.length) return <Empty text={`No customer is due a refill reminder (last order ${settings.refillMinDays} to ${settings.refillMaxDays} days ago, nothing ordered since).`} />;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-gray-600">
        {total} {total === 1 ? 'customer' : 'customers'} got an order {settings.refillMinDays} to {settings.refillMaxDays} days ago and have not ordered since. Best customers
        first. WhatsApp opens with the message ready; you press send.
        {settings.refillCode ? ` The message mentions the code ${settings.refillCode}: make sure that coupon is running.` : ''}
      </p>
      <ul className="flex flex-col gap-2">
        {rows.slice(0, shown).map((r) => (
          <RefillCard key={r.ref} r={r} />
        ))}
      </ul>
      <More shown={shown} total={rows.length} onMore={() => setShown((n) => n + PAGE)} />
    </div>
  );
}

// ---------------------------------------------------------------- restock

const LEVEL: Record<GrowthRestock['level'], { text: string; tone: Tone }> = {
  FIX: { text: 'Fix the record first', tone: 'red' },
  NOW: { text: 'Order now', tone: 'amber' },
  SOON: { text: 'Order soon', tone: 'blue' },
};

function RestockRow({ r }: { r: GrowthRestock }) {
  const { note, busy } = useNote();
  const unit = r.unit ?? 'ml';
  return (
    <li className="rounded-xl border bg-white p-3 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 break-words font-semibold">{r.name}</p>
        <Chip tone={LEVEL[r.level].tone}>{LEVEL[r.level].text}</Chip>
      </div>
      <p className="mt-0.5 text-xs text-gray-500">{r.supplier ? `Supplier: ${r.supplier}` : 'No supplier on file'}</p>
      <dl className="mt-2 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-gray-50 p-2">
          <dt className="text-[11px] text-gray-500">In stock</dt>
          <dd className={cn('font-semibold tabular-nums', r.stock < 0 && 'text-red-700')}>
            {r.stock} {unit}
          </dd>
        </div>
        <div className="rounded-lg bg-gray-50 p-2">
          <dt className="text-[11px] text-gray-500">Sells a day</dt>
          <dd className="font-semibold tabular-nums">
            {r.perDay} {unit}
          </dd>
        </div>
        <div className="rounded-lg bg-gray-50 p-2">
          <dt className="text-[11px] text-gray-500">{r.level === 'FIX' ? 'Sold, 30 days' : 'Days left'}</dt>
          <dd className="font-semibold tabular-nums">{r.level === 'FIX' ? `${r.used30} ${unit}` : r.daysLeft}</dd>
        </div>
      </dl>
      {r.level === 'FIX' ? (
        <p className="mt-2 text-sm text-red-800">
          The stock record is below zero, so it cannot be trusted. Count what is on the shelf and correct it in{' '}
          <Link href="/stock" className="font-medium underline">
            Stock
          </Link>
          ; the order amount follows from the real count.
        </p>
      ) : (
        <p className="mt-2 text-sm">
          Order about{' '}
          <b>
            {r.suggest} {unit}
          </b>{' '}
          to cover the next weeks.
        </p>
      )}
      {r.last && <LastNote f={r.last} />}
      {r.level !== 'FIX' && (
        <div className="mt-2">
          <Pill disabled={busy} active={r.last?.outcome === 'ORDERED'} onClick={() => note('RESTOCK', r.id, 'ORDERED', 'Noted as ordered')}>
            Ordered from the supplier
          </Pill>
        </div>
      )}
    </li>
  );
}

function Restock({ rows, text, coverDays, leadDays }: { rows: GrowthRestock[]; text: string; coverDays: number; leadDays: number }) {
  if (!rows.length) return <Empty text="Nothing needs restocking in the next weeks." />;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-gray-600">
        From the last 30 days of sales. Amounts cover {coverDays} days of sales plus the {leadDays} days a supplier takes. Record what arrives in Stock as usual.
      </p>
      {text && (
        <Button variant="outline" className="w-full @md:w-auto @md:self-start" onClick={() => copy(text, 'Copied: product and amount by supplier, no prices')}>
          <ClipboardCopy /> Copy the list for the supplier
        </Button>
      )}
      <ul className="grid gap-2 @2xl:grid-cols-2">
        {rows.map((r) => (
          <RestockRow key={r.id} r={r} />
        ))}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------- bundles

const REASON = (b: GrowthBundle) =>
  b.reason === 'TOGETHER'
    ? `Bought together in ${b.count} orders`
    : b.reason === 'SAME_BUYER'
      ? `${b.count} customers bought both`
      : 'A best seller with a product that sells slowly';

function BundleCard({ b, percent }: { b: GrowthBundle; percent: number }) {
  const { note, busy } = useNote();
  const names = b.parts.map((p) => `${p.name} ${p.size}${p.unit}`);
  const details = `Bundle: ${names.join(' + ')}\nUsual price: ${formatTaka(b.full)}\nBundle price: ${formatTaka(b.price)} (save ${formatTaka(b.saving)})`;
  return (
    <li className={cn('rounded-xl border bg-white p-3 shadow-sm', b.last?.outcome === 'KEEP' && 'border-emerald-300')}>
      <p className="text-xs font-medium text-gray-500">{REASON(b)}</p>
      <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        {b.parts.map((p, i) => (
          <div key={p.productId} className={cn('flex min-w-0 items-center gap-2', i === 1 && 'col-start-3')}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.image} alt="" className="h-12 w-12 shrink-0 rounded-lg border bg-gray-50 object-cover" />
            <div className="min-w-0">
              <p className="break-words text-sm font-medium leading-tight">{p.name}</p>
              <p className="text-xs text-gray-500">
                {p.size} {p.unit} · {formatTaka(p.price)}
              </p>
            </div>
          </div>
        ))}
        <span className="col-start-2 row-start-1 text-lg font-light text-gray-400">+</span>
      </div>
      <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="text-sm text-gray-400 line-through">{formatTaka(b.full)}</span>
        <span className="text-xl font-bold">{formatTaka(b.price)}</span>
        <span className="text-xs text-gray-500">
          save {formatTaka(b.saving)} ({percent}%)
        </span>
        <span className="ml-auto">
          {b.aboveCost === null ? (
            <Chip>Cost not on file</Chip>
          ) : b.aboveCost ? (
            <Chip tone="green">Above cost{b.margin != null ? ` · margin ${formatTaka(b.margin)}` : ''}</Chip>
          ) : (
            <Chip tone="red">Below cost{b.margin != null ? ` · ${formatTaka(b.margin)}` : ''}</Chip>
          )}
        </span>
      </div>
      {b.last && <LastNote f={b.last} />}
      <div className="mt-3 grid grid-cols-3 gap-2">
        <Button variant="outline" onClick={() => copy(details, 'Bundle details copied')}>
          <ClipboardCopy /> Copy
        </Button>
        <Button variant="outline" disabled={busy} onClick={() => note('BUNDLE', b.ref, 'KEEP', 'Kept. Create it in Products when you are ready.')}>
          Keep
        </Button>
        <Button variant="ghost" className="text-gray-600" disabled={busy} onClick={() => note('BUNDLE', b.ref, 'DISMISS', 'Dismissed for 3 months')}>
          Dismiss
        </Button>
      </div>
    </li>
  );
}

function Bundles({ rows, percent }: { rows: GrowthBundle[]; percent: number }) {
  if (!rows.length) return <Empty text="No bundle idea right now: not enough products in stock bought together." />;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-gray-600">
        Two products to sell together at {percent}% off, from what customers buy together. A bundle is not created automatically: keep the ones you like and add them
        in Products.
      </p>
      <ul className="grid gap-2 @2xl:grid-cols-2">
        {rows.map((b) => (
          <BundleCard key={b.ref} b={b} percent={percent} />
        ))}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------- settings (Super Admin)

function Field({ label, help, children }: { label: string; help?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-medium text-gray-800">{label}</span>
      {children}
      {help && <span className="text-xs text-gray-500">{help}</span>}
    </label>
  );
}

function SettingsForm({ initial, onDone }: { initial: GrowthSettings; onDone: () => void }) {
  const [s, setS] = useState(initial);
  const [save, { isLoading }] = useSaveGrowthSettingsMutation();
  const num = (k: keyof GrowthSettings) => (e: React.ChangeEvent<HTMLInputElement>) => setS((v) => ({ ...v, [k]: Number(e.target.value) }));
  const submit = async () => {
    try {
      await save(s).unwrap();
      toast.success('Saved');
      onDone();
    } catch (e) {
      toast.error(apiErrorMessage(e, 'Not saved'));
    }
  };
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Refill reminder from (days)">
          <Input type="number" inputMode="numeric" value={s.refillMinDays} onChange={num('refillMinDays')} />
        </Field>
        <Field label="...until (days)">
          <Input type="number" inputMode="numeric" value={s.refillMaxDays} onChange={num('refillMaxDays')} />
        </Field>
        <Field label="Restock to cover (days)">
          <Input type="number" inputMode="numeric" value={s.coverDays} onChange={num('coverDays')} />
        </Field>
        <Field label="Supplier delivers in (days)">
          <Input type="number" inputMode="numeric" value={s.leadDays} onChange={num('leadDays')} />
        </Field>
        <Field label="Bundle discount (%)">
          <Input type="number" inputMode="decimal" value={s.bundlePercent} onChange={num('bundlePercent')} />
        </Field>
        <Field label="Refill coupon code" help="Optional. Create the coupon in Discounts.">
          <Input value={s.refillCode} onChange={(e) => setS((v) => ({ ...v, refillCode: e.target.value.toUpperCase() }))} placeholder="REFILL10" />
        </Field>
      </div>
      <Field label="Refill message" help="Fields: {name} {product} {days} {code}. The line with {code} is left out while there is no code.">
        <Textarea rows={5} value={s.refillMessage} onChange={(e) => setS((v) => ({ ...v, refillMessage: e.target.value }))} />
      </Field>
      <Field label="Order confirmation message" help="Fields: {name} {invoice} {product}.">
        <Textarea rows={4} value={s.confirmMessage} onChange={(e) => setS((v) => ({ ...v, confirmMessage: e.target.value }))} />
      </Field>
      <Button disabled={isLoading} onClick={submit}>
        {isLoading && <Loader2 className="animate-spin" />} Save
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------- the section

function Empty({ text }: { text: string }) {
  return <Card className="text-sm text-gray-600">{text}</Card>;
}

export default function Growth({ isSuperAdmin }: { isSuperAdmin: boolean }) {
  const { data, isLoading, isFetching, error, refetch } = useGetAiGrowthQuery(undefined, { pollingInterval: 10 * 60_000 });
  const [tab, setTab] = useState<Tab>('calls');
  const [settingsOpen, setSettingsOpen] = useState(false);

  const counts: Record<Tab, number> = {
    calls: data?.calls.rows.length ?? 0,
    refills: data?.refills.total ?? 0,
    restock: data?.restock.rows.length ?? 0,
    bundles: data?.bundles.rows.length ?? 0,
  };
  const tabs: { id: Tab; label: string; icon: LucideIcon }[] = [
    { id: 'calls', label: 'Calls', icon: PhoneCall },
    { id: 'refills', label: 'Refills', icon: RefreshCw },
    { id: 'restock', label: 'Restock', icon: Package },
    { id: 'bundles', label: 'Bundles', icon: Gift },
  ];
  const fresh = data?.calls.counts.FRESH ?? 0;

  return (
    <Section
      id="growth"
      icon={TrendingUp}
      iconClass="text-emerald-600"
      title="Grow sales"
      badge={fresh > 0 && <Chip tone="amber">{fresh} new to call</Chip>}
      right={
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" className="h-8 text-gray-600" disabled={isFetching} onClick={() => refetch()} aria-label="Refresh the lists">
            <RefreshCw className={cn(isFetching && 'animate-spin')} />
            <span className="hidden @sm:inline">Refresh</span>
          </Button>
          {isSuperAdmin && data && (
            <Button variant="ghost" size="sm" className="h-8 text-gray-600" onClick={() => setSettingsOpen(true)}>
              <Settings2 /> <span className="hidden @sm:inline">Settings</span>
            </Button>
          )}
        </div>
      }
    >
      <div role="tablist" aria-label="Growth lists" className="grid grid-cols-4 gap-1 rounded-xl bg-gray-100 p-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            onClick={() => {
              setTab(t.id);
              // a shorter list can leave the page scrolled past the tabs: bring them back into view
              const top = document.getElementById('growth')?.getBoundingClientRect().top ?? 0;
              if (top < 0) jumpTo('growth');
            }}
            className={cn(
              'flex min-w-0 flex-col items-center gap-0.5 rounded-lg px-1 py-1.5 text-xs font-medium transition @md:flex-row @md:justify-center @md:gap-1.5 @md:text-sm',
              tab === t.id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900',
            )}
          >
            <t.icon className="h-4 w-4 shrink-0" />
            <span className="truncate">{t.label}</span>
            <span className={cn('rounded-full px-1.5 text-[11px] tabular-nums', tab === t.id ? 'bg-gray-900 text-white' : 'bg-gray-200 text-gray-700')}>{data ? counts[t.id] : '–'}</span>
          </button>
        ))}
      </div>

      {isLoading && <Skeleton className="h-40 w-full rounded-xl" />}
      {error && <Card className="border-red-200 bg-red-50 text-sm text-red-700">{apiErrorMessage(error, 'Could not load the lists')}</Card>}
      {data && tab === 'calls' && <Calls rows={data.calls.rows} counts={data.calls.counts} />}
      {data && tab === 'refills' && <Refills rows={data.refills.rows} total={data.refills.total} settings={data.settings} />}
      {data && tab === 'restock' && <Restock rows={data.restock.rows} text={data.restock.supplierText} coverDays={data.restock.coverDays} leadDays={data.restock.leadDays} />}
      {data && tab === 'bundles' && <Bundles rows={data.bundles.rows} percent={data.bundles.percent} />}

      <Sheet open={settingsOpen} onOpenChange={setSettingsOpen}>
        <SheetContent side="right" className="w-full gap-0 p-0 sm:max-w-lg">
          <SheetHeader className="shrink-0 border-b pr-12">
            <SheetTitle className="flex items-center gap-2">
              <Settings2 className="h-4 w-4 text-gray-600" /> Grow sales settings
            </SheetTitle>
            <SheetDescription>The messages and the days behind the lists. Nothing is ever sent by itself.</SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto p-4">{data && <SettingsForm key={JSON.stringify(data.settings)} initial={data.settings} onDone={() => setSettingsOpen(false)} />}</div>
        </SheetContent>
      </Sheet>
    </Section>
  );
}
