'use client';

// AI Daily Briefing. Phone: one column, "now" first (alerts, actions), then the day's briefing.
// Wide screens (xl): the briefing on the left, the live watch and actions in a rail on the right.
import Link from 'next/link';
import { useState } from 'react';
import { Activity, ClipboardList, Inbox, Megaphone, MessageSquare, PhoneCall, Presentation, Radar, Sparkles, Zap } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useAuth } from '@/redux/store/hooks/useAuth';
import { useGetAiActionsQuery, useGetAiBriefingQuery, useGetAiBriefingsQuery, useGetAiGrowthQuery, useGetAiPulseQuery } from '@/redux/store/api/aiBriefing/aiBriefingApi';
import AiActions from './_components/AiActions';
import AiPulse from './_components/AiPulse';
import Briefing, { POST_STATUS } from './_components/Briefing';
import Growth from './_components/Growth';
import { TONE, dhakaToday, jumpTo, prettyDay, type Tone } from './_components/parts';

type Tile = { id: string; icon: LucideIcon; label: string; value: string; sub: string; tone: Tone };

function Glance({ tiles }: { tiles: Tile[] }) {
  return (
    <nav aria-label="Jump to a section" className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-5">
      {tiles.map((t, i) => (
        <button
          key={t.id}
          type="button"
          onClick={() => jumpTo(t.id)}
          className={cn(
            'flex min-w-0 flex-col gap-1 rounded-xl border p-3 text-left shadow-sm transition hover:shadow-md active:scale-[0.98]',
            // five tiles: on a phone the last one takes the whole row
            i === tiles.length - 1 && tiles.length % 2 === 1 && 'col-span-2 md:col-span-1',
            TONE[t.tone].tile,
          )}
        >
          <span className="flex items-center gap-1.5 text-xs font-medium text-gray-600">
            <t.icon className={cn('h-4 w-4 shrink-0', TONE[t.tone].icon)} />
            <span className="truncate">{t.label}</span>
          </span>
          <span className="truncate text-xl font-bold leading-tight text-gray-900 md:text-lg xl:text-2xl">{t.value}</span>
          <span className="line-clamp-2 text-xs text-gray-500">{t.sub}</span>
        </button>
      ))}
    </nav>
  );
}

export default function AiBriefingPage() {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const today = dhakaToday();
  const { data: list, isLoading: listLoading } = useGetAiBriefingsQuery(14);
  const [day, setDay] = useState('');
  const selected = day || list?.[0]?.day || today;

  // The same queries the sections use (shared, not fetched twice), for the tiles at the top.
  const { data: b } = useGetAiBriefingQuery(selected);
  const { data: pulse } = useGetAiPulseQuery(undefined, { pollingInterval: 5 * 60_000 });
  const { data: open } = useGetAiActionsQuery('open', { pollingInterval: 60_000 });
  const { data: growth } = useGetAiGrowthQuery(undefined, { pollingInterval: 10 * 60_000 });

  const fresh = (pulse?.alerts ?? []).filter((a) => a.status === 'OPEN');
  const urgent = fresh.filter((a) => a.severity === 'CRITICAL').length;
  const waiting = (open ?? []).filter((a) => a.status === 'PROPOSED').length;
  const tasksOpen = b?.tasks.filter((t) => t.status === 'OPEN').length ?? 0;
  const tasksDone = b?.tasks.filter((t) => t.status === 'DONE').length ?? 0;
  const post = b ? POST_STATUS[b.pagePostStatus] : null;
  const calls = growth?.calls.counts;
  const toCall = calls ? calls.FRESH + calls.OLDER : 0;

  const tiles: Tile[] = [
    {
      id: 'watch',
      icon: Activity,
      label: 'Live watch',
      value: pulse ? (fresh.length ? String(fresh.length) : 'All clear') : '–',
      sub: !pulse ? 'loading' : urgent ? `${urgent} urgent` : fresh.length ? (fresh.length === 1 ? 'new alert' : 'new alerts') : 'nothing new',
      tone: urgent ? 'red' : fresh.length ? 'amber' : pulse ? 'green' : 'gray',
    },
    {
      id: 'actions',
      icon: Zap,
      label: 'Actions',
      value: open ? String(waiting) : '–',
      sub: waiting ? (isSuperAdmin ? 'waiting for you' : 'for the Super Admin') : 'nothing waiting',
      tone: waiting ? 'amber' : 'gray',
    },
    {
      id: 'tasks',
      icon: ClipboardList,
      label: 'Tasks',
      value: b ? String(tasksOpen) : '–',
      sub: b ? (b.tasks.length ? `open · ${tasksDone} of ${b.tasks.length} done` : 'none for this day') : 'no briefing',
      tone: b && tasksOpen ? 'blue' : b && b.tasks.length ? 'green' : 'gray',
    },
    {
      id: 'post',
      icon: Megaphone,
      label: 'Page post',
      value: post ? post.short : '–',
      sub: b?.pagePostProduct || (b ? 'for this day' : 'no briefing'),
      tone: post?.tone ?? 'gray',
    },
    {
      id: 'growth',
      icon: PhoneCall,
      label: 'Grow sales',
      value: growth ? String(toCall) : '–',
      sub: growth ? `orders to call · ${growth.refills.total} refills due` : 'loading',
      tone: calls?.FRESH ? 'amber' : toCall ? 'blue' : growth ? 'green' : 'gray',
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-1 py-3 sm:gap-5 sm:px-3 sm:py-5 xl:max-w-7xl">
      {/* On a phone the shortcuts go under the title, two to a row across the full width, so they never
          push the page sideways; from sm up they sit in one row on the right. */}
      <header className="flex flex-wrap items-start justify-between gap-3 px-1">
        <div className="flex min-w-0 flex-1 basis-56 flex-col gap-0.5">
          <h1 className="flex items-center gap-2 text-xl font-bold text-gray-900 sm:text-2xl">
            <Sparkles className="h-5 w-5 text-amber-600 sm:h-6 sm:w-6" /> AI Daily Briefing
          </h1>
          <p className="text-sm text-gray-500">{prettyDay(today)} · alerts every 2 hours, briefing every morning</p>
        </div>
        <nav aria-label="AI pages" className="grid w-full min-w-0 grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:justify-end">
          <Button asChild size="sm" variant="outline" className="max-sm:h-10">
            <Link href="/ai-briefing/inbox">
              <Inbox className="h-4 w-4" /> Inbox
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline" className="max-sm:h-10">
            <Link href="/ai-briefing/radar">
              <Radar className="h-4 w-4" /> Radar
            </Link>
          </Button>
          {isSuperAdmin && (
            <Button asChild size="sm" variant="outline" className="max-sm:h-10">
              <Link href="/ai-briefing/boardroom">
                <Presentation className="h-4 w-4" /> Weekly
              </Link>
            </Button>
          )}
          {isSuperAdmin && (
            <Button asChild size="sm" className="max-sm:h-10">
              <Link href="/ai-briefing/chat">
                <MessageSquare className="h-4 w-4" /> Ask the AI
              </Link>
            </Button>
          )}
        </nav>
      </header>

      <Glance tiles={tiles} />

      <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(380px,440px)] xl:items-start xl:gap-8">
        {/* "Now": first on a phone, the right-hand rail on a wide screen. */}
        <div className="flex min-w-0 flex-col gap-6 xl:col-start-2 xl:row-start-1">
          <AiPulse />
          <AiActions isSuperAdmin={isSuperAdmin} />
        </div>
        <div className="flex min-w-0 flex-col gap-6 xl:col-start-1 xl:row-start-1">
          <Briefing isSuperAdmin={isSuperAdmin} list={list ?? []} listLoading={listLoading} selected={selected} today={today} onSelect={setDay} />
          <Growth isSuperAdmin={isSuperAdmin} />
        </div>
      </div>
    </div>
  );
}
