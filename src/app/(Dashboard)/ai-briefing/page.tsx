'use client';

import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { CheckCircle2, Circle, Loader2, Megaphone, RotateCcw, Send, SkipForward, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { useConfirm } from '@/components/admin/ConfirmProvider';
import { apiErrorMessage, apiErrorStatus } from '@/lib/apiError';
import { formatNumber } from '@/lib/money';
import { useAuth } from '@/redux/store/hooks/useAuth';
import {
  useEditAiPagePostMutation,
  useGetAiBriefingQuery,
  useGetAiBriefingsQuery,
  usePublishAiPagePostMutation,
  useSkipAiPagePostMutation,
  useUpdateAiTaskMutation,
} from '@/redux/store/api/aiBriefing/aiBriefingApi';
import type { AiBriefing, AiPostStatus, AiTask } from '@/types/aiBriefing.types';
import AiActions from './_components/AiActions';
import AiPulse from './_components/AiPulse';

const dhakaToday = () => new Date(Date.now() + 6 * 3600 * 1000).toISOString().slice(0, 10);

const POST_LABEL: Record<AiPostStatus, { text: string; cls: string }> = {
  NONE: { text: 'No post today', cls: 'bg-gray-100 text-gray-700' },
  DRAFT: { text: 'Waiting for your approval', cls: 'bg-amber-50 text-amber-800' },
  HELD: { text: 'Held: needs a fix', cls: 'bg-red-50 text-red-700' },
  PUBLISHING: { text: 'Publishing…', cls: 'bg-blue-50 text-blue-700' },
  PUBLISHED: { text: 'Published on the Page', cls: 'bg-emerald-50 text-emerald-700' },
  FAILED: { text: 'Facebook refused it', cls: 'bg-red-50 text-red-700' },
  SKIPPED: { text: 'Skipped', cls: 'bg-gray-100 text-gray-700' },
};

const PRIORITY = ['', 'High', 'Normal', 'Low'];

/** A figure from the worker, shown as given: numbers get thousands separators, nothing is recalculated. */
const show = (v: unknown): string => {
  if (typeof v === 'number') return formatNumber(v);
  if (v === null || v === undefined || v === '') return 'n/a';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
};

function TaskRow({ task }: { task: AiTask }) {
  const [update, { isLoading }] = useUpdateAiTaskMutation();
  const set = async (status: AiTask['status']) => {
    try {
      await update({ id: task.id, status }).unwrap();
    } catch (e) {
      toast.error(apiErrorMessage(e, 'Could not update the task'));
    }
  };
  const done = task.status !== 'OPEN';
  return (
    <div className={`flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-start sm:justify-between ${done ? 'bg-gray-50' : 'bg-white'}`}>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          {task.status === 'DONE' ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <Circle className="h-4 w-4 text-gray-400" />}
          <span className={`font-medium ${done ? 'text-gray-500 line-through' : ''}`}>{task.title}</span>
          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-gray-600">{PRIORITY[task.priority] || 'Normal'}</span>
          {task.area && <span className="text-[11px] text-gray-500">{task.area}</span>}
        </div>
        {task.detail && <p className="mt-1 whitespace-pre-wrap break-words text-sm text-gray-600">{task.detail}</p>}
      </div>
      <div className="flex shrink-0 gap-2">
        {task.status === 'OPEN' ? (
          <>
            <Button size="sm" disabled={isLoading} onClick={() => set('DONE')}>
              Done
            </Button>
            <Button size="sm" variant="outline" disabled={isLoading} onClick={() => set('SKIPPED')}>
              Skip
            </Button>
          </>
        ) : (
          <Button size="sm" variant="ghost" disabled={isLoading} onClick={() => set('OPEN')}>
            <RotateCcw className="mr-1 h-3.5 w-3.5" /> Undo
          </Button>
        )}
      </div>
    </div>
  );
}

function PagePost({ b, isSuperAdmin }: { b: AiBriefing; isSuperAdmin: boolean }) {
  const confirm = useConfirm();
  const [caption, setCaption] = useState(b.pagePostCaption ?? '');
  const [edit, { isLoading: saving }] = useEditAiPagePostMutation();
  const [publish, { isLoading: publishing }] = usePublishAiPagePostMutation();
  const [skip, { isLoading: skipping }] = useSkipAiPagePostMutation();

  useEffect(() => setCaption(b.pagePostCaption ?? ''), [b.pagePostCaption]);

  const label = POST_LABEL[b.pagePostStatus];
  const editable = isSuperAdmin && ['DRAFT', 'HELD', 'FAILED'].includes(b.pagePostStatus);
  const changed = caption !== (b.pagePostCaption ?? '');

  const save = async () => {
    try {
      await edit({ id: b.id, caption }).unwrap();
      toast.success('Caption saved');
    } catch (e) {
      toast.error(apiErrorMessage(e, 'Could not save the caption'));
    }
  };
  const approve = async () => {
    const ok = await confirm({
      title: 'Publish this post on the Khushbuwaala Page now?',
      description: 'It goes live on Facebook straight away, exactly as shown here.',
      confirmText: 'Approve & Publish',
    });
    if (!ok) return;
    try {
      await publish(b.id).unwrap();
      toast.success('Published on the Page');
    } catch (e) {
      toast.error(apiErrorMessage(e, 'Not published'));
    }
  };
  const doSkip = async () => {
    if (!(await confirm({ title: 'Skip today\'s Page post?', confirmText: 'Skip' }))) return;
    try {
      await skip(b.id).unwrap();
    } catch (e) {
      toast.error(apiErrorMessage(e, 'Could not skip'));
    }
  };

  if (b.pagePostStatus === 'NONE') {
    return <div className="rounded-lg border bg-white p-4 text-sm text-gray-600">The worker did not prepare a Page post for this day.</div>;
  }

  return (
    <div className="rounded-lg border bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Megaphone className="h-4 w-4 text-gray-600" />
          <span className="font-semibold">{b.pagePostProduct || 'Page post'}</span>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${label.cls}`}>{label.text}</span>
      </div>
      {(b.pagePostHeldReason || b.pagePostError) && (
        <p className="mb-3 rounded-md bg-red-50 p-2 text-sm text-red-700">{b.pagePostError || b.pagePostHeldReason}</p>
      )}
      <div className="grid gap-4 md:grid-cols-[280px_minmax(0,1fr)]">
        {b.pagePostImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- the exact picture Facebook will receive
          <img src={b.pagePostImageUrl} alt={b.pagePostProduct || 'Page post picture'} className="w-full max-w-full rounded-md border object-contain" />
        ) : (
          <div className="rounded-md border border-dashed p-6 text-center text-sm text-gray-500">No picture</div>
        )}
        <div className="min-w-0">
          {editable ? (
            <Textarea id="ai-caption" value={caption} onChange={(e) => setCaption(e.target.value)} rows={12} className="text-sm" />
          ) : (
            <pre className="whitespace-pre-wrap break-words rounded-md bg-gray-50 p-3 font-sans text-sm">{b.pagePostCaption}</pre>
          )}
          {b.pagePostStatus === 'PUBLISHED' && b.pagePostId && (
            <a className="mt-2 inline-block text-sm text-blue-700 underline" href={`https://www.facebook.com/${b.pagePostId}`} target="_blank" rel="noreferrer">
              Open the post on Facebook
            </a>
          )}
          {editable && (
            <div className="mt-3 flex flex-wrap gap-2">
              {changed && (
                <Button variant="outline" disabled={saving} onClick={save}>
                  {saving && <Loader2 className="mr-1 h-4 w-4 animate-spin" />} Save caption
                </Button>
              )}
              <Button disabled={publishing || changed || b.pagePostStatus === 'HELD'} onClick={approve}>
                {publishing ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Send className="mr-1 h-4 w-4" />} Approve &amp; Publish
              </Button>
              <Button variant="ghost" disabled={skipping} onClick={doSkip}>
                <SkipForward className="mr-1 h-4 w-4" /> Skip
              </Button>
            </div>
          )}
          {editable && changed && <p className="mt-2 text-xs text-gray-500">Save the caption first; it is checked again before it can be published.</p>}
          {!isSuperAdmin && ['DRAFT', 'HELD', 'FAILED'].includes(b.pagePostStatus) && (
            <p className="mt-2 text-xs text-gray-500">Only the Super Admin can publish on the Page.</p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AiBriefingPage() {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const { data: list, isLoading: listLoading } = useGetAiBriefingsQuery(14);
  const [day, setDay] = useState<string>('');
  const today = dhakaToday();
  const selected = day || list?.[0]?.day || today;
  const { data: b, isLoading, error } = useGetAiBriefingQuery(selected);
  const missing = !!error && apiErrorStatus(error) === 404;

  const figures = useMemo(() => Object.entries((b?.figures ?? {}) as Record<string, unknown>), [b]);
  const openTasks = b?.tasks.filter((t) => t.status === 'OPEN').length ?? 0;

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-amber-600" />
          <h1 className="text-xl font-bold">AI Daily Briefing</h1>
        </div>
        <select
          id="ai-day"
          className="rounded-md border bg-white px-3 py-2 text-sm"
          value={selected}
          onChange={(e) => setDay(e.target.value)}
          disabled={listLoading}
        >
          {!list?.some((x) => x.day === selected) && <option value={selected}>{selected}</option>}
          {list?.map((x) => (
            <option key={x.id} value={x.day}>
              {x.day}
              {x.day === today ? ' (today)' : ''}
            </option>
          ))}
        </select>
      </div>

      <AiPulse />

      <AiActions isSuperAdmin={isSuperAdmin} />

      {isLoading && <Skeleton className="h-48 w-full" />}

      {missing && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          No briefing for {selected} yet. The worker sends it each morning at about 10:10 Dhaka time. If it is later than that, the morning run did not
          finish: check the worker&apos;s log on the server.
        </div>
      )}
      {error && !missing && <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{apiErrorMessage(error, 'Could not load the briefing')}</div>}

      {b && (
        <>
          <section className="rounded-lg border bg-white p-4">
            <p className="text-xs text-gray-500">
              For {b.day}, from figures up to {b.dataDay}
              {b.costUsd != null ? ` · AI cost $${b.costUsd.toFixed(2)}` : ''}
            </p>
            <h2 className="mt-1 text-lg font-semibold">{b.headline}</h2>
            <p className="mt-2 whitespace-pre-wrap break-words text-sm text-gray-700">{b.summary}</p>
          </section>

          {b.decisions.length > 0 && (
            <section className="flex flex-col gap-2">
              <h3 className="font-semibold">Decisions to consider</h3>
              {b.decisions.map((d, i) => (
                <div key={i} className="rounded-lg border bg-white p-3">
                  <p className="font-medium">{d.title}</p>
                  {d.why && <p className="mt-1 text-sm text-gray-600">{d.why}</p>}
                  {(d.metric || d.expect) && (
                    <p className="mt-1 text-xs text-gray-500">
                      {d.metric && <>Watch: {d.metric}. </>}
                      {d.expect && <>Expected: {d.expect}</>}
                    </p>
                  )}
                </div>
              ))}
            </section>
          )}

          <section className="flex flex-col gap-2">
            <h3 className="font-semibold">
              Tasks <span className="text-sm font-normal text-gray-500">({openTasks} open)</span>
            </h3>
            {b.tasks.length ? b.tasks.map((t) => <TaskRow key={t.id} task={t} />) : <p className="text-sm text-gray-500">No tasks for this day.</p>}
          </section>

          <section className="flex flex-col gap-2">
            <h3 className="font-semibold">Facebook Page post</h3>
            <PagePost b={b} isSuperAdmin={isSuperAdmin} />
          </section>

          {figures.length > 0 && (
            <details className="rounded-lg border bg-white p-4">
              <summary className="cursor-pointer font-semibold">Figures the briefing used</summary>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-sm">
                  <tbody>
                    {figures.map(([k, v]) => (
                      <tr key={k} className="border-t">
                        <td className="py-1.5 pr-4 text-gray-600">{k}</td>
                        <td className="py-1.5 font-medium tabular-nums">{show(v)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          )}
        </>
      )}
    </div>
  );
}
