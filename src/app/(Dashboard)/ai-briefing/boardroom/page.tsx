'use client';

// Weekly boardroom (Phase 3 stage 6). Super Admin only: it shows margins worked out from cost prices.
// On Saturday the worker reviews the business week (Saturday to Friday) that ended the day before: the figures
// (worked out by the backend and the worker, shown exactly as given), what the week's actions and last week's moves
// did, and three to five moves for next week. A move that is an ad or discount change also has an action card,
// approved on the AI Daily Briefing page like every other card. Nothing here changes the shop by itself.
// Phone: one column, the moves right after the headline. Wide screens (xl): the review on the left, the moves and
// the scorecard in a rail on the right.
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import {
  ArrowLeft,
  BarChart3,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Gavel,
  Loader2,
  Megaphone,
  Package,
  PackageX,
  Presentation,
  RotateCcw,
  SkipForward,
  Target,
  TriangleAlert,
  Users,
  Zap,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { apiErrorMessage, apiErrorStatus } from '@/lib/apiError';
import { cn } from '@/lib/utils';
import { useAuth } from '@/redux/store/hooks/useAuth';
import { useGetAiWeeklyListQuery, useGetAiWeeklyQuery, useUpdateAiWeeklyMoveMutation } from '@/redux/store/api/aiBriefing/aiBriefingApi';
import type {
  AiActionStatus,
  WeeklyActionRow,
  WeeklyAd,
  WeeklyAdVerdict,
  WeeklyCard,
  WeeklyDistrictRow,
  WeeklyFigures,
  WeeklyListItem,
  WeeklyMove,
  WeeklyProductRow,
  WeeklyReport,
  WeeklyScore,
  WeeklySectionKey,
  WeeklyTile,
  WeeklyVerdict,
  WeeklyWork,
} from '@/types/aiBriefing.types';
import { Card, Chip, Section, dayTime, prettyDay, type Tone } from '../_components/parts';

const VERDICT: Record<WeeklyVerdict, { label: string; tone: Tone }> = {
  WORKED: { label: 'Worked', tone: 'green' },
  MIXED: { label: 'Mixed', tone: 'amber' },
  DID_NOT_WORK: { label: 'Did not work', tone: 'red' },
  TOO_EARLY: { label: 'Too early', tone: 'blue' },
  NOT_DONE: { label: 'Not done', tone: 'gray' },
};

const AD_VERDICT: Record<WeeklyAdVerdict, { label: string; tone: Tone; hint: string }> = {
  TIRED: { label: 'Tired', tone: 'red', hint: 'needs a new picture or video' },
  WATCH: { label: 'Watch', tone: 'amber', hint: 'one sign of wear' },
  NEW: { label: 'New', tone: 'blue', hint: 'not enough earlier weeks to compare' },
  FRESH: { label: 'Fresh', tone: 'green', hint: 'no sign of wear' },
};

const CARD_STATUS: Record<AiActionStatus, { label: string; tone: Tone }> = {
  PROPOSED: { label: 'Card waiting for you', tone: 'amber' },
  EXECUTING: { label: 'Card running', tone: 'blue' },
  EXECUTED: { label: 'Card carried out', tone: 'green' },
  FAILED: { label: 'Card failed', tone: 'red' },
  REJECTED: { label: 'Card rejected', tone: 'gray' },
  EXPIRED: { label: 'Card expired', tone: 'gray' },
  REVERTED: { label: 'Card undone', tone: 'gray' },
};

const SECTION: Record<WeeklySectionKey, { title: string; icon: LucideIcon; iconClass: string }> = {
  sales: { title: 'Sales and profit', icon: BarChart3, iconClass: 'text-emerald-600' },
  products: { title: 'Products and margins', icon: Package, iconClass: 'text-violet-600' },
  customers: { title: 'Customers', icon: Users, iconClass: 'text-blue-600' },
  returns: { title: 'Returns by district', icon: PackageX, iconClass: 'text-red-600' },
  ads: { title: 'Facebook ads', icon: Megaphone, iconClass: 'text-sky-600' },
  operations: { title: "The shop's work", icon: ClipboardList, iconClass: 'text-gray-600' },
};
const SECTION_ORDER: WeeklySectionKey[] = ['sales', 'products', 'customers', 'returns', 'ads', 'operations'];

/** "CALL NO_ANSWER" -> "call no answer"; mixed-case labels ("AI drafts") are kept as written. */
const words = (s: string) => (s === s.toUpperCase() ? s.toLowerCase() : s).replace(/_/g, ' ');
const weekLabel = (ws: string, we: string) => `${prettyDay(ws)} – ${prettyDay(we)}`;

// ---------------------------------------------------------------- week picker

function WeekPicker({
  list,
  selected,
  disabled,
  onSelect,
}: {
  list: WeeklyListItem[];
  selected: string | undefined;
  disabled: boolean;
  onSelect: (weekEnd: string) => void;
}) {
  if (!list.length || !selected) return null;
  const i = list.findIndex((w) => w.weekEnd === selected);
  const older = i >= 0 ? list[i + 1] : undefined;
  const newer = i > 0 ? list[i - 1] : undefined;
  return (
    <div className="flex items-center gap-1">
      <Button variant="outline" size="icon-sm" aria-label="Older week" disabled={disabled || !older} onClick={() => older && onSelect(older.weekEnd)}>
        <ChevronLeft />
      </Button>
      <select
        aria-label="Week"
        className="h-8 max-w-[16rem] rounded-md border bg-white px-2 text-sm max-md:h-10"
        value={selected}
        onChange={(e) => onSelect(e.target.value)}
        disabled={disabled}
      >
        {list.map((w) => (
          <option key={w.weekEnd} value={w.weekEnd}>
            {weekLabel(w.weekStart, w.weekEnd)}
          </option>
        ))}
      </select>
      <Button variant="outline" size="icon-sm" aria-label="Newer week" disabled={disabled || !newer} onClick={() => newer && onSelect(newer.weekEnd)}>
        <ChevronRight />
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------- the figures at the top

function changeTone(t: WeeklyTile): Tone {
  if (!t.change || t.better === 'neutral') return 'gray';
  const up = t.change.startsWith('+');
  const down = t.change.startsWith('-');
  if (!up && !down) return 'gray';
  return (t.better === 'up') === up ? 'green' : 'red';
}

function Tiles({ tiles }: { tiles: WeeklyTile[] }) {
  if (!tiles.length) return null;
  return (
    <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-3 xl:grid-cols-5">
      {tiles.map((t, i) => (
        <div
          key={t.label}
          className={cn(
            'flex min-w-0 flex-col gap-1 rounded-xl border bg-white p-3 shadow-sm',
            // an odd count: on a phone the last tile takes the whole row
            i === tiles.length - 1 && tiles.length % 2 === 1 && 'col-span-2 md:col-span-1',
          )}
        >
          <span className="truncate text-xs font-medium text-gray-600">{t.label}</span>
          <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="truncate text-xl font-bold leading-tight text-gray-900 xl:text-2xl">{t.value}</span>
            {t.change && <Chip tone={changeTone(t)}>{t.change}</Chip>}
          </span>
          {t.note && <span className="line-clamp-2 text-xs text-gray-500">{t.note}</span>}
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- next week's moves

function MoveRow({ report, move, index, card }: { report: WeeklyReport; move: WeeklyMove; index: number; card?: WeeklyCard }) {
  const [update, { isLoading }] = useUpdateAiWeeklyMoveMutation();
  const set = async (status: WeeklyMove['status']) => {
    try {
      await update({ id: report.id, index, status }).unwrap();
    } catch (e) {
      toast.error(apiErrorMessage(e, apiErrorStatus(e) === 409 ? 'This review changed a moment ago. Refresh and try again.' : 'Could not update the move'));
    }
  };
  const open = move.status === 'OPEN';
  const done = move.status === 'DONE';
  const cardStatus = card ? CARD_STATUS[card.status] : null;
  return (
    <li className={cn('flex flex-col gap-2 rounded-xl border p-3', open ? 'bg-white shadow-sm' : 'bg-gray-50')}>
      <div className="flex items-start gap-3">
        <span
          className={cn(
            'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold',
            done ? 'bg-emerald-500 text-white' : open ? 'bg-amber-100 text-amber-800' : 'bg-gray-200 text-gray-500',
          )}
        >
          {done ? <Check className="h-4 w-4" /> : index + 1}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className={cn('break-words font-semibold text-gray-900', !open && 'text-gray-500 line-through')}>{move.title}</span>
            <Chip>{move.area}</Chip>
            {move.status === 'SKIPPED' && <Chip>Skipped</Chip>}
          </div>
          {move.why && <p className="mt-1 whitespace-pre-wrap break-words text-sm text-gray-700">{move.why}</p>}
        </div>
      </div>
      {(move.metric || move.expect) && (
        <div className="flex items-start gap-2 rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-700">
          <Target className="mt-0.5 h-4 w-4 shrink-0 text-gray-500" />
          <span className="min-w-0 break-words">
            {move.metric && <span className="font-medium text-gray-900">{move.metric}</span>}
            {move.metric && move.expect && ': '}
            {move.expect}
          </span>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs text-gray-500">
          {card && cardStatus && (
            <Link href="/ai-briefing#actions" className="inline-flex items-center gap-1 hover:underline">
              <Zap className="h-3.5 w-3.5 text-amber-600" />
              <Chip tone={cardStatus.tone}>{cardStatus.label}</Chip>
            </Link>
          )}
          {move.actionKey && !card && <Chip>Action card not found</Chip>}
          {!open && move.doneByName && (
            <span>
              {done ? 'Done' : 'Skipped'} by {move.doneByName}
              {move.doneAt ? `, ${dayTime(move.doneAt)}` : ''}
            </span>
          )}
          {move.note && <span className="italic">“{move.note}”</span>}
        </div>
        <div className="flex shrink-0 gap-1">
          {open ? (
            <>
              <Button size="sm" variant="ghost" className="text-gray-600" disabled={isLoading} onClick={() => set('SKIPPED')}>
                <SkipForward /> Skip
              </Button>
              <Button size="sm" variant="outline" disabled={isLoading} onClick={() => set('DONE')}>
                {isLoading ? <Loader2 className="animate-spin" /> : <Check />} Done
              </Button>
            </>
          ) : (
            <Button size="sm" variant="ghost" className="text-gray-600" disabled={isLoading} onClick={() => set('OPEN')}>
              {isLoading ? <Loader2 className="animate-spin" /> : <RotateCcw />} Reopen
            </Button>
          )}
        </div>
      </div>
    </li>
  );
}

function Moves({ report }: { report: WeeklyReport }) {
  const open = report.moves.filter((m) => m.status === 'OPEN').length;
  const finished = report.moves.length - open;
  const byKey = new Map(report.cards.map((c) => [c.key, c]));
  return (
    <Section
      id="moves"
      icon={Target}
      iconClass="text-amber-600"
      title="Moves for this week"
      badge={open > 0 && <Chip tone="amber">{open} open</Chip>}
      right={report.moves.length > 0 && <span className="text-xs text-gray-500">{finished} of {report.moves.length} ticked off</span>}
    >
      {report.moves.length > 0 && (
        <div className="h-1.5 overflow-hidden rounded-full bg-gray-200" role="progressbar" aria-valuemin={0} aria-valuemax={report.moves.length} aria-valuenow={finished}>
          <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${(finished / report.moves.length) * 100}%` }} />
        </div>
      )}
      {report.moves.length ? (
        <ol className="flex flex-col gap-2">
          {report.moves.map((m, i) => (
            <MoveRow key={`${i}-${m.title}`} report={report} move={m} index={i} card={m.actionKey ? byKey.get(m.actionKey) : undefined} />
          ))}
        </ol>
      ) : (
        <Card className="text-sm text-gray-500">No moves this week.</Card>
      )}
      <p className="px-1 text-xs text-gray-500">
        A move with an action card is approved or rejected on the{' '}
        <Link href="/ai-briefing#actions" className="font-medium text-gray-700 underline">
          AI Daily Briefing
        </Link>{' '}
        page. Ticking a move off here changes nothing in the shop.
      </p>
    </Section>
  );
}

// ---------------------------------------------------------------- last week, judged

const humanKey = (k: string) =>
  words(k)
    .replace(/^per day in the /, '')
    .replace(/ from it$/, ' since');

function Measured({ m }: { m: NonNullable<WeeklyActionRow['measured']> }) {
  const entries = Object.entries(m);
  const blocks = entries.filter((e): e is [string, Record<string, string | null>] => typeof e[1] === 'object' && e[1] !== null);
  const plain = entries.filter(([, v]) => typeof v !== 'object' || v === null);
  const rows = blocks.length ? Object.keys(blocks[0][1]) : [];
  return (
    <div className="flex flex-col gap-2">
      {plain.length > 0 && (
        <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 text-xs">
          {plain.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-gray-500">{words(k)}</dt>
              <dd className="text-right font-medium text-gray-800">{String(v)}</dd>
            </div>
          ))}
        </dl>
      )}
      {blocks.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[18rem] text-xs">
            <thead>
              <tr className="text-left text-gray-500">
                <th className="py-1 pr-2 font-medium">A day</th>
                {blocks.map(([k]) => (
                  <th key={k} className="py-1 pl-2 text-right font-medium">
                    {humanKey(k)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r} className="border-t">
                  <td className="py-1 pr-2 text-gray-600">{r.replace(/ a day$/, '')}</td>
                  {blocks.map(([k, v]) => (
                    <td key={k} className="py-1 pl-2 text-right font-medium text-gray-900">
                      {v[r] ?? '–'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Scorecard({ scorecard, actions }: { scorecard: WeeklyScore[]; actions: WeeklyActionRow[] }) {
  const measured = actions.filter((a) => a.measured && Object.keys(a.measured).length);
  return (
    <Section id="scorecard" icon={Gavel} iconClass="text-violet-600" title="Last week, judged">
      {scorecard.length ? (
        <ul className="flex flex-col gap-2">
          {scorecard.map((s, i) => {
            const v = VERDICT[s.verdict] ?? VERDICT.NOT_DONE;
            return (
              <li key={`${i}-${s.subject}`} className="rounded-xl border bg-white p-3 shadow-sm">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <Chip tone={v.tone}>{v.label}</Chip>
                  <span className="min-w-0 break-words font-medium text-gray-900">{s.subject}</span>
                  <span className="text-xs text-gray-400">{s.kind === 'MOVE' ? 'last week’s move' : 'action card'}</span>
                </div>
                {s.note && <p className="mt-1 whitespace-pre-wrap break-words text-sm text-gray-600">{s.note}</p>}
              </li>
            );
          })}
        </ul>
      ) : (
        <Card className="text-sm text-gray-500">Nothing from last week to judge.</Card>
      )}
      {measured.length > 0 && (
        <Card className="flex flex-col gap-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-gray-900">
            <ClipboardCheck className="h-4 w-4 text-gray-500" /> What was measured
          </h3>
          {measured.map((a, i) => (
            <div key={`${i}-${a.title}`} className="flex flex-col gap-1.5 border-t pt-3 first:border-t-0 first:pt-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                <span className="min-w-0 break-words font-medium text-gray-900">{a.title}</span>
                <span className="text-xs text-gray-500">
                  {a.status}
                  {a.carried_out_on ? ` on ${prettyDay(a.carried_out_on)}` : ''}
                </span>
              </div>
              {a.measured && <Measured m={a.measured} />}
            </div>
          ))}
        </Card>
      )}
    </Section>
  );
}

// ---------------------------------------------------------------- the week in words, with its tables

function ProductList({ title, rows }: { title: string; rows: WeeklyProductRow[] }) {
  if (!rows.length) return null;
  return (
    <div className="flex flex-col gap-1.5">
      <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-500">{title}</h4>
      <ul className="divide-y rounded-lg border">
        {rows.map((r, i) => (
          <li key={`${i}-${r.name}`} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 px-3 py-2 text-sm">
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="truncate font-medium text-gray-900">{r.name}</span>
              {r.kind === 'combo' && <Chip>combo</Chip>}
              {r.units_with_no_cost > 0 && <Chip tone="amber">{r.units_with_no_cost} with no cost</Chip>}
            </span>
            <span className="flex shrink-0 items-center gap-3 text-xs text-gray-600">
              <span>
                {r.units} units{r.units_week_before !== null && r.units_week_before !== undefined ? ` (${r.units_week_before} before)` : ''}
              </span>
              <span>{r.sales}</span>
              <span className="w-12 text-right font-semibold text-gray-900">{r.margin ?? '–'}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const rateOf = (s: string | null) => (s ? Number.parseFloat(s) : NaN);

function DistrictList({ d }: { d: NonNullable<WeeklyFigures['districts']> }) {
  const all = [...d.rows, d.all];
  const max = Math.max(1, ...all.map((r) => rateOf(r.return_rate)).filter((n) => Number.isFinite(n)));
  const row = (r: WeeklyDistrictRow, total = false) => {
    const rate = rateOf(r.return_rate);
    return (
      <li key={r.district} className={cn('flex flex-col gap-1 px-3 py-2 text-sm', total && 'bg-gray-50')}>
        <div className="flex items-center justify-between gap-3">
          <span className={cn('truncate', total ? 'font-semibold text-gray-900' : 'font-medium text-gray-800')}>{r.district}</span>
          <span className="flex shrink-0 items-center gap-3 text-xs text-gray-600">
            <span>{r.shipped} sent</span>
            <span>{r.came_back} back</span>
            <span className="w-12 text-right font-semibold text-gray-900">{r.return_rate ?? '–'}</span>
          </span>
        </div>
        {Number.isFinite(rate) && (
          <div className="h-1 overflow-hidden rounded-full bg-gray-100">
            <div className={cn('h-full rounded-full', rate >= 15 ? 'bg-red-500' : rate >= 8 ? 'bg-amber-500' : 'bg-emerald-500')} style={{ width: `${(rate / max) * 100}%` }} />
          </div>
        )}
      </li>
    );
  };
  return (
    <div className="flex flex-col gap-1.5">
      <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-500">Orders placed {d.orders_placed.replace(' to ', ' – ')}</h4>
      <ul className="divide-y rounded-lg border">
        {d.rows.map((r) => row(r))}
        {row(d.all, true)}
      </ul>
      {d.cancelled_before_shipping ? <p className="text-xs text-gray-500">{d.cancelled_before_shipping} more were cancelled before shipping.</p> : null}
    </div>
  );
}

function AdList({ ads }: { ads: WeeklyAd[] }) {
  if (!ads.length) return null;
  return (
    <ul className="flex flex-col gap-2">
      {ads.map((a, i) => {
        const v = AD_VERDICT[a.verdict] ?? AD_VERDICT.NEW;
        return (
          <li key={`${i}-${a.ad}`} className="flex flex-col gap-2 rounded-lg border p-3">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <Chip tone={v.tone}>{v.label}</Chip>
              <span className="min-w-0 break-words text-sm font-medium text-gray-900">{a.ad}</span>
              <span className="text-xs text-gray-400">{v.hint}</span>
            </div>
            {a.reasons.length > 0 && (
              <ul className="list-disc pl-5 text-xs text-gray-600">
                {a.reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            )}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[26rem] text-xs">
                <thead>
                  <tr className="text-left text-gray-500">
                    <th className="py-1 pr-2 font-medium">Week from</th>
                    <th className="py-1 pl-2 text-right font-medium">Spend</th>
                    <th className="py-1 pl-2 text-right font-medium">Seen (times each)</th>
                    <th className="py-1 pl-2 text-right font-medium">Click rate</th>
                    <th className="py-1 pl-2 text-right font-medium">Per click</th>
                  </tr>
                </thead>
                <tbody>
                  {a.weeks.map((w) => (
                    <tr key={w.from} className="border-t">
                      <td className="py-1 pr-2 text-gray-600">{prettyDay(w.from)}</td>
                      <td className="py-1 pl-2 text-right text-gray-900">{w.spend}</td>
                      <td className="py-1 pl-2 text-right text-gray-900">{w.frequency ?? '–'}</td>
                      <td className="py-1 pl-2 text-right text-gray-900">{w.link_click_rate ?? '–'}</td>
                      <td className="py-1 pl-2 text-right text-gray-900">{w.cost_per_link_click ?? '–'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function Counts({ title, counts }: { title: string; counts?: Record<string, number> }) {
  const entries = Object.entries(counts ?? {}).filter(([, n]) => n > 0);
  if (!entries.length) return null;
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-medium text-gray-500">{title}</span>
      <div className="flex flex-wrap gap-1.5">
        {entries.map(([k, n]) => (
          <span key={k} className="rounded-md border bg-gray-50 px-2 py-0.5 text-xs text-gray-700">
            {words(k)} <span className="font-semibold text-gray-900">{n}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

function WorkCounts({ w }: { w: WeeklyWork }) {
  const inbox = w.inbox ?? {};
  return (
    <div className="flex flex-col gap-2.5">
      <Counts title="Morning briefing tasks" counts={w.briefingTasks} />
      <Counts title="Growth-list calls" counts={w.growthFollowUps} />
      <Counts title="Page posts" counts={w.pagePosts} />
      <Counts title="Watchdog alerts" counts={w.watchdogAlerts?.bySeverity} />
      {(inbox.repliesSent || inbox.aiDrafts) ? (
        <Counts title="Inbox" counts={{ 'replies sent': inbox.repliesSent ?? 0, 'AI drafts': inbox.aiDrafts ?? 0 }} />
      ) : null}
      {(w.watchdogAlerts?.critical ?? []).length > 0 && (
        <ul className="list-disc pl-5 text-xs text-red-700">
          {(w.watchdogAlerts?.critical ?? []).map((t, i) => (
            <li key={`${i}-${t}`}>{t}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SectionData({ k, f }: { k: WeeklySectionKey; f: WeeklyFigures }) {
  if (k === 'products' && f.products)
    return (
      <div className="flex flex-col gap-3">
        <ProductList title="Sold most" rows={f.products.top} />
        <ProductList title="Thinnest margins" rows={f.products.thinnest_margins} />
      </div>
    );
  if (k === 'returns' && f.districts) return <DistrictList d={f.districts} />;
  if (k === 'ads' && f.ads?.length) return <AdList ads={f.ads} />;
  if (k === 'operations' && f.work) return <WorkCounts w={f.work} />;
  return null;
}

const hasData = (k: WeeklySectionKey, f: WeeklyFigures) =>
  (k === 'products' && !!f.products) || (k === 'returns' && !!f.districts) || (k === 'ads' && !!f.ads?.length) || (k === 'operations' && !!f.work);

function WeekInWords({ report }: { report: WeeklyReport }) {
  const text = new Map(report.sections.map((s) => [s.key, s.text]));
  const keys = SECTION_ORDER.filter((k) => text.get(k) || hasData(k, report.figures));
  if (!keys.length) return null;
  return (
    <div className="flex flex-col gap-4">
      {keys.map((k) => {
        const s = SECTION[k];
        return (
          <Section key={k} id={`week-${k}`} icon={s.icon} iconClass={s.iconClass} title={s.title}>
            <Card className="flex flex-col gap-3">
              {text.get(k) && <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-700">{text.get(k)}</p>}
              <SectionData k={k} f={report.figures} />
            </Card>
          </Section>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- the page

function Review({ report }: { report: WeeklyReport }) {
  const f = report.figures ?? {};
  const problems = f.problems ?? [];
  return (
    <>
      <Tiles tiles={f.tiles ?? []} />
      <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(380px,460px)] xl:items-start xl:gap-8">
        <div className="flex min-w-0 flex-col gap-6 xl:col-start-1 xl:row-start-1">
          <Card className="flex flex-col gap-2 border-amber-200 bg-amber-50/40">
            <h2 className="text-lg font-bold leading-snug text-gray-900 sm:text-xl">{report.headline}</h2>
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-700">{report.summary}</p>
            {problems.length > 0 && (
              <p className="flex items-start gap-2 rounded-lg bg-amber-100/70 px-3 py-2 text-xs text-amber-900">
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>Missing this week: {problems.join('; ')}</span>
              </p>
            )}
          </Card>
          {/* On a phone the moves come right after the headline; on a wide screen they are in the rail. */}
          <div className="xl:hidden">
            <Moves report={report} />
          </div>
          <WeekInWords report={report} />
        </div>
        <div className="flex min-w-0 flex-col gap-6 xl:col-start-2 xl:row-start-1">
          <div className="hidden xl:block">
            <Moves report={report} />
          </div>
          <Scorecard scorecard={report.scorecard} actions={f.actions ?? []} />
        </div>
      </div>
      <p className="px-1 text-xs text-gray-400">
        Written {dayTime(report.createdAt)}
        {report.updatedAt !== report.createdAt ? `, updated ${dayTime(report.updatedAt)}` : ''}
        {report.model ? ` · ${report.model}` : ''}
        {report.costUsd !== null ? ` · $${report.costUsd.toFixed(3)}` : ''}. Every figure comes from the shop&apos;s records and Meta; the AI only wrote the words.
      </p>
    </>
  );
}

function Boardroom() {
  const { data: list, isLoading: listLoading } = useGetAiWeeklyListQuery(12);
  const [weekEnd, setWeekEnd] = useState('');
  const { data: report, isLoading, isFetching, error } = useGetAiWeeklyQuery(weekEnd || 'latest');
  const missing = !!error && apiErrorStatus(error) === 404;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-1 py-3 sm:gap-5 sm:px-3 sm:py-5 xl:max-w-7xl">
      <header className="flex flex-wrap items-start justify-between gap-3 px-1">
        <div className="flex min-w-0 flex-col gap-0.5">
          <Link href="/ai-briefing" className="mb-1 inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800">
            <ArrowLeft className="h-3.5 w-3.5" /> AI Daily Briefing
          </Link>
          <h1 className="flex items-center gap-2 text-xl font-bold text-gray-900 sm:text-2xl">
            <Presentation className="h-5 w-5 text-amber-600 sm:h-6 sm:w-6" /> Weekly boardroom
          </h1>
          <p className="text-sm text-gray-500">
            {report ? weekLabel(report.weekStart, report.weekEnd) : 'Saturday to Friday'} · written every Saturday afternoon
          </p>
        </div>
        <WeekPicker list={list ?? []} selected={report?.weekEnd} disabled={listLoading || isFetching} onSelect={setWeekEnd} />
      </header>

      {isLoading ? (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-5">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-24 rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-48 rounded-xl" />
        </div>
      ) : report ? (
        <Review report={report} />
      ) : (
        <Card className="flex flex-col items-center gap-2 py-10 text-center">
          <Presentation className="h-8 w-8 text-gray-300" />
          <p className="text-sm font-medium text-gray-700">
            {missing ? apiErrorMessage(error, 'No weekly review yet.') : apiErrorMessage(error, 'Could not load the weekly review.')}
          </p>
          <p className="max-w-md text-xs text-gray-500">
            Every Saturday at 12:30 the AI reviews the week that ended on Friday and suggests what to do next week.
          </p>
        </Card>
      )}
    </div>
  );
}

export default function WeeklyBoardroomPage() {
  const { user } = useAuth();
  if (user && user.role !== 'SUPER_ADMIN')
    return <p className="mx-auto max-w-3xl px-3 py-10 text-center text-sm text-gray-600">The weekly boardroom is for the Super Admin only.</p>;
  return <Boardroom />;
}
