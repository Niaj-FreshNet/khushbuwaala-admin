'use client';

// The watchdog: what the latest 2-hourly check found. The worker reads the shop, the ads, Messenger and the
// website every 2 hours from 11:00 to 23:00 Dhaka; fixed rules decide the alerts, Haiku writes the note.
// An alert stays until a later check no longer finds it. "Seen it" keeps it listed, quietly, unless it gets worse.
import { useState } from 'react';
import { toast } from 'sonner';
import { Activity, AlertTriangle, CheckCircle2, Eye, Info, Loader2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { apiErrorMessage } from '@/lib/apiError';
import { formatNumber } from '@/lib/money';
import { useAckAiAlertMutation, useGetAiPulseQuery } from '@/redux/store/api/aiBriefing/aiBriefingApi';
import type { AiAlert, AiAlertSeverity } from '@/types/aiBriefing.types';

const DHAKA_MS = 6 * 3_600_000;
const time = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Dhaka', hour: '2-digit', minute: '2-digit' });
const dayTime = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** When the latest check should have run: 11:00, 13:00 … 23:00 Dhaka (before 11:00, yesterday's 23:00). */
const lastSlot = (now: number) => {
  const d = new Date(now + DHAKA_MS); // Dhaka wall clock, read with the UTC getters
  let h = d.getUTCHours();
  const slot = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  if (h < 11) return slot - 3_600_000 - DHAKA_MS; // 23:00 the day before
  if (h % 2 === 0) h -= 1;
  return slot + h * 3_600_000 - DHAKA_MS;
};

const SEVERITY: Record<AiAlertSeverity, { text: string; chip: string; row: string; Icon: typeof Info }> = {
  CRITICAL: { text: 'Urgent', chip: 'bg-red-100 text-red-700', row: 'border-red-200 bg-red-50/60', Icon: AlertTriangle },
  WARN: { text: 'Warning', chip: 'bg-amber-100 text-amber-800', row: 'border-amber-200 bg-amber-50/50', Icon: AlertTriangle },
  INFO: { text: 'Note', chip: 'bg-gray-100 text-gray-600', row: 'bg-white', Icon: Info },
};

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
    <div className={`flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-start sm:justify-between ${seen ? 'bg-white opacity-70' : s.row}`}>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <s.Icon className={`h-4 w-4 shrink-0 ${a.severity === 'CRITICAL' ? 'text-red-600' : a.severity === 'WARN' ? 'text-amber-600' : 'text-gray-500'}`} />
          <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${s.chip}`}>{s.text}</span>
          <span className="font-medium">{a.title}</span>
        </div>
        {a.detail && <p className="mt-1 break-words text-sm text-gray-700">{a.detail}</p>}
        <p className="mt-1 text-xs text-gray-500">
          Since {dayTime(a.firstSeenAt)}
          {a.seenCount > 1 ? ` · found in ${a.seenCount} checks` : ''}
          {seen && a.ackedByName ? ` · seen by ${a.ackedByName} at ${dayTime(a.ackedAt ?? a.lastSeenAt)}` : ''}
        </p>
      </div>
      {!seen && (
        <Button size="sm" variant="outline" className="shrink-0" disabled={isLoading} onClick={markSeen}>
          {isLoading ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Eye className="mr-1 h-3.5 w-3.5" />} Seen it
        </Button>
      )}
    </div>
  );
}

export default function AiPulse() {
  const { data, isLoading, error } = useGetAiPulseQuery(undefined, { pollingInterval: 5 * 60_000 });
  const [showFigures, setShowFigures] = useState(false);

  if (isLoading) return <Skeleton className="h-24 w-full" />;
  if (error) return <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{apiErrorMessage(error, 'Could not load the live watch')}</div>;
  if (!data) return null;

  const { latest, alerts, cleared } = data;
  const now = Date.now();
  const slot = lastSlot(now);
  const late = !latest || (now - slot > 20 * 60_000 && new Date(latest.at).getTime() < slot - 5 * 60_000);
  const open = alerts.filter((a) => a.status === 'OPEN').length;
  const figures = Object.entries(latest?.figures ?? {});

  return (
    <section className="flex flex-col gap-3 rounded-lg border bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-gray-700" />
          <h2 className="font-semibold">Live watch</h2>
          {open > 0 && <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">{open} new</span>}
        </div>
        <span className="text-xs text-gray-500">
          {latest ? `Last check ${dayTime(latest.at)} · every 2 hours, 11:00 to 23:00` : 'Every 2 hours, 11:00 to 23:00'}
        </span>
      </div>

      {late && (
        <p className="rounded-md bg-amber-50 p-2 text-sm text-amber-900">
          {latest
            ? `The check due at ${time(new Date(slot).toISOString())} has not arrived. The figures below are from ${dayTime(latest.at)}; check the worker's pulse log on the server.`
            : 'The watchdog has not sent a check yet.'}
        </p>
      )}

      {latest?.note && (
        <p className="flex gap-2 rounded-md bg-gray-50 p-3 text-sm text-gray-800">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span className="break-words">{latest.note}</span>
        </p>
      )}

      {alerts.length ? (
        <div className="flex flex-col gap-2">
          {alerts.map((a) => (
            <AlertRow key={a.id} a={a} />
          ))}
        </div>
      ) : (
        latest && (
          <p className="flex items-center gap-2 text-sm text-emerald-700">
            <CheckCircle2 className="h-4 w-4" /> All clear at {time(latest.at)}.
          </p>
        )
      )}

      {!!latest?.problems?.length && (
        <ul className="list-disc pl-5 text-xs text-amber-800">
          {latest.problems.map((p, i) => (
            <li key={i} className="break-words">
              {p}
            </li>
          ))}
        </ul>
      )}

      {figures.length > 0 && (
        <div>
          <button type="button" className="text-sm text-blue-700 underline" onClick={() => setShowFigures((v) => !v)}>
            {showFigures ? 'Hide today so far' : 'Today so far'}
          </button>
          {showFigures && (
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {figures.map(([k, v]) => (
                <div key={k} className="rounded-md border p-2">
                  <p className="text-[11px] leading-tight text-gray-500">{k}</p>
                  <p className="mt-0.5 font-semibold tabular-nums">{show(v)}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {cleared.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer text-gray-600">Cleared in the last 24 hours ({cleared.length})</summary>
          <ul className="mt-2 flex flex-col gap-1">
            {cleared.map((a) => (
              <li key={a.id} className="text-gray-600">
                <CheckCircle2 className="mr-1 inline h-3.5 w-3.5 text-emerald-600" />
                {a.title} <span className="text-xs text-gray-400">· cleared {a.clearedAt ? dayTime(a.clearedAt) : ''}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
