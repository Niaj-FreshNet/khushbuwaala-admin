'use client';

// AI actions: what the AI proposes, the Super Admin's "Approve & Execute", the history with Undo, the audit
// trail and the limits. The backend checks every limit again on each click; this screen only shows and asks.
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { AlertTriangle, Check, History, Loader2, Play, RefreshCw, ScrollText, Settings2, ShieldCheck, Undo2, X, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { useConfirm, usePrompt } from '@/components/admin/ConfirmProvider';
import { apiErrorMessage } from '@/lib/apiError';
import {
  useExecuteAiActionMutation,
  useGetAiActionLogQuery,
  useGetAiActionSettingsQuery,
  useGetAiActionsQuery,
  useRefreshAiActionMutation,
  useRejectAiActionMutation,
  useRevertAiActionMutation,
  useSaveAiActionSettingsMutation,
} from '@/redux/store/api/aiBriefing/aiBriefingApi';
import type { AiAction, AiActionRisk, AiActionSettings, AiActionSettingsView, AiActionStatus, AiPreviewLine } from '@/types/aiBriefing.types';

const when = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';

const hoursLeft = (iso: string) => {
  const h = Math.round((new Date(iso).getTime() - Date.now()) / 3_600_000);
  return h <= 0 ? 'expires now' : h < 48 ? `expires in ${h} h` : `expires in ${Math.round(h / 24)} days`;
};

const STATUS: Record<AiActionStatus, { text: string; cls: string }> = {
  PROPOSED: { text: 'Waiting for you', cls: 'bg-amber-50 text-amber-800' },
  EXECUTING: { text: 'Running…', cls: 'bg-blue-50 text-blue-700' },
  EXECUTED: { text: 'Done', cls: 'bg-emerald-50 text-emerald-700' },
  FAILED: { text: 'Failed', cls: 'bg-red-50 text-red-700' },
  REJECTED: { text: 'Rejected', cls: 'bg-gray-100 text-gray-700' },
  EXPIRED: { text: 'Expired', cls: 'bg-gray-100 text-gray-500' },
  REVERTED: { text: 'Undone', cls: 'bg-gray-100 text-gray-700' },
};

const RISK: Record<AiActionRisk, string> = {
  LOW: 'bg-gray-100 text-gray-600',
  MEDIUM: 'bg-amber-100 text-amber-800',
  HIGH: 'bg-red-100 text-red-700',
};

const SOURCE: Record<string, string> = { BRIEFING: 'AI briefing', RULE: 'Daily rule', WATCHDOG: 'Watchdog', CHAT: 'Chat', WEEKLY: 'Weekly review' };

const EVENT: Record<string, string> = {
  STAGED: 'Proposed',
  UPDATED: 'Updated by the AI',
  BLOCKED: 'Refused by a check',
  DRY_RUN: 'Dry run passed',
  APPROVED: 'Approved',
  EXECUTED: 'Executed',
  FAILED: 'Failed',
  REJECTED: 'Rejected',
  REVERTED: 'Undone',
  REVERT_FAILED: 'Undo failed',
  EXPIRED: 'Expired',
  SETTINGS: 'Settings changed',
};

const UNDO_TEXT: Record<AiAction['type'], string> = {
  RECORD_AD_SPEND: 'The expense it recorded is marked cancelled.',
  ADS_SET_BUDGET: 'The daily budget goes back to what it was, if nobody changed it since.',
  ADS_SET_STATUS: 'The campaign or ad goes back to its earlier status, if nobody changed it since.',
  CREATE_DISCOUNT: 'The discount ends now. Orders that already used it keep it.',
};

function Badge({ cls, children }: { cls: string; children: React.ReactNode }) {
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${cls}`}>{children}</span>;
}

function PreviewLines({ lines }: { lines: AiPreviewLine[] }) {
  if (!lines.length) return null;
  return (
    <div className="mt-3 divide-y rounded-md border bg-gray-50 text-sm">
      {lines.map((l, i) => (
        <div key={i} className="flex flex-col gap-0.5 px-3 py-2 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
          <span className="min-w-0 break-words text-gray-600">{l.label}</span>
          <span className="shrink-0 text-right font-medium tabular-nums">
            {l.before && (
              <>
                <span className="text-gray-500 line-through decoration-gray-400">{l.before}</span>
                <span className="mx-1.5 text-gray-400">→</span>
              </>
            )}
            {l.after}
          </span>
          {l.note && <span className="text-xs text-gray-500 sm:hidden">{l.note}</span>}
          {l.note && <span className="hidden max-w-[45%] text-right text-xs text-gray-500 sm:block">{l.note}</span>}
        </div>
      ))}
    </div>
  );
}

function ActionCard({ a, canAct, view }: { a: AiAction; canAct: boolean; view?: AiActionSettingsView }) {
  const confirm = useConfirm();
  const ask = usePrompt();
  const [execute, { isLoading: running }] = useExecuteAiActionMutation();
  const [refresh, { isLoading: checking }] = useRefreshAiActionMutation();
  const [reject, { isLoading: rejecting }] = useRejectAiActionMutation();

  const lines = a.preview?.lines ?? [];
  const problems = a.preview?.problems ?? [];
  const dryRun = view?.settings.dryRun ?? true;
  const off = !!view && (view.serverOff || !view.settings.actionsEnabled);
  const busy = running || checking || rejecting || a.status === 'EXECUTING';

  const approve = async () => {
    const ok = await confirm({
      title: dryRun ? `Dry run: ${a.title}?` : `${a.title}?`,
      description: (
        <span className="block space-y-2 text-sm">
          {lines.slice(0, 4).map((l, i) => (
            <span key={i} className="block">
              {l.label}: {l.before ? `${l.before} → ` : ''}
              <b>{l.after}</b>
            </span>
          ))}
          <span className="block text-gray-600">
            {dryRun
              ? 'Dry run is on: every check runs again and nothing is changed.'
              : 'This changes it for real, straight away. Every limit is checked again first.'}
          </span>
        </span>
      ),
      confirmText: dryRun ? 'Run the checks' : 'Approve & Execute',
      danger: !dryRun && a.risk !== 'LOW',
    });
    if (!ok) return;
    try {
      const r = await execute(a.id).unwrap();
      toast.success(r.dryRun ? 'Dry run passed: every check is fine and nothing was changed.' : 'Done.');
    } catch (e) {
      toast.error(apiErrorMessage(e, 'Not executed'));
    }
  };

  const doReject = async () => {
    const note = await ask({ title: 'Reject this proposal?', label: 'Why (optional; the AI reads it tomorrow)', confirmText: 'Reject' });
    if (note === null) return;
    try {
      await reject({ id: a.id, note: note.trim() || undefined }).unwrap();
    } catch (e) {
      toast.error(apiErrorMessage(e, 'Could not reject'));
    }
  };

  const recheck = async () => {
    try {
      await refresh(a.id).unwrap();
    } catch (e) {
      toast.error(apiErrorMessage(e, 'Could not check again'));
    }
  };

  return (
    <div className="rounded-lg border bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="break-words font-semibold">{a.title}</p>
          <p className="mt-0.5 text-xs text-gray-500">
            {SOURCE[a.source] ?? a.source} · {a.day}
            {a.status === 'PROPOSED' || a.status === 'FAILED' ? ` · ${hoursLeft(a.expiresAt)}` : ''}
          </p>
        </div>
        <div className="flex shrink-0 gap-1.5">
          <Badge cls={RISK[a.risk]}>{a.risk.toLowerCase()} risk</Badge>
          <Badge cls={STATUS[a.status].cls}>{STATUS[a.status].text}</Badge>
        </div>
      </div>

      {a.why && <p className="mt-2 whitespace-pre-wrap break-words text-sm text-gray-700">{a.why}</p>}
      {a.expect && <p className="mt-1 text-xs text-gray-500">Expected: {a.expect}</p>}

      <PreviewLines lines={lines} />

      {problems.length > 0 && (
        <div className="mt-3 rounded-md bg-red-50 p-2 text-sm text-red-700">
          <p className="font-medium">It cannot run as it is:</p>
          <ul className="ml-4 list-disc">
            {problems.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
        </div>
      )}
      {a.status === 'FAILED' && a.error && <p className="mt-3 rounded-md bg-red-50 p-2 text-sm text-red-700">Last try failed: {a.error}</p>}
      {a.dryRunAt && a.status === 'PROPOSED' && (
        <p className="mt-2 flex items-center gap-1 text-xs text-emerald-700">
          <ShieldCheck className="h-3.5 w-3.5" /> Dry run passed {when(a.dryRunAt)}
        </p>
      )}

      {canAct && (a.status === 'PROPOSED' || a.status === 'FAILED') && (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button disabled={busy || off || problems.length > 0} onClick={approve}>
            {running ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : dryRun ? <Play className="mr-1 h-4 w-4" /> : <Zap className="mr-1 h-4 w-4" />}
            {dryRun ? 'Approve (dry run)' : a.status === 'FAILED' ? 'Try again' : 'Approve & Execute'}
          </Button>
          <Button variant="outline" disabled={busy} onClick={recheck}>
            {checking ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-1 h-4 w-4" />} Check again
          </Button>
          <Button variant="ghost" disabled={busy} onClick={doReject}>
            <X className="mr-1 h-4 w-4" /> Reject
          </Button>
        </div>
      )}
      {!canAct && a.status === 'PROPOSED' && <p className="mt-3 text-xs text-gray-500">Only the Super Admin can approve or reject actions.</p>}
    </div>
  );
}

function resultLine(a: AiAction): string {
  const r = a.result ?? {};
  if (a.type === 'RECORD_AD_SPEND' && typeof r.amountTaka === 'number') return `Expense of ৳${r.amountTaka.toLocaleString('en-US')} recorded`;
  if (a.type === 'ADS_SET_BUDGET' && typeof r.afterUsd === 'number') return `Budget now $${r.afterUsd.toFixed(2)} a day`;
  if (a.type === 'ADS_SET_STATUS' && typeof r.after === 'string') return `Now ${r.after.toLowerCase()}`;
  if (a.type === 'CREATE_DISCOUNT' && 'discountId' in r) return `Discount created${typeof r.code === 'string' ? ` (code ${r.code})` : ''}`;
  return '';
}

function HistoryRow({ a, canAct }: { a: AiAction; canAct: boolean }) {
  const confirm = useConfirm();
  const [revert, { isLoading }] = useRevertAiActionMutation();
  const undo = async () => {
    if (!(await confirm({ title: `Undo "${a.title}"?`, description: UNDO_TEXT[a.type], confirmText: 'Undo', danger: true }))) return;
    try {
      await revert(a.id).unwrap();
      toast.success('Undone');
    } catch (e) {
      toast.error(apiErrorMessage(e, 'Not undone'));
    }
  };
  const line = a.status === 'EXECUTED' || a.status === 'REVERTED' ? resultLine(a) : '';
  return (
    <div className="flex flex-col gap-2 border-t py-2.5 first:border-t-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <Badge cls={STATUS[a.status].cls}>{STATUS[a.status].text}</Badge>
          <span className="break-words text-sm font-medium">{a.title}</span>
        </div>
        <p className="mt-0.5 text-xs text-gray-500">
          {[
            a.day,
            a.decidedByName && `by ${a.decidedByName}`,
            a.executedAt && `done ${when(a.executedAt)}`,
            a.revertedAt && `undone ${when(a.revertedAt)}`,
            line,
            a.error,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
      {canAct && a.status === 'EXECUTED' && a.undo && (
        <Button size="sm" variant="outline" className="shrink-0" disabled={isLoading} onClick={undo}>
          {isLoading ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Undo2 className="mr-1 h-3.5 w-3.5" />} Undo
        </Button>
      )}
    </div>
  );
}

function AuditTrail() {
  const { data, isLoading } = useGetAiActionLogQuery(60);
  if (isLoading) return <Skeleton className="h-24 w-full" />;
  if (!data?.length) return <p className="text-sm text-gray-500">Nothing yet.</p>;
  return (
    <div className="text-sm">
      {data.map((l) => (
        <div key={l.id} className="flex flex-col gap-0.5 border-t py-2 first:border-t-0 sm:flex-row sm:gap-3">
          <span className="shrink-0 text-xs text-gray-500 sm:w-32">{when(l.at)}</span>
          <span className="shrink-0 font-medium sm:w-36">{EVENT[l.event] ?? l.event}</span>
          <span className="min-w-0 break-words text-gray-700">
            {l.action?.title ?? (l.event === 'SETTINGS' ? 'AI action limits' : '')}
            <span className="text-gray-500"> · {l.actorName || l.actor}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

type NumKey = Exclude<keyof AiActionSettings, 'actionsEnabled' | 'dryRun'>;
const FIELDS: { key: NumKey; label: string; step?: string }[] = [
  { key: 'usdBdtRate', label: 'Taka per US dollar (to record ad spend)', step: '0.01' },
  { key: 'metaVatPercent', label: 'Tax the card pays on ad spend, %', step: '0.1' },
  { key: 'adsCeilingUsd', label: 'Highest daily ad budget, $', step: '0.5' },
  { key: 'adsMaxStepPercent', label: 'Biggest budget change in one step, %' },
  { key: 'adsMinDaysBetweenIncreases', label: 'Days to wait between budget increases' },
  { key: 'discountMaxPercent', label: 'Biggest discount, %' },
  { key: 'discountMaxFixedTaka', label: 'Biggest fixed discount, ৳' },
  { key: 'discountMaxDays', label: 'Longest discount, days' },
  { key: 'maxExecutionsPerDay', label: 'Most executed actions a day' },
  { key: 'proposalHours', label: 'A proposal expires after, hours' },
];

function SettingsForm({ view, canEdit }: { view: AiActionSettingsView; canEdit: boolean }) {
  const confirm = useConfirm();
  const [save, { isLoading }] = useSaveAiActionSettingsMutation();
  const s = view.settings;
  const [draft, setDraft] = useState<Record<NumKey, string>>(
    () => Object.fromEntries(FIELDS.map((f) => [f.key, String(s[f.key])])) as Record<NumKey, string>,
  );
  const changed = FIELDS.filter((f) => draft[f.key] !== String(s[f.key]));

  const send = async (patch: Partial<AiActionSettings>, done: string) => {
    try {
      await save(patch).unwrap();
      toast.success(done);
    } catch (e) {
      toast.error(apiErrorMessage(e, 'Settings not saved'));
    }
  };

  const toggle = async (key: 'actionsEnabled' | 'dryRun', value: boolean) => {
    if (key === 'dryRun' && !value) {
      const ok = await confirm({
        title: 'Switch dry run off?',
        description: 'From now on "Approve & Execute" changes real things: ad budgets, campaign status, expenses and discounts. Each one still needs your click and passes every limit.',
        confirmText: 'Switch off dry run',
        danger: true,
      });
      if (!ok) return;
    }
    await send({ [key]: value }, key === 'dryRun' ? (value ? 'Dry run is on' : 'Dry run is off') : value ? 'Actions are on' : 'Actions are off');
  };

  const saveNumbers = async () => {
    const patch: Partial<Record<NumKey, number>> = {};
    for (const f of changed) {
      const n = Number(draft[f.key]);
      if (!Number.isFinite(n)) return toast.error(`"${f.label}" is not a number`);
      patch[f.key] = n;
    }
    await send(patch, 'Limits saved (anything past the hard limits is brought back inside them)');
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex items-center justify-between gap-3 rounded-md border p-3 text-sm">
          <span>
            <span className="block font-medium">Actions on</span>
            <span className="text-xs text-gray-500">Off: proposals still arrive, nothing can be executed</span>
          </span>
          <Switch checked={s.actionsEnabled} disabled={!canEdit || isLoading} onCheckedChange={(v) => toggle('actionsEnabled', v)} />
        </label>
        <label className="flex items-center justify-between gap-3 rounded-md border p-3 text-sm">
          <span>
            <span className="block font-medium">Dry run</span>
            <span className="text-xs text-gray-500">On: the button runs every check and changes nothing</span>
          </span>
          <Switch checked={s.dryRun} disabled={!canEdit || isLoading} onCheckedChange={(v) => toggle('dryRun', v)} />
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {FIELDS.map((f) => (
          <label key={f.key} className="flex flex-col gap-1 text-sm">
            <span className="text-gray-600">{f.label}</span>
            <Input
              type="number"
              inputMode="decimal"
              step={f.step ?? '1'}
              value={draft[f.key]}
              disabled={!canEdit}
              onChange={(e) => setDraft((d) => ({ ...d, [f.key]: e.target.value }))}
            />
          </label>
        ))}
      </div>
      {canEdit ? (
        <Button disabled={!changed.length || isLoading} onClick={saveNumbers}>
          {isLoading ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Check className="mr-1 h-4 w-4" />} Save limits
        </Button>
      ) : (
        <p className="text-xs text-gray-500">Only the Super Admin can change these.</p>
      )}
    </div>
  );
}

export default function AiActions({ isSuperAdmin }: { isSuperAdmin: boolean }) {
  const { data: open, isLoading } = useGetAiActionsQuery('open', { pollingInterval: 60_000 });
  const { data: view } = useGetAiActionSettingsQuery();
  const [showHistory, setShowHistory] = useState(false);
  const { data: history, isLoading: historyLoading } = useGetAiActionsQuery('history', { skip: !showHistory });
  const waiting = useMemo(() => (open ?? []).filter((a) => a.status === 'PROPOSED').length, [open]);

  const banner = !view
    ? null
    : view.serverOff
      ? { cls: 'border-red-200 bg-red-50 text-red-800', text: 'AI actions are switched off on the server (AI_ACTIONS_ENABLED=0). Proposals are shown; nothing can be executed.' }
      : !view.settings.actionsEnabled
        ? { cls: 'border-red-200 bg-red-50 text-red-800', text: 'AI actions are switched off in the settings below. Proposals are shown; nothing can be executed.' }
        : view.settings.dryRun
          ? { cls: 'border-blue-200 bg-blue-50 text-blue-900', text: 'Dry run is on: approving runs every check and changes nothing. Switch it off in the settings below when the cards look right.' }
          : null;

  return (
    <section className="flex flex-col gap-3">
      <h3 className="flex items-center gap-2 font-semibold">
        <Zap className="h-4 w-4 text-amber-600" /> Actions waiting for you
        {waiting > 0 && <span className="rounded-full bg-amber-100 px-2 text-xs text-amber-800">{waiting}</span>}
      </h3>

      {banner && <div className={`rounded-lg border p-3 text-sm ${banner.cls}`}>{banner.text}</div>}
      {view && !view.adsReady && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> Ad actions are not set up on the server yet, so ad cards cannot run. Discounts work.
        </div>
      )}

      {isLoading && <Skeleton className="h-32 w-full" />}
      {!isLoading && !open?.length && (
        <p className="rounded-lg border bg-white p-4 text-sm text-gray-600">Nothing waiting. New proposals arrive with the morning briefing.</p>
      )}
      {open?.map((a) => <ActionCard key={a.id} a={a} canAct={isSuperAdmin} view={view} />)}

      <details className="rounded-lg border bg-white p-4" onToggle={(e) => setShowHistory((e.target as HTMLDetailsElement).open)}>
        <summary className="flex cursor-pointer items-center gap-2 font-semibold">
          <History className="h-4 w-4 text-gray-600" /> Done, rejected and expired
        </summary>
        <div className="mt-3">
          {historyLoading && <Skeleton className="h-20 w-full" />}
          {history && !history.length && <p className="text-sm text-gray-500">Nothing yet.</p>}
          {history?.map((a) => <HistoryRow key={a.id} a={a} canAct={isSuperAdmin} />)}
        </div>
      </details>

      <details className="rounded-lg border bg-white p-4">
        <summary className="flex cursor-pointer items-center gap-2 font-semibold">
          <ScrollText className="h-4 w-4 text-gray-600" /> Audit trail
        </summary>
        <div className="mt-3">
          <AuditTrail />
        </div>
      </details>

      {view && (
        <details className="rounded-lg border bg-white p-4">
          <summary className="flex cursor-pointer items-center gap-2 font-semibold">
            <Settings2 className="h-4 w-4 text-gray-600" /> Limits and switches
          </summary>
          <div className="mt-3">
            <SettingsForm key={JSON.stringify(view.settings)} view={view} canEdit={isSuperAdmin} />
          </div>
        </details>
      )}
    </section>
  );
}
