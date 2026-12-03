'use client';

// AI inbox (Phase 3 stage 5): Messenger and Instagram chats, customers waiting for an answer first. The AI drafts a
// reply from the shop's facts and prices; a person checks it. Only the Super Admin can send from here, only after
// switching sending on in the settings, and only inside Meta's 24-hour reply window. Nothing is ever sent by itself.
// The open chat is kept in the address (?c=<id>&p=<platform>) so a refresh stays on it.
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  ArrowLeft,
  CircleAlert,
  Clock,
  Copy,
  ExternalLink,
  Inbox,
  Instagram,
  Loader2,
  MessageCircle,
  RefreshCw,
  Send,
  Settings2,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { apiErrorMessage } from '@/lib/apiError';
import { cn } from '@/lib/utils';
import { useAuth } from '@/redux/store/hooks/useAuth';
import {
  useDraftAiInboxReplyMutation,
  useGetAiInboxQuery,
  useGetAiInboxThreadQuery,
  useLazyGetAiInboxQuery,
  useSaveAiInboxSettingsMutation,
  useSendAiInboxReplyMutation,
} from '@/redux/store/api/aiBriefing/aiBriefingApi';
import type { InboxItem, InboxMessage, InboxPlatform, InboxSettings, InboxState, InboxUsage } from '@/types/aiBriefing.types';
import { Chip, dayTime, type Tone } from '../_components/parts';

const REPLY_MAX = 1000;

const TAG_LABEL: Record<string, string> = {
  PRICE: 'price',
  ORDER: 'wants to order',
  DELIVERY: 'delivery',
  WHOLESALE: 'wholesale',
  COMPLAINT: 'complaint',
  STOCK: 'in stock?',
};

type Filter = 'WAITING' | 'MISSED' | 'ALL';

/** 45 -> "45m", 135 -> "2h 15m", 3000 -> "2d". */
const dur = (minutes: number | null | undefined) => {
  const m = Math.max(0, Math.round(minutes ?? 0));
  if (m < 60) return `${m}m`;
  if (m < 1440) return `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}`;
  return `${Math.floor(m / 1440)}d`;
};

const metaInbox = (pageId: string | undefined) => `https://business.facebook.com/latest/inbox/all${pageId ? `?asset_id=${pageId}` : ''}`;

function PlatformIcon({ platform, className }: { platform: InboxPlatform; className?: string }) {
  return platform === 'instagram' ? (
    <Instagram className={cn('h-4 w-4 shrink-0 text-pink-600', className)} aria-label="Instagram" />
  ) : (
    <MessageCircle className={cn('h-4 w-4 shrink-0 text-blue-600', className)} aria-label="Messenger" />
  );
}

function StateChip({ state, waiting, left }: { state: InboxState; waiting: number | null; left: number | null }) {
  if (state === 'WAITING') {
    const tone: Tone = (left ?? 0) < 180 || (waiting ?? 0) >= 60 ? 'red' : 'amber';
    return <Chip tone={tone}>Waiting {dur(waiting)}</Chip>;
  }
  if (state === 'MISSED') return <Chip tone="gray">Missed</Chip>;
  return null;
}

// ---------------------------------------------------------------- the list

function Row({ item, active, onPick }: { item: InboxItem; active: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      onClick={onPick}
      className={cn(
        'flex w-full flex-col gap-1 rounded-lg border bg-white px-3 py-2.5 text-left transition hover:border-gray-300 hover:shadow-sm',
        active && 'border-amber-300 bg-amber-50/50 shadow-sm',
        item.state === 'WAITING' && !active && 'border-l-4 border-l-amber-400',
      )}
    >
      <div className="flex items-center gap-2">
        <PlatformIcon platform={item.platform} />
        <span className={cn('min-w-0 flex-1 truncate text-sm', item.state === 'WAITING' ? 'font-semibold text-gray-900' : 'font-medium text-gray-800')}>
          {item.customer}
        </span>
        <span className="shrink-0 text-[11px] text-gray-500">{dayTime(item.lastAt)}</span>
      </div>
      <p className="line-clamp-1 text-xs text-gray-600">
        {!item.lastFromCustomer && <span className="text-gray-400">You: </span>}
        {item.preview || '—'}
      </p>
      {(item.state !== 'ANSWERED' || item.tags.length > 0) && (
        <div className="flex flex-wrap items-center gap-1">
          <StateChip state={item.state} waiting={item.waitingMinutes} left={item.windowLeftMinutes} />
          {item.state === 'WAITING' && <span className="text-[11px] text-gray-500">{dur(item.windowLeftMinutes)} left to reply</span>}
          {item.tags.map((t) => (
            <Chip key={t} tone={t === 'COMPLAINT' ? 'red' : 'blue'}>
              {TAG_LABEL[t] ?? t.toLowerCase()}
            </Chip>
          ))}
        </div>
      )}
    </button>
  );
}

// ---------------------------------------------------------------- one chat

function Bubble({ m }: { m: InboxMessage }) {
  const extra = m.attachments.length ? `[${m.attachments.join(', ')}]` : '';
  return (
    <div className={cn('flex', m.fromCustomer ? 'justify-start' : 'justify-end')}>
      <div className={cn('flex max-w-[85%] flex-col gap-0.5', m.fromCustomer ? 'items-start' : 'items-end')}>
        <div
          className={cn(
            'whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm',
            m.fromCustomer ? 'rounded-bl-md border bg-white text-gray-800' : 'rounded-br-md bg-gray-900 text-white',
          )}
        >
          {m.text}
          {extra && <span className={cn('italic', m.text && 'ml-1', m.fromCustomer ? 'text-gray-500' : 'text-gray-300')}>{extra}</span>}
        </div>
        <span className="px-1 text-[11px] text-gray-400">{dayTime(m.at)}</span>
      </div>
    </div>
  );
}

function ChatPanel({
  id,
  platform,
  pageId,
  isSuperAdmin,
  usage,
  onBack,
}: {
  id: string;
  platform: InboxPlatform;
  pageId?: string;
  isSuperAdmin: boolean;
  usage?: InboxUsage;
  onBack: () => void;
}) {
  const { data: t, isFetching, isError, error, refetch } = useGetAiInboxThreadQuery({ id, platform });
  const [makeDraft, { isLoading: drafting }] = useDraftAiInboxReplyMutation();
  const [sendReply, { isLoading: sending }] = useSendAiInboxReplyMutation();
  const [text, setText] = useState('');
  const [usedDraftId, setUsedDraftId] = useState<string | undefined>();
  const [confirm, setConfirm] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const filledFor = useRef<string | null>(null);

  // a fresh saved draft fills the box once per chat (never over what someone typed)
  useEffect(() => {
    if (!t || t.id !== id || filledFor.current === id) return;
    filledFor.current = id;
    if (t.draft && !t.draft.stale && t.draft.text) {
      setText(t.draft.text);
      setUsedDraftId(t.draft.id);
    } else {
      setText('');
      setUsedDraftId(undefined);
    }
  }, [t, id]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end' });
  }, [t?.messages.length, id]);

  const capReached = !!usage && (usage.spentUsd >= usage.capUsd || usage.drafts >= usage.maxDrafts);
  const windowOpen = !!t?.windowLeftMinutes && t.windowLeftMinutes > 0;
  const hasCustomer = !!t?.messages.some((m) => m.fromCustomer);

  const draftNow = async () => {
    try {
      const res = await makeDraft({ id, platform }).unwrap();
      setText(res.draft.text);
      setUsedDraftId(res.draft.id);
      if (!res.draft.text) toast.message('The AI left this one to you. See its note.');
    } catch (err) {
      toast.error(apiErrorMessage(err, 'The AI could not write a draft. Try again.'));
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Reply copied. Paste it in Meta Business Suite.');
    } catch {
      toast.error('Could not copy. Select the text and copy it by hand.');
    }
  };

  const sendNow = async () => {
    try {
      await sendReply({ id, platform, text: text.trim(), draftId: usedDraftId }).unwrap();
      toast.success(`Sent to ${t?.customer ?? 'the customer'} on ${platform === 'instagram' ? 'Instagram' : 'Messenger'}.`);
      setText('');
      setUsedDraftId(undefined);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Not sent. Try again, or reply in Meta Business Suite.'));
    } finally {
      setConfirm(false);
    }
  };

  if (isError)
    return (
      <div className="flex flex-col gap-3 rounded-xl border bg-white p-4">
        <Button variant="ghost" size="sm" className="w-fit lg:hidden" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" /> Chats
        </Button>
        <p className="text-sm text-red-700">{apiErrorMessage(error, 'Could not open this chat.')}</p>
        <Button variant="outline" size="sm" className="w-fit" onClick={() => refetch()}>
          Try again
        </Button>
      </div>
    );

  if (!t || t.id !== id)
    return (
      <div className="flex flex-col gap-3 rounded-xl border bg-white p-4">
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="h-16 w-2/3" />
        <Skeleton className="ml-auto h-12 w-1/2" />
        <Skeleton className="h-24 w-full" />
      </div>
    );

  const failed = t.replies.filter((r) => r.status === 'FAILED');
  const tooLong = text.length > REPLY_MAX;

  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-xl border bg-white shadow-sm">
      {/* who and how long */}
      <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2.5 sm:px-4">
        <Button variant="ghost" size="icon" className="-ml-1 h-8 w-8 lg:hidden" onClick={onBack} aria-label="Back to chats">
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <PlatformIcon platform={t.platform} />
        <h2 className="min-w-0 flex-1 truncate text-base font-semibold text-gray-900">{t.customer}</h2>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => refetch()} disabled={isFetching} aria-label="Read the chat again">
          <RefreshCw className={cn('h-4 w-4', isFetching && 'animate-spin')} />
        </Button>
        <div className="flex w-full flex-wrap items-center gap-1.5">
          {t.state === 'WAITING' && <Chip tone="amber">Waiting for an answer</Chip>}
          {windowOpen ? (
            <span className="flex items-center gap-1 text-xs text-gray-600">
              <Clock className="h-3.5 w-3.5" /> {dur(t.windowLeftMinutes)} left to reply
            </span>
          ) : hasCustomer ? (
            <span className="text-xs text-gray-600">The 24-hour reply window is closed: answer in Meta Business Suite.</span>
          ) : null}
          {t.tags.map((tag) => (
            <Chip key={tag} tone={tag === 'COMPLAINT' ? 'red' : 'blue'}>
              {TAG_LABEL[tag] ?? tag.toLowerCase()}
            </Chip>
          ))}
        </div>
      </div>

      {/* the chat */}
      <div className="flex max-h-[50dvh] min-h-48 flex-col gap-2 overflow-y-auto bg-gray-50/70 px-3 py-3 sm:px-4 lg:max-h-[46dvh]">
        {t.messages.length === 0 && <p className="text-sm text-gray-500">No messages.</p>}
        {t.messages.map((m) => (
          <Bubble key={m.id} m={m} />
        ))}
        <div ref={bottom} />
      </div>

      {/* the reply */}
      <div className="flex flex-col gap-2 border-t px-3 py-3 sm:px-4">
        {failed.length > 0 && (
          <p className="flex items-start gap-1.5 rounded-lg bg-red-50 px-2.5 py-2 text-xs text-red-800">
            <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" /> The last reply from here did not go out: {failed[0].error ?? 'Meta refused it'}.
          </p>
        )}
        {t.draft?.stale && (
          <p className="rounded-lg bg-gray-100 px-2.5 py-2 text-xs text-gray-700">New messages came in after the last AI draft. Draft again for an up-to-date reply.</p>
        )}
        {t.draft?.note && !t.draft.stale && (
          <p className="flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-xs text-amber-900">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              <span className="font-semibold">Note for you (not sent): </span>
              {t.draft.note}
            </span>
          </p>
        )}
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          placeholder={hasCustomer ? 'Write a reply, or press "Draft with AI".' : 'Nothing to answer yet.'}
          className="min-h-24 resize-y bg-white text-base sm:text-sm"
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={draftNow} disabled={drafting || !hasCustomer || capReached || (usage && !usage.ready)}>
            {drafting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4 text-amber-600" />}
            {drafting ? 'Writing…' : t.draft && !t.draft.stale ? 'Draft again' : 'Draft with AI'}
          </Button>
          <Button variant="outline" size="sm" onClick={copy} disabled={!text.trim()}>
            <Copy className="h-4 w-4" /> Copy
          </Button>
          <Button variant="outline" size="sm" asChild>
            <a href={metaInbox(pageId)} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-4 w-4" /> Meta inbox
            </a>
          </Button>
          <span className={cn('ml-auto text-[11px]', tooLong ? 'font-semibold text-red-600' : 'text-gray-400')}>
            {text.length}/{REPLY_MAX}
          </span>
          {t.canSend && (
            <Button size="sm" onClick={() => setConfirm(true)} disabled={!text.trim() || tooLong || !windowOpen || sending}>
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Send
            </Button>
          )}
        </div>
        <p className="text-[11px] text-gray-500">
          {capReached
            ? "Today's AI draft budget is used up; it resets at midnight. You can still write and copy replies."
            : t.canSend
              ? 'Send posts this exact text as the Page. Read it first: the AI can be wrong.'
              : isSuperAdmin
                ? 'Sending from here is off (Inbox settings). Copy the reply and send it in Meta Business Suite.'
                : 'Only the Super Admin can send from here. Copy the reply and send it in Meta Business Suite.'}
        </p>
      </div>

      <AlertDialog open={confirm} onOpenChange={(o) => !sending && setConfirm(o)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Send to {t.customer} on {platform === 'instagram' ? 'Instagram' : 'Messenger'}?
            </AlertDialogTitle>
            <AlertDialogDescription>It goes out as the Page, exactly as written. A sent message cannot be taken back from here.</AlertDialogDescription>
          </AlertDialogHeader>
          <p className="max-h-60 overflow-y-auto whitespace-pre-wrap rounded-lg border bg-gray-50 px-3 py-2 text-sm text-gray-800">{text.trim()}</p>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={sending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={sending}
              onClick={(e) => {
                e.preventDefault();
                sendNow();
              }}
            >
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Send now
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ---------------------------------------------------------------- settings (Super Admin)

function SettingsSheet({ open, onOpenChange, settings }: { open: boolean; onOpenChange: (o: boolean) => void; settings?: InboxSettings }) {
  const [save, { isLoading }] = useSaveAiInboxSettingsMutation();
  const [facts, setFacts] = useState(settings?.facts ?? '');
  const [askOn, setAskOn] = useState(false);

  useEffect(() => {
    if (open) setFacts(settings?.facts ?? '');
  }, [open, settings?.facts]);

  const setSend = async (v: boolean) => {
    try {
      await save({ sendEnabled: v }).unwrap();
      toast.success(v ? 'Sending from the inbox is on.' : 'Sending from the inbox is off.');
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Not saved.'));
    } finally {
      setAskOn(false);
    }
  };

  const saveFacts = async () => {
    try {
      await save({ facts }).unwrap();
      toast.success('Shop facts saved. New drafts will use them.');
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Not saved.'));
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 p-0 sm:max-w-md">
        <SheetHeader className="shrink-0 border-b pr-12">
          <SheetTitle>Inbox settings</SheetTitle>
          <SheetDescription>What the AI may say, and whether you can send from this page.</SheetDescription>
        </SheetHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4">
          <div className="flex items-start justify-between gap-4 rounded-lg border p-3">
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium text-gray-900">Send replies from here</span>
              <span className="text-xs text-gray-500">
                Off: you copy replies into Meta Business Suite. On: a Send button for you (Super Admin) only, inside Meta&apos;s 24-hour window,
                always with a check first. Nothing is ever sent by itself.
              </span>
            </div>
            <Switch checked={!!settings?.sendEnabled} disabled={isLoading || !settings} onCheckedChange={(v) => (v ? setAskOn(true) : setSend(false))} />
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="inbox-facts" className="text-sm font-medium text-gray-900">
              Shop facts the AI may use
            </label>
            <p className="text-xs text-gray-500">
              Showroom address and hours, phone, payment methods, how orders by message work, return rules, wholesale terms. Prices and delivery
              charges come from the shop automatically. The AI says nothing it cannot find here or in the price list.
            </p>
            <Textarea id="inbox-facts" value={facts} onChange={(e) => setFacts(e.target.value)} rows={10} maxLength={3000} className="text-base sm:text-sm" />
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-gray-400">{facts.length}/3000</span>
              <Button size="sm" onClick={saveFacts} disabled={isLoading || facts === (settings?.facts ?? '')}>
                {isLoading && <Loader2 className="h-4 w-4 animate-spin" />} Save facts
              </Button>
            </div>
          </div>
        </div>

        <AlertDialog open={askOn} onOpenChange={(o) => !isLoading && setAskOn(o)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Switch sending on?</AlertDialogTitle>
              <AlertDialogDescription>
                You will get a Send button on each chat. Every reply still needs your click and a confirmation, and every send is recorded.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isLoading}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                disabled={isLoading}
                onClick={(e) => {
                  e.preventDefault();
                  setSend(true);
                }}
              >
                Switch on
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </SheetContent>
    </Sheet>
  );
}

// ---------------------------------------------------------------- the page

function InboxPage() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const current = params.get('c');
  const currentPlatform: InboxPlatform = params.get('p') === 'instagram' ? 'instagram' : 'messenger';
  const [filter, setFilter] = useState<Filter>('WAITING');
  const [settingsOpen, setSettingsOpen] = useState(false);

  const { data, isLoading, isFetching, isError, error, refetch } = useGetAiInboxQuery(undefined, { pollingInterval: 120_000 });
  const [readFresh] = useLazyGetAiInboxQuery();
  const [refreshing, setRefreshing] = useState(false);

  const pick = (item: { id: string; platform: InboxPlatform } | null) => {
    const q = new URLSearchParams(params.toString());
    if (item) {
      q.set('c', item.id);
      q.set('p', item.platform);
    } else {
      q.delete('c');
      q.delete('p');
    }
    router.replace(q.size ? `${pathname}?${q}` : pathname, { scroll: false });
  };

  const refresh = async () => {
    // asks Meta now instead of using the server's copy from the last 45 seconds
    setRefreshing(true);
    try {
      await readFresh({ fresh: true });
      await refetch();
    } finally {
      setRefreshing(false);
    }
  };

  const items = useMemo(() => data?.items ?? [], [data]);
  const shown = useMemo(() => (filter === 'ALL' ? items : items.filter((i) => i.state === filter)), [items, filter]);
  const counts = data?.counts;

  // start on "All" when nobody is waiting
  const firstLoad = useRef(true);
  useEffect(() => {
    if (!data || !firstLoad.current) return;
    firstLoad.current = false;
    if (!data.counts.waiting) setFilter(data.counts.missed ? 'MISSED' : 'ALL');
  }, [data]);

  const tabs: { key: Filter; label: string; n?: number }[] = [
    { key: 'WAITING', label: 'Waiting', n: counts?.waiting },
    { key: 'MISSED', label: 'Missed', n: counts?.missed },
    { key: 'ALL', label: 'All', n: items.length },
  ];

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-1 py-3 sm:px-3 sm:py-5">
      <header className="flex flex-col gap-2 px-1">
        <Link href="/ai-briefing" className="flex w-fit items-center gap-1 text-xs font-medium text-gray-500 hover:text-gray-800">
          <ArrowLeft className="h-3.5 w-3.5" /> AI Daily Briefing
        </Link>
        <div className="flex items-center justify-between gap-3">
          <h1 className="flex min-w-0 items-center gap-2 text-xl font-bold text-gray-900 sm:text-2xl">
            <Inbox className="h-5 w-5 shrink-0 text-amber-600 sm:h-6 sm:w-6" /> Inbox
            {!!counts?.waiting && <Chip tone={counts.waitingOverAnHour ? 'red' : 'amber'}>{counts.waiting} waiting</Chip>}
          </h1>
          <div className="flex shrink-0 items-center gap-2">
            {data?.usage && (
              <Chip tone={data.usage.spentUsd >= data.usage.capUsd ? 'red' : 'gray'} className="hidden sm:inline-flex">
                Drafts today ${data.usage.spentUsd.toFixed(2)} of ${data.usage.capUsd}
              </Chip>
            )}
            <Button variant="outline" size="sm" onClick={refresh} disabled={refreshing || isFetching} aria-label="Read the chats again">
              <RefreshCw className={cn('h-4 w-4', (refreshing || isFetching) && 'animate-spin')} />
            </Button>
            {isSuperAdmin && (
              <Button variant="outline" size="sm" onClick={() => setSettingsOpen(true)} aria-label="Inbox settings">
                <Settings2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
        <p className="text-sm text-gray-500">
          Messenger and Instagram chats, the ones waiting longest first. The AI drafts a reply from your prices and shop facts; you check it before
          it goes out.
        </p>
      </header>

      {isError && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{apiErrorMessage(error, 'Could not read the chats.')}</p>
      )}
      {data?.errors.map((e) => (
        <p key={e} className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Not read this time: {e}
        </p>
      ))}
      {data && !data.usage.ready && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">AI drafts are not set up on the server yet (the AI key is missing).</p>
      )}

      <div className="flex min-w-0 gap-4">
        {/* the list: always on wide screens, on phones only while no chat is open */}
        <div className={cn('flex w-full min-w-0 flex-col gap-3 lg:w-80 lg:shrink-0 xl:w-96', current && 'hidden lg:flex')}>
          <div className="flex gap-1 rounded-lg bg-gray-100 p-1">
            {tabs.map((tb) => (
              <button
                key={tb.key}
                type="button"
                onClick={() => setFilter(tb.key)}
                className={cn(
                  'flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium transition',
                  filter === tb.key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900',
                )}
              >
                {tb.label}
                {tb.n !== undefined && <span className="text-xs text-gray-500">{tb.n}</span>}
              </button>
            ))}
          </div>
          {isLoading ? (
            <div className="flex flex-col gap-2">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-20 w-full" />
              ))}
            </div>
          ) : shown.length === 0 ? (
            <p className="rounded-lg border border-dashed bg-white/60 px-3 py-6 text-center text-sm text-gray-500">
              {filter === 'WAITING' ? 'Nobody is waiting for an answer.' : filter === 'MISSED' ? 'No missed chats.' : 'No chats.'}
            </p>
          ) : (
            <div className="flex flex-col gap-1.5 lg:max-h-[calc(100dvh-15rem)] lg:overflow-y-auto lg:pr-1">
              {filter === 'MISSED' && (
                <p className="px-1 text-xs text-gray-500">
                  Meta&apos;s 24-hour reply window has closed on these. Open them in Meta Business Suite to answer.
                </p>
              )}
              {shown.map((i) => (
                <Row key={`${i.platform}:${i.id}`} item={i} active={i.id === current} onPick={() => pick(i)} />
              ))}
            </div>
          )}
          {data && <p className="px-1 text-[11px] text-gray-400">Read from Meta {dayTime(data.readAt)}; checks again every 2 minutes while open.</p>}
        </div>

        {/* the open chat */}
        <div className={cn('min-w-0 flex-1', !current && 'hidden lg:block')}>
          {current ? (
            <ChatPanel
              key={`${currentPlatform}:${current}`}
              id={current}
              platform={currentPlatform}
              pageId={data?.pageId}
              isSuperAdmin={isSuperAdmin}
              usage={data?.usage}
              onBack={() => pick(null)}
            />
          ) : (
            <div className="flex h-full min-h-64 flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-white/60 p-6 text-center">
              <Inbox className="h-8 w-8 text-gray-300" />
              <p className="text-sm text-gray-500">Pick a chat to read it and draft a reply.</p>
            </div>
          )}
        </div>
      </div>

      {isSuperAdmin && <SettingsSheet open={settingsOpen} onOpenChange={setSettingsOpen} settings={data?.settings} />}
    </div>
  );
}

export default function AiInboxPage() {
  return (
    <Suspense fallback={null}>
      <InboxPage />
    </Suspense>
  );
}

