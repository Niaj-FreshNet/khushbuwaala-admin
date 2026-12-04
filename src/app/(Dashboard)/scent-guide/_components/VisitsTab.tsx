'use client';

// Khushbuwaala at Home: the visit requests (call, confirm, assign the person, mark done, link the sale by
// invoice) and the Super Admin's settings (open or preview, fee, times, areas). Nothing here charges or
// messages a customer: Call and WhatsApp open the phone with the number.
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Loader2, MessageCircle, Phone, Settings2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { apiErrorMessage } from '@/lib/apiError';
import { useConfirm } from '@/components/admin/ConfirmProvider';
import {
  useGetHomeVisitsQuery,
  useSaveHomeSettingsMutation,
  useUpdateHomeVisitMutation,
  type HomeSettings,
  type HomeVisit,
  type VisitStatus,
} from '@/redux/store/api/khushbuwaali/khushbuwaaliApi';
import { Card, Num } from './GuideTab';

const STATUS: Record<VisitStatus, { label: string; cls: string }> = {
  REQUESTED: { label: 'New request', cls: 'bg-amber-100 text-amber-900' },
  CONFIRMED: { label: 'Confirmed', cls: 'bg-sky-100 text-sky-900' },
  ON_THE_WAY: { label: 'On the way', cls: 'bg-violet-100 text-violet-900' },
  DONE: { label: 'Done', cls: 'bg-emerald-100 text-emerald-900' },
  CANCELED: { label: 'Cancelled', cls: 'bg-gray-100 text-gray-700' },
  NO_SHOW: { label: 'Not home', cls: 'bg-rose-100 text-rose-900' },
};
// the next step(s) a person usually takes from each status (the backend allows a few more for mistakes)
const NEXT: Record<VisitStatus, VisitStatus[]> = {
  REQUESTED: ['CONFIRMED', 'CANCELED'],
  CONFIRMED: ['ON_THE_WAY', 'DONE', 'NO_SHOW', 'CANCELED'],
  ON_THE_WAY: ['DONE', 'NO_SHOW'],
  DONE: ['CONFIRMED'],
  CANCELED: ['REQUESTED'],
  NO_SHOW: ['CONFIRMED'],
};
const ACTION: Partial<Record<VisitStatus, string>> = {
  CONFIRMED: 'Confirmed by call',
  ON_THE_WAY: 'On the way',
  DONE: 'Visit done',
  NO_SHOW: 'Not home',
  CANCELED: 'Cancel',
  REQUESTED: 'Reopen',
};
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const dayLabel = (ymd: string, today: string) => {
  if (ymd === today) return 'Today';
  const d = new Date(`${ymd}T00:00:00Z`);
  const t = new Date(`${today}T00:00:00Z`);
  if (d.getTime() - t.getTime() === 86400_000) return 'Tomorrow';
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
};
const waLink = (phone: string) => `https://wa.me/88${phone}`;

function VisitCard({ v, today }: { v: HomeVisit; today: string }) {
  const [update, { isLoading }] = useUpdateHomeVisitMutation();
  const confirm = useConfirm();
  const [staff, setStaff] = useState(v.staffName ?? '');
  const [invoice, setInvoice] = useState(v.orderInvoice ?? '');
  const [note, setNote] = useState(v.adminNote ?? '');
  const [fee, setFee] = useState(v.feeCharged);
  useEffect(() => {
    setStaff(v.staffName ?? '');
    setInvoice(v.orderInvoice ?? '');
    setNote(v.adminNote ?? '');
    setFee(v.feeCharged);
  }, [v]);

  const run = async (body: Parameters<typeof update>[0], ok: string) => {
    try {
      await update(body).unwrap();
      toast.success(ok);
    } catch (e) {
      toast.error(apiErrorMessage(e, 'Could not save'));
    }
  };
  const move = async (to: VisitStatus) => {
    if (to === 'CANCELED' && !(await confirm({ title: `Cancel visit #${v.ref}?`, description: 'Tell the customer if they do not know yet.', confirmText: 'Cancel visit', danger: true }))) return;
    run({ id: v.id, status: to }, STATUS[to].label);
  };
  const dirty = staff !== (v.staffName ?? '') || invoice !== (v.orderInvoice ?? '') || note !== (v.adminNote ?? '') || fee !== v.feeCharged;
  const st = STATUS[v.status];

  return (
    <li className="rounded-xl border border-gray-200 bg-white p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', st.cls)}>{st.label}</span>
        <span className="text-sm font-semibold text-gray-900">
          {dayLabel(v.date, today)}, {v.slot.replace('-', ' - ')}
        </span>
        <span className="ml-auto text-[11px] text-gray-500">
          #{v.ref} · {v.source === 'CONSULTANT' ? 'from the guide' : v.source.toLowerCase()} · {v.lang === 'bn' ? 'Bangla' : 'English'}
        </span>
      </div>
      <div className="mt-2 grid gap-3 md:grid-cols-2">
        <div className="text-sm">
          <p className="font-semibold text-gray-900">{v.name}</p>
          <p className="text-gray-700">{v.phone}</p>
          <p className="text-gray-700">
            <strong>{v.area}</strong>, {v.address}
          </p>
          {v.note && <p className="mt-1 rounded bg-amber-50 p-1.5 text-[13px] text-amber-950">“{v.note}”</p>}
          <div className="mt-2 flex gap-2">
            <Button size="sm" variant="outline" asChild>
              <a href={`tel:${v.phone}`}>
                <Phone className="mr-1 h-3.5 w-3.5" /> Call
              </a>
            </Button>
            <Button size="sm" variant="outline" asChild>
              <a href={waLink(v.phone)} target="_blank" rel="noopener noreferrer">
                <MessageCircle className="mr-1 h-3.5 w-3.5" /> WhatsApp
              </a>
            </Button>
          </div>
        </div>
        <div className="text-sm">
          <p className="text-xs font-semibold text-gray-600">Bring</p>
          {v.tryItems.length ? (
            <ul className="mt-0.5 flex flex-wrap gap-1">
              {v.tryItems.map((t) => (
                <li key={t.slug} className="rounded-full bg-emerald-50 px-2 py-0.5 text-[12px] text-emerald-900">
                  {t.name}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[13px] text-gray-600">Nothing picked: bring a selection</p>
          )}
          {v.surprise && v.tryItems.length > 0 && <p className="mt-0.5 text-[12px] text-gray-500">+ others she may like</p>}
          <p className="mt-2 text-[12px] text-gray-600">
            Fee: {v.feeCharged === 0 ? 'free' : `৳${v.feeCharged}`} (regular ৳{v.feeRegular}){v.saleAmount != null && <> · sold ৳{v.saleAmount} (#{v.orderInvoice})</>}
            {v.result === 'NOT_SOLD' && ' · nothing bought'}
          </p>
        </div>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-4">
        <label className="block text-[11px] font-medium text-gray-600">
          Fragrance expert going
          <input value={staff} onChange={(e) => setStaff(e.target.value)} placeholder="Staff name" className="mt-0.5 h-9 w-full rounded-lg border border-gray-300 px-2 text-sm" />
        </label>
        <label className="block text-[11px] font-medium text-gray-600">
          Sale invoice
          <input value={invoice} onChange={(e) => setInvoice(e.target.value)} placeholder="e.g. KW1234" className="mt-0.5 h-9 w-full rounded-lg border border-gray-300 px-2 text-sm" />
        </label>
        <label className="block text-[11px] font-medium text-gray-600">
          Visit fee taken (৳)
          <input type="number" value={fee} onChange={(e) => setFee(Math.max(0, Math.round(Number(e.target.value) || 0)))} className="mt-0.5 h-9 w-full rounded-lg border border-gray-300 px-2 text-sm" />
        </label>
        <label className="block text-[11px] font-medium text-gray-600">
          Note for the team
          <input value={note} onChange={(e) => setNote(e.target.value)} className="mt-0.5 h-9 w-full rounded-lg border border-gray-300 px-2 text-sm" />
        </label>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {NEXT[v.status].map((to) => (
          <Button key={to} size="sm" variant={to === 'CANCELED' || to === 'NO_SHOW' ? 'ghost' : 'default'} disabled={isLoading} onClick={() => move(to)}>
            {ACTION[to]}
          </Button>
        ))}
        {v.status === 'DONE' && v.result !== 'SOLD' && v.result !== 'NOT_SOLD' && (
          <Button size="sm" variant="ghost" disabled={isLoading} onClick={() => run({ id: v.id, result: 'NOT_SOLD' }, 'Saved')}>
            Nothing bought
          </Button>
        )}
        {dirty && (
          <Button
            size="sm"
            variant="outline"
            className="ml-auto"
            disabled={isLoading}
            onClick={() =>
              run(
                {
                  id: v.id,
                  ...(staff !== (v.staffName ?? '') && { staffName: staff }),
                  ...(invoice !== (v.orderInvoice ?? '') && { orderInvoice: invoice }),
                  ...(note !== (v.adminNote ?? '') && { adminNote: note }),
                  ...(fee !== v.feeCharged && { feeCharged: fee }),
                },
                'Saved'
              )
            }
          >
            {isLoading && <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />} Save
          </Button>
        )}
      </div>
      {v.history.length > 1 && (
        <details className="mt-2 text-[11px] text-gray-500">
          <summary className="cursor-pointer">History</summary>
          <ul className="mt-1 space-y-0.5">
            {v.history.map((h, i) => (
              <li key={i}>
                {new Date(h.at).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} · {h.by}: {h.what}
              </li>
            ))}
          </ul>
        </details>
      )}
    </li>
  );
}

function SettingsSheet({ open, onClose, settings }: { open: boolean; onClose: () => void; settings: HomeSettings }) {
  const [save, { isLoading }] = useSaveHomeSettingsMutation();
  const confirm = useConfirm();
  const [f, setF] = useState(settings);
  const [slots, setSlots] = useState(settings.slots.join(', '));
  const [areas, setAreas] = useState(settings.areas.join('\n'));
  useEffect(() => {
    if (open) {
      setF(settings);
      setSlots(settings.slots.join(', '));
      setAreas(settings.areas.join('\n'));
    }
  }, [open, settings]);
  const set = <K extends keyof HomeSettings>(k: K, v: HomeSettings[K]) => setF((x) => ({ ...x, [k]: v }));

  const submit = async () => {
    if (f.live && !settings.live && !(await confirm({ title: 'Open home visits to every customer?', description: 'Anyone in Dhaka city can then ask for a visit on the website.', confirmText: 'Open it' }))) return;
    try {
      await save({
        live: f.live,
        name: f.name,
        nameBn: f.nameBn,
        regularFee: f.regularFee,
        fee: f.fee,
        feeNote: f.feeNote,
        feeNoteBn: f.feeNoteBn,
        slots: slots.split(/[,\n]/).map((s) => s.trim().replace(/\s+/g, '')).filter(Boolean),
        daysAhead: f.daysAhead,
        minNoticeHours: f.minNoticeHours,
        maxPerSlot: f.maxPerSlot,
        maxTryItems: f.maxTryItems,
        offDays: f.offDays,
        areas: areas.split('\n').map((s) => s.trim()).filter(Boolean),
      }).unwrap();
      toast.success('Saved');
      onClose();
    } catch (e) {
      toast.error(apiErrorMessage(e, 'Could not save'));
    }
  };

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
        <SheetHeader className="border-b p-4">
          <SheetTitle>Home visit settings</SheetTitle>
        </SheetHeader>
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          <label className="flex items-center gap-2 text-sm font-medium">
            <Switch checked={f.live} onCheckedChange={(v) => set('live', v)} /> Open to every customer
          </label>
          <p className="-mt-2 text-xs text-gray-500">Off: only staff with the preview link can book.</p>
          <label className="block text-xs font-medium text-gray-700">
            Name customers see (English pages)
            <input value={f.name} onChange={(e) => set('name', e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-gray-300 px-3 text-sm" />
          </label>
          <label className="block text-xs font-medium text-gray-700">
            Name on Bangla pages
            <input value={f.nameBn} onChange={(e) => set('nameBn', e.target.value)} placeholder="খুশবুওয়ালা অ্যাট হোম" className="mt-1 h-10 w-full rounded-lg border border-gray-300 px-3 text-sm" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <Num label="Regular fee (৳)" value={f.regularFee} onChange={(n) => set('regularFee', n)} hint="shown crossed out when the fee is lower" />
            <Num label="Fee now (৳)" value={f.fee} onChange={(n) => set('fee', n)} hint="0 = free; paid with the purchase" />
          </div>
          <label className="block text-xs font-medium text-gray-700">
            Note next to the fee
            <input value={f.feeNote} onChange={(e) => set('feeNote', e.target.value)} placeholder="Free during launch" className="mt-1 h-10 w-full rounded-lg border border-gray-300 px-3 text-sm" />
          </label>
          <label className="block text-xs font-medium text-gray-700">
            Note next to the fee (Bangla pages)
            <input value={f.feeNoteBn} onChange={(e) => set('feeNoteBn', e.target.value)} placeholder="লঞ্চ অফারে ফ্রি" className="mt-1 h-10 w-full rounded-lg border border-gray-300 px-3 text-sm" />
          </label>
          <label className="block text-xs font-medium text-gray-700">
            Time windows (24-hour, Dhaka time, comma separated)
            <input value={slots} onChange={(e) => setSlots(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-gray-300 px-3 font-mono text-sm" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <Num label="Bookable days ahead" value={f.daysAhead} onChange={(n) => set('daysAhead', n)} />
            <Num label="Notice needed (hours)" value={f.minNoticeHours} onChange={(n) => set('minNoticeHours', n)} />
            <Num label="Visits per time window" value={f.maxPerSlot} onChange={(n) => set('maxPerSlot', n)} hint="= fragrance experts working" />
            <Num label="Most scents a customer can ask for" value={f.maxTryItems} onChange={(n) => set('maxTryItems', n)} />
          </div>
          <div>
            <p className="text-xs font-medium text-gray-700">Days with no visits</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {DAYS.map((d, i) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => set('offDays', f.offDays.includes(i) ? f.offDays.filter((x) => x !== i) : [...f.offDays, i])}
                  className={cn('rounded-full border px-3 py-1 text-xs font-semibold', f.offDays.includes(i) ? 'border-rose-600 bg-rose-50 text-rose-800' : 'border-gray-300 text-gray-700')}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
          <label className="block text-xs font-medium text-gray-700">
            Areas we visit (one per line)
            <textarea value={areas} onChange={(e) => setAreas(e.target.value)} rows={8} className="mt-1 w-full rounded-lg border border-gray-300 p-3 text-sm" />
          </label>
        </div>
        <div className="border-t p-4">
          <Button className="w-full" onClick={submit} disabled={isLoading}>
            {isLoading && <Loader2 className="mr-1 h-4 w-4 animate-spin" />} Save settings
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export default function VisitsTab({ isSuperAdmin }: { isSuperAdmin: boolean }) {
  const [view, setView] = useState<'upcoming' | 'past' | 'all'>('upcoming');
  const { data, isLoading } = useGetHomeVisitsQuery(view, { pollingInterval: 120_000 });
  const [settingsOpen, setSettingsOpen] = useState(false);

  if (isLoading || !data) return <Skeleton className="h-64" />;
  const s = data.settings;
  const c = data.counts;

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap items-center gap-3">
          <span className={cn('rounded-full px-2.5 py-1 text-xs font-semibold', s.live ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800')}>
            {s.live ? 'LIVE for all customers' : 'Preview only'}
          </span>
          <span className="text-sm text-gray-700">
            Fee now <strong>{s.fee === 0 ? 'free' : `৳${s.fee}`}</strong> (regular ৳{s.regularFee}) · {s.slots.length} time windows · {s.maxPerSlot} visit(s) each · {s.areas.length} areas
          </span>
          {isSuperAdmin && (
            <Button size="sm" variant="outline" className="ml-auto" onClick={() => setSettingsOpen(true)}>
              <Settings2 className="mr-1 h-3.5 w-3.5" /> Settings
            </Button>
          )}
        </div>
        <dl className="mt-3 grid grid-cols-3 gap-3 text-sm sm:grid-cols-6">
          {(['REQUESTED', 'CONFIRMED', 'ON_THE_WAY'] as VisitStatus[]).map((k) => (
            <div key={k}>
              <dt className="text-xs text-gray-500">{STATUS[k].label}</dt>
              <dd className="text-lg font-bold">{c[k] ?? 0}</dd>
            </div>
          ))}
          <div>
            <dt className="text-xs text-gray-500">Done</dt>
            <dd className="text-lg font-bold">{data.results.done}</dd>
          </div>
          <div>
            <dt className="text-xs text-gray-500">Bought something</dt>
            <dd className="text-lg font-bold">
              {data.results.sold}
              {data.results.done > 0 && <span className="ml-1 text-xs font-normal text-gray-500">{Math.round((data.results.sold / data.results.done) * 100)}%</span>}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-gray-500">Sales from visits</dt>
            <dd className="text-lg font-bold">৳{data.results.sales.toLocaleString('en-US')}</dd>
          </div>
        </dl>
      </Card>

      <div className="flex gap-1">
        {(['upcoming', 'past', 'all'] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setView(k)}
            className={cn('rounded-full px-3 py-1.5 text-sm font-semibold capitalize', view === k ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-100')}
          >
            {k === 'upcoming' ? 'To do' : k}
          </button>
        ))}
      </div>
      {data.visits.length === 0 ? (
        <p className="rounded-xl border border-dashed border-gray-300 p-6 text-center text-sm text-gray-500">No visits here.</p>
      ) : (
        <ul className="space-y-3">
          {data.visits.map((v) => (
            <VisitCard key={v.id} v={v} today={data.today} />
          ))}
        </ul>
      )}
      {isSuperAdmin && <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} settings={s} />}
    </div>
  );
}
