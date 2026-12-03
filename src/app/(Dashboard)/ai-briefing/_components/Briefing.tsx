'use client';

// The day's briefing: summary, decisions, tasks, the Page post and the figures it used. The day picker lives
// here because it only changes this part; the live watch and the actions are always "now".
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  BarChart3,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Copy,
  ExternalLink,
  Lightbulb,
  Loader2,
  Megaphone,
  Newspaper,
  RotateCcw,
  Send,
  SkipForward,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { useConfirm } from '@/components/admin/ConfirmProvider';
import { apiErrorMessage, apiErrorStatus } from '@/lib/apiError';
import { formatNumber } from '@/lib/money';
import { cn } from '@/lib/utils';
import {
  useEditAiPagePostMutation,
  useGetAiBriefingQuery,
  usePublishAiPagePostMutation,
  useSkipAiPagePostMutation,
  useUpdateAiTaskMutation,
} from '@/redux/store/api/aiBriefing/aiBriefingApi';
import type { AiBriefing, AiBriefingListItem, AiPostStatus, AiTask } from '@/types/aiBriefing.types';
import { Card, Chip, Section, prettyDay, type Tone } from './parts';

export const POST_STATUS: Record<AiPostStatus, { text: string; short: string; tone: Tone }> = {
  NONE: { text: 'No post today', short: 'None today', tone: 'gray' },
  DRAFT: { text: 'Waiting for your approval', short: 'To approve', tone: 'amber' },
  HELD: { text: 'Held: needs a fix', short: 'Needs a fix', tone: 'red' },
  PUBLISHING: { text: 'Publishing…', short: 'Publishing', tone: 'blue' },
  PUBLISHED: { text: 'Published on the Page', short: 'Published', tone: 'green' },
  FAILED: { text: 'Facebook refused it', short: 'Failed', tone: 'red' },
  SKIPPED: { text: 'Skipped', short: 'Skipped', tone: 'gray' },
};

const PRIORITY: Record<number, { text: string; tone: Tone }> = {
  1: { text: 'High', tone: 'red' },
  2: { text: 'Normal', tone: 'gray' },
  3: { text: 'Low', tone: 'gray' },
};

/** A figure from the worker, shown as given: numbers get thousands separators, nothing is recalculated. */
const show = (v: unknown): string => {
  if (typeof v === 'number') return formatNumber(v);
  if (v === null || v === undefined || v === '') return 'n/a';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
};

function DayPicker({
  list,
  selected,
  today,
  disabled,
  onSelect,
}: {
  list: AiBriefingListItem[];
  selected: string;
  today: string;
  disabled: boolean;
  onSelect: (day: string) => void;
}) {
  // Newest first, as the backend lists them; a picked day without a briefing (today, early) is added on top.
  const days = list.some((x) => x.day === selected) ? list.map((x) => x.day) : [selected, ...list.map((x) => x.day)];
  const i = days.indexOf(selected);
  const older = days[i + 1];
  const newer = i > 0 ? days[i - 1] : undefined;
  return (
    <div className="flex items-center gap-1">
      <Button variant="outline" size="icon-sm" aria-label="Older briefing" disabled={disabled || !older} onClick={() => older && onSelect(older)}>
        <ChevronLeft />
      </Button>
      <select
        id="ai-day"
        aria-label="Briefing day"
        className="h-8 rounded-md border bg-white px-2 text-sm"
        value={selected}
        onChange={(e) => onSelect(e.target.value)}
        disabled={disabled}
      >
        {days.map((d) => (
          <option key={d} value={d}>
            {prettyDay(d)}
            {d === today ? ' · today' : ''}
          </option>
        ))}
      </select>
      <Button variant="outline" size="icon-sm" aria-label="Newer briefing" disabled={disabled || !newer} onClick={() => newer && onSelect(newer)}>
        <ChevronRight />
      </Button>
    </div>
  );
}

function TaskRow({ task }: { task: AiTask }) {
  const [update, { isLoading }] = useUpdateAiTaskMutation();
  const set = async (status: AiTask['status']) => {
    try {
      await update({ id: task.id, status }).unwrap();
    } catch (e) {
      toast.error(apiErrorMessage(e, 'Could not update the task'));
    }
  };
  const done = task.status === 'DONE';
  const skipped = task.status === 'SKIPPED';
  const p = PRIORITY[task.priority] ?? PRIORITY[2];
  return (
    <li className={cn('flex items-start gap-3 rounded-xl border p-3', task.status === 'OPEN' ? 'bg-white' : 'bg-gray-50')}>
      <button
        type="button"
        aria-label={done ? 'Mark as not done' : 'Mark as done'}
        disabled={isLoading || skipped}
        onClick={() => set(done ? 'OPEN' : 'DONE')}
        className={cn(
          'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
          done ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-gray-300 bg-white text-transparent hover:border-emerald-500 hover:text-emerald-500',
          skipped && 'opacity-40',
        )}
      >
        {isLoading ? <Loader2 className="h-4 w-4 animate-spin text-gray-500" /> : <Check className="h-4 w-4" />}
      </button>
      <div className="min-w-0 flex-1 pt-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={cn('break-words font-medium', task.status !== 'OPEN' && 'text-gray-500 line-through')}>{task.title}</span>
          {task.priority !== 2 && <Chip tone={task.status === 'OPEN' ? p.tone : 'gray'}>{p.text}</Chip>}
          {task.area && <Chip>{task.area}</Chip>}
          {skipped && <Chip>Skipped</Chip>}
        </div>
        {task.detail && <p className="mt-1 whitespace-pre-wrap break-words text-sm text-gray-600">{task.detail}</p>}
      </div>
      {task.status === 'OPEN' ? (
        <Button size="sm" variant="ghost" className="shrink-0 text-gray-600" disabled={isLoading} onClick={() => set('SKIPPED')}>
          <SkipForward /> <span className="hidden @sm:inline">Skip</span>
        </Button>
      ) : (
        skipped && (
          <Button size="sm" variant="ghost" className="shrink-0 text-gray-600" disabled={isLoading} onClick={() => set('OPEN')}>
            <RotateCcw /> <span className="hidden @sm:inline">Undo</span>
          </Button>
        )
      )}
    </li>
  );
}

function Tasks({ tasks }: { tasks: AiTask[] }) {
  const sorted = useMemo(
    () => [...tasks].sort((a, b) => Number(a.status !== 'OPEN') - Number(b.status !== 'OPEN') || a.priority - b.priority),
    [tasks],
  );
  const open = tasks.filter((t) => t.status === 'OPEN').length;
  const done = tasks.filter((t) => t.status === 'DONE').length;
  const finished = tasks.length - open;
  return (
    <Section
      id="tasks"
      icon={ClipboardList}
      title="Tasks"
      badge={open > 0 && <Chip tone="amber">{open} open</Chip>}
      right={tasks.length > 0 && <span className="text-xs text-gray-500">{done} of {tasks.length} done</span>}
    >
      {tasks.length > 0 && (
        <div className="h-1.5 overflow-hidden rounded-full bg-gray-200" role="progressbar" aria-valuemin={0} aria-valuemax={tasks.length} aria-valuenow={finished}>
          <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${(finished / tasks.length) * 100}%` }} />
        </div>
      )}
      {tasks.length ? (
        <ul className="flex flex-col gap-2">
          {sorted.map((t) => (
            <TaskRow key={t.id} task={t} />
          ))}
        </ul>
      ) : (
        <Card className="text-sm text-gray-500">No tasks for this day.</Card>
      )}
    </Section>
  );
}

function PagePost({ b, isSuperAdmin }: { b: AiBriefing; isSuperAdmin: boolean }) {
  const confirm = useConfirm();
  const [caption, setCaption] = useState(b.pagePostCaption ?? '');
  const [edit, { isLoading: saving }] = useEditAiPagePostMutation();
  const [publish, { isLoading: publishing }] = usePublishAiPagePostMutation();
  const [skip, { isLoading: skipping }] = useSkipAiPagePostMutation();

  useEffect(() => setCaption(b.pagePostCaption ?? ''), [b.pagePostCaption]);

  const label = POST_STATUS[b.pagePostStatus];
  const waiting = ['DRAFT', 'HELD', 'FAILED'].includes(b.pagePostStatus);
  const editable = isSuperAdmin && waiting;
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
    if (!(await confirm({ title: "Skip today's Page post?", confirmText: 'Skip' }))) return;
    try {
      await skip(b.id).unwrap();
    } catch (e) {
      toast.error(apiErrorMessage(e, 'Could not skip'));
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(b.pagePostCaption ?? '');
      toast.success('Caption copied');
    } catch {
      toast.error('Could not copy');
    }
  };

  return (
    <Section
      id="post"
      icon={Megaphone}
      title="Facebook Page post"
      right={<Chip tone={label.tone} className="text-xs">{label.text}</Chip>}
    >
      {b.pagePostStatus === 'NONE' ? (
        <Card className="text-sm text-gray-600">The worker did not prepare a Page post for this day.</Card>
      ) : (
        <Card className="flex flex-col gap-3">
          {b.pagePostProduct && <p className="font-semibold">{b.pagePostProduct}</p>}
          {(b.pagePostHeldReason || b.pagePostError) && (
            <p className="rounded-md bg-red-50 p-2 text-sm text-red-700">{b.pagePostError || b.pagePostHeldReason}</p>
          )}
          <div className="grid gap-4 @xl:grid-cols-[minmax(0,240px)_minmax(0,1fr)]">
            {b.pagePostImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- the exact picture Facebook will receive
              <img
                src={b.pagePostImageUrl}
                alt={b.pagePostProduct || 'Page post picture'}
                className="mx-auto max-h-[360px] w-full rounded-lg border bg-gray-50 object-contain"
              />
            ) : (
              <div className="rounded-lg border border-dashed p-6 text-center text-sm text-gray-500">No picture</div>
            )}
            <div className="flex min-w-0 flex-col gap-3">
              {editable ? (
                <Textarea
                  id="ai-caption"
                  aria-label="Caption"
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  rows={10}
                  className="min-h-[200px] text-sm"
                />
              ) : (
                <pre className="max-h-[360px] overflow-y-auto whitespace-pre-wrap break-words rounded-lg bg-gray-50 p-3 font-sans text-sm">
                  {b.pagePostCaption}
                </pre>
              )}
              {editable && changed && <p className="text-xs text-gray-500">Save the caption first; it is checked again before it can be published.</p>}
              <div className="flex flex-col gap-2 @md:flex-row @md:flex-wrap">
                {editable && changed && (
                  <Button variant="outline" className="w-full @md:w-auto" disabled={saving} onClick={save}>
                    {saving && <Loader2 className="animate-spin" />} Save caption
                  </Button>
                )}
                {editable && (
                  <Button className="w-full @md:w-auto" disabled={publishing || changed || b.pagePostStatus === 'HELD'} onClick={approve}>
                    {publishing ? <Loader2 className="animate-spin" /> : <Send />} Approve &amp; Publish
                  </Button>
                )}
                {b.pagePostCaption && !changed && (
                  <Button variant="outline" className="w-full @md:w-auto" onClick={copy}>
                    <Copy /> Copy caption
                  </Button>
                )}
                {b.pagePostStatus === 'PUBLISHED' && b.pagePostId && (
                  <Button asChild variant="outline" className="w-full @md:w-auto">
                    <a href={`https://www.facebook.com/${b.pagePostId}`} target="_blank" rel="noreferrer">
                      <ExternalLink /> Open on Facebook
                    </a>
                  </Button>
                )}
                {editable && (
                  <Button variant="ghost" className="w-full text-gray-600 @md:w-auto" disabled={skipping} onClick={doSkip}>
                    <SkipForward /> Skip
                  </Button>
                )}
              </div>
              {!isSuperAdmin && waiting && <p className="text-xs text-gray-500">Only the Super Admin can publish on the Page.</p>}
            </div>
          </div>
        </Card>
      )}
    </Section>
  );
}

export default function Briefing({
  isSuperAdmin,
  list,
  listLoading,
  selected,
  today,
  onSelect,
}: {
  isSuperAdmin: boolean;
  list: AiBriefingListItem[];
  listLoading: boolean;
  selected: string;
  today: string;
  onSelect: (day: string) => void;
}) {
  const { data: b, isLoading, isFetching, error } = useGetAiBriefingQuery(selected);
  const missing = !!error && apiErrorStatus(error) === 404;
  const figures = useMemo(() => Object.entries((b?.figures ?? {}) as Record<string, unknown>), [b]);

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <Section
        id="briefing"
        icon={Newspaper}
        iconClass="text-amber-600"
        title="Morning briefing"
        right={<DayPicker list={list} selected={selected} today={today} disabled={listLoading} onSelect={onSelect} />}
      >
        {isLoading && <Skeleton className="h-40 w-full rounded-xl" />}
        {missing && (
          <Card className="border-amber-200 bg-amber-50 text-sm text-amber-900">
            {selected === today
              ? "Today's briefing has not arrived yet. The worker sends it each morning at about 10:10 Dhaka time; if it is later than that, the morning run did not finish: check the worker's log on the server."
              : `There is no briefing for ${prettyDay(selected)}.`}
          </Card>
        )}
        {error && !missing && (
          <Card className="border-red-200 bg-red-50 text-sm text-red-700">{apiErrorMessage(error, 'Could not load the briefing')}</Card>
        )}
        {b && (
          <Card className={cn('flex flex-col gap-2', isFetching && 'opacity-60')}>
            <p className="text-xs text-gray-500">
              {prettyDay(b.day)} · figures up to {prettyDay(b.dataDay)}
              {b.costUsd != null ? ` · AI cost $${b.costUsd.toFixed(2)}` : ''}
            </p>
            <h3 className="text-lg font-semibold leading-snug text-gray-900 sm:text-xl">{b.headline}</h3>
            <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed text-gray-700">{b.summary}</p>
          </Card>
        )}
      </Section>

      {b && b.decisions.length > 0 && (
        <Section id="decisions" icon={Lightbulb} iconClass="text-amber-600" title="Decisions to consider" badge={<Chip>{b.decisions.length}</Chip>}>
          <ol className="flex flex-col gap-2">
            {b.decisions.map((d, i) => (
              <li key={i} className="flex gap-3 rounded-xl border bg-white p-3 shadow-sm">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-100 text-sm font-semibold text-amber-800">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="break-words font-medium">{d.title}</p>
                  {d.why && <p className="mt-1 break-words text-sm text-gray-600">{d.why}</p>}
                  {(d.metric || d.expect) && (
                    <div className="mt-2 flex flex-col gap-1 text-xs text-gray-600 @lg:flex-row @lg:gap-4">
                      {d.metric && (
                        <span>
                          <span className="font-semibold text-gray-700">Watch:</span> {d.metric}
                        </span>
                      )}
                      {d.expect && (
                        <span>
                          <span className="font-semibold text-gray-700">Expected:</span> {d.expect}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </Section>
      )}

      {b && <Tasks tasks={b.tasks} />}
      {b && <PagePost b={b} isSuperAdmin={isSuperAdmin} />}

      {b && figures.length > 0 && (
        <details className="group @container rounded-xl border bg-white shadow-sm">
          <summary className="flex cursor-pointer list-none items-center gap-2 p-3 font-semibold sm:p-4">
            <BarChart3 className="h-5 w-5 text-gray-600" /> Figures the briefing used
            <ChevronRight className="ml-auto h-4 w-4 text-gray-400 transition-transform group-open:rotate-90" />
          </summary>
          <dl className="grid border-t text-sm @xl:grid-cols-2">
            {figures.map(([k, v]) => (
              <div key={k} className="flex items-baseline justify-between gap-3 border-b px-3 py-2 last:border-b-0 sm:px-4">
                <dt className="min-w-0 text-gray-600">{k}</dt>
                <dd className="max-w-[55%] break-words text-right font-medium tabular-nums">{show(v)}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
    </div>
  );
}
