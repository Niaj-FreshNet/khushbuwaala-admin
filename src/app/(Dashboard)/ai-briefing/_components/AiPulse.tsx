'use client';

// The watchdog: what the latest 2-hourly check found. The worker reads the shop, the ads, Messenger and the
// website every 2 hours from 11:00 to 23:00 Dhaka; fixed rules decide the alerts, Haiku writes the note.
// An alert stays until a later check no longer finds it. "Seen it" keeps it listed, quietly, unless it gets worse.
import { useState } from 'react';
import { toast } from 'sonner';
import { Activity, AlertTriangle, CheckCircle2, ChevronRight, Clock, Eye, Info, Loader2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { apiErrorMessage } from '@/lib/apiError';
import { formatNumber } from '@/lib/money';
import { cn } from '@/lib/utils';
import { useAckAiAlertMutation, useGetAiPulseQuery } from '@/redux/store/api/aiBriefing/aiBriefingApi';
import type { AiAlert, AiAlertSeverity } from '@/types/aiBriefing.types';
import { Card, Chip, Section, TONE, clock, dayTime, type Tone } from './parts';

const DHAKA_MS = 6 * 3_600_000;

/** When the latest check should have run: 11:00, 13:00 … 23:00 Dhaka (before 11:00, yesterday's 23:00). */
const lastSlot = (now: number) => {
  const d = new Date(now + DHAKA_MS); // Dhaka wall clock, read with the UTC getters
  let h = d.getUTCHours();
  const slot = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  if (h < 11) return slot - 3_600_000 - DHAKA_MS; // 23:00 the day before
  if (h % 2 === 0) h -= 1;
  return slot + h * 3_600_000 - DHAKA_MS;
};

const SEVERITY: Record<AiAlertSeverity, { text: string; plural: string; tone: Tone; edge: string; Icon: typeof Info }> = {
  CRITICAL: { text: 'Urgent', plural: 'urgent', tone: 'red', edge: 'border-l-red-500', Icon: AlertTriangle },
  WARN: { text: 'Warning', plural: 'warnings', tone: 'amber', edge: 'border-l-amber-500', Icon: AlertTriangle },
  INFO: { text: 'Note', plural: 'notes', tone: 'gray', edge: 'border-l-gray-300', Icon: Info },
};
const ORDER: AiAlertSeverity[] = ['CRITICAL', 'WARN', 'INFO'];

const show = (v: string | number | null) => (typeof v === 'number' ? formatNumber(v) : v === null || v === '' ? 'n/a' : v);

function AlertRow({ a }: { a: AiAlert }) {
  const [ack, { isLoading }] = useAckAiAlertMutation();
  const s = SEVERITY[a.severity];
  const seen = a.status === 'ACKED';
  const markSeen = async () => {
    try {
      await ack(a.id).unwrap();
    } catch (e) {
      toast.error(apiErrorMessage(e, 'Could not mark it as seen'));
    }
  };
  return (
    <li className={cn('rounded-xl border border-l-4 bg-white p-3 shadow-sm', s.edge, seen && 'shadow-none')}>
      <div className="flex items-start gap-2.5">
        <s.Icon className={cn('mt-0.5 h-4 w-4 shrink-0', seen ? 'text-gray-400' : TONE[s.tone].icon)} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Chip tone={seen ? 'gray' : s.tone}>{s.text}</Chip>
            <span className={cn('break-words font-medium leading-snug', seen && 'text-gray-600')}>{a.title}</span>
          </div>
          {a.detail && <p className="mt-1 break-words text-sm leading-relaxed text-gray-600">{a.detail}</p>}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-gray-500">
              Since {dayTime(a.firstSeenAt)}
              {a.seenCount > 1 ? ` · in ${a.seenCount} checks` : ''}
              {seen && a.ackedByName ? ` · seen by ${a.ackedByName}` : ''}
            </p>
            {!seen && (
              <Button size="sm" variant="outline" className="h-8" disabled={isLoading} onClick={markSeen}>
                {isLoading ? <Loader2 className="animate-spin" /> : <Eye />} Seen it
              </Button>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}

function Fold({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <details className="group rounded-xl border bg-white/60">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5 text-sm font-medium text-gray-700">
        <ChevronRight className="h-4 w-4 text-gray-400 transition-transform group-open:rotate-90" />
        {title}
        <Chip className="ml-auto">{count}</Chip>
      </summary>
      <div className="border-t p-2">{children}</div>
    </details>
  );
}

export default function AiPulse() {
  const { data, isLoading, error } = useGetAiPulseQuery(undefined, { pollingInterval: 5 * 60_000 });
  const [showFigures, setShowFigures] = useState(false);

  const latest = data?.latest ?? null;
  // Most serious first, then the oldest first within a severity.
  const alerts = [...(data?.alerts ?? [])].sort(
    (a, b) => ORDER.indexOf(a.severity) - ORDER.indexOf(b.severity) || a.firstSeenAt.localeCompare(b.firstSeenAt),
  );
  const fresh = alerts.filter((a) => a.status === 'OPEN');
  const seen = alerts.filter((a) => a.status === 'ACKED');
  const counts = ORDER.map((sev) => [sev, fresh.filter((a) => a.severity === sev).length] as const).filter(([, n]) => n > 0);

  const now = Date.now();
  const slot = lastSlot(now);
  const late = !!data && (!latest || (now - slot > 20 * 60_000 && new Date(latest.at).getTime() < slot - 5 * 60_000));
  const figures = Object.entries(latest?.figures ?? {});

  return (
    <Section
      id="watch"
      icon={Activity}
      iconClass={fresh.some((a) => a.severity === 'CRITICAL') ? 'text-red-600' : 'text-gray-700'}
      title="Live watch"
      badge={fresh.length > 0 && <Chip tone={fresh.some((a) => a.severity === 'CRITICAL') ? 'red' : 'amber'}>{fresh.length} new</Chip>}
      right={
        latest && (
          <span className="flex items-center gap-1 text-xs text-gray-500">
            <Clock className="h-3.5 w-3.5" /> Checked {dayTime(latest.at)}
          </span>
        )
      }
    >
      {isLoading && <Skeleton className="h-28 w-full rounded-xl" />}
      {error && <Card className="border-red-200 bg-red-50 text-sm text-red-700">{apiErrorMessage(error, 'Could not load the live watch')}</Card>}

      {late && (
        <Card className="border-amber-200 bg-amber-50 text-sm text-amber-900">
          {latest
            ? `The check due at ${clock(new Date(slot).toISOString())} has not arrived; what you see is from ${dayTime(latest.at)}. Check the worker's pulse log on the server.`
            : 'No check has arrived yet. The watchdog runs every 2 hours from 11:00 to 23:00 Dhaka time.'}
        </Card>
      )}

      {latest?.note && (
        <div className="flex gap-2.5 rounded-xl border border-amber-200/70 bg-gradient-to-br from-amber-50 to-white p-3 text-sm leading-relaxed text-gray-800">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span className="break-words">{latest.note}</span>
        </div>
      )}

      {counts.length > 0 && (
        <p className="text-xs text-gray-600">
          {counts.map(([sev, n]) => `${n} ${n === 1 ? SEVERITY[sev].text.toLowerCase() : SEVERITY[sev].plural}`).join(' · ')}
        </p>
      )}

      {fresh.length > 0 && (
        <ul className="flex flex-col gap-2">
          {fresh.map((a) => (
            <AlertRow key={a.id} a={a} />
          ))}
        </ul>
      )}
      {latest && fresh.length === 0 && (
        <Card className="flex items-center gap-2 border-emerald-200 bg-emerald-50 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {seen.length ? 'Nothing new. Everything still open has been seen.' : `All clear at ${clock(latest.at)}.`}
        </Card>
      )}

      {seen.length > 0 && (
        <Fold title="Seen, still open" count={seen.length}>
          <ul className="flex flex-col gap-2">
            {seen.map((a) => (
              <AlertRow key={a.id} a={a} />
            ))}
          </ul>
        </Fold>
      )}

      {!!latest?.problems?.length && (
        <ul className="list-disc rounded-xl bg-amber-50 py-2 pl-8 pr-3 text-xs text-amber-900">
          {latest.problems.map((p, i) => (
            <li key={i} className="break-words">
              {p}
            </li>
          ))}
        </ul>
      )}

      {figures.length > 0 && (
        <div className="rounded-xl border bg-white">
          <button
            type="button"
            aria-expanded={showFigures}
            className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-medium text-gray-700"
            onClick={() => setShowFigures((v) => !v)}
          >
            <ChevronRight className={cn('h-4 w-4 text-gray-400 transition-transform', showFigures && 'rotate-90')} />
            Today so far
            <span className="ml-auto text-xs font-normal text-gray-500">{figures.length} figures</span>
          </button>
          {showFigures && (
            <div className="grid grid-cols-2 gap-2 border-t p-2 @md:grid-cols-3 @xl:grid-cols-4">
              {figures.map(([k, v]) => (
                <div key={k} className="rounded-lg bg-gray-50 p-2">
                  <p className="text-[11px] leading-tight text-gray-500">{k}</p>
                  <p className="mt-1 break-words font-semibold tabular-nums text-gray-900">{show(v)}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {(data?.cleared.length ?? 0) > 0 && (
        <Fold title="Cleared in the last 24 hours" count={data?.cleared.length ?? 0}>
          <ul className="flex flex-col gap-1.5 p-1 text-sm">
            {data?.cleared.map((a) => (
              <li key={a.id} className="flex items-start gap-2 text-gray-600">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span className="min-w-0 break-words">
                  {a.title} <span className="text-xs text-gray-400">· cleared {dayTime(a.clearedAt)}</span>
                </span>
              </li>
            ))}
          </ul>
        </Fold>
      )}
    </Section>
  );
}
