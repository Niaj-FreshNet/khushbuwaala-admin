'use client';

// Ask the AI (Phase 3 stage 4): the Super Admin asks about the business in plain words. The AI reads the shop's own
// figures through fixed tools; it can only propose a change as an action card, approved on the AI Daily Briefing page.
// The open chat is kept in the address (?c=<id>) so a refresh stays on it.
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ArrowLeft, ArrowUp, History, Loader2, MessageSquare, Plus, Sparkles, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { apiErrorMessage } from '@/lib/apiError';
import { cn } from '@/lib/utils';
import { useAuth } from '@/redux/store/hooks/useAuth';
import { useGetAiChatQuery, useGetAiChatsQuery, useSendAiChatMutation } from '@/redux/store/api/aiBriefing/aiBriefingApi';
import type { AiActionStatus, AiChatCard, AiChatMessage, AiChatSummary, AiChatUsage } from '@/types/aiBriefing.types';
import { Chip, dayTime, type Tone } from '../_components/parts';

const STARTERS = [
  'How did we do this week compared with last week?',
  'Which products made the most profit this month?',
  'What should I restock first, and how much?',
  'How are the Facebook ads doing? Should the budget change?',
  'এই মাসে খরচ কোথায় সবচেয়ে বেশি হয়েছে?',
  'আজ কী কী কাজ জরুরি?',
];

const TOOL_LABEL: Record<string, string> = {
  sales_and_profit: 'sales & profit',
  top_products: 'top products',
  product_details: 'products',
  stock_overview: 'stock',
  expenses: 'expenses',
  ads_results: 'ad results',
  shop_status: 'alerts & lists',
  propose_budget_change: 'proposed a card',
  propose_ad_status: 'proposed a card',
  propose_discount: 'proposed a card',
};

const CARD_STATUS: Record<AiActionStatus, { label: string; tone: Tone }> = {
  PROPOSED: { label: 'Waiting for you', tone: 'amber' },
  EXECUTING: { label: 'Running', tone: 'blue' },
  EXECUTED: { label: 'Done', tone: 'green' },
  FAILED: { label: 'Failed', tone: 'red' },
  REJECTED: { label: 'Rejected', tone: 'gray' },
  EXPIRED: { label: 'Expired', tone: 'gray' },
  REVERTED: { label: 'Undone', tone: 'gray' },
};

// ---------------------------------------------------------------- light formatting for answers (bold, lists)

function Inline({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith('**') && p.endsWith('**') && p.length > 4 ? (
          <strong key={i} className="font-semibold text-gray-900">
            {p.slice(2, -2)}
          </strong>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

/** Paragraphs and "- " / "1. " lists, nothing else (React escapes the text). */
function Rich({ text }: { text: string }) {
  const blocks: { kind: 'p' | 'ul' | 'ol'; lines: string[] }[] = [];
  for (const raw of text.split('\n')) {
    const line = raw.trimEnd();
    const bullet = /^\s*[-*•]\s+(.*)$/.exec(line);
    const numbered = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    const kind = bullet ? 'ul' : numbered ? 'ol' : 'p';
    const content = bullet?.[1] ?? numbered?.[1] ?? line;
    const last = blocks[blocks.length - 1];
    if (!line.trim()) {
      blocks.push({ kind: 'p', lines: [] });
      continue;
    }
    if (last && last.kind === kind && (kind !== 'p' || last.lines.length)) last.lines.push(content);
    else blocks.push({ kind, lines: [content] });
  }
  return (
    <div className="flex flex-col gap-2 text-sm leading-relaxed text-gray-800">
      {blocks
        .filter((b) => b.lines.length)
        .map((b, i) =>
          b.kind === 'p' ? (
            <p key={i} className="whitespace-pre-line">
              <Inline text={b.lines.join('\n')} />
            </p>
          ) : b.kind === 'ul' ? (
            <ul key={i} className="flex list-disc flex-col gap-1 pl-5 marker:text-gray-400">
              {b.lines.map((l, j) => (
                <li key={j}>
                  <Inline text={l} />
                </li>
              ))}
            </ul>
          ) : (
            <ol key={i} className="flex list-decimal flex-col gap-1 pl-5 marker:text-gray-400">
              {b.lines.map((l, j) => (
                <li key={j}>
                  <Inline text={l} />
                </li>
              ))}
            </ol>
          ),
        )}
    </div>
  );
}

// ---------------------------------------------------------------- messages

function CardLink({ card }: { card: AiChatCard }) {
  const s = CARD_STATUS[card.status] ?? { label: card.status, tone: 'gray' as Tone };
  return (
    <Link
      href="/ai-briefing#actions"
      className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50/60 px-3 py-2 text-sm transition hover:bg-amber-50"
    >
      <Zap className="h-4 w-4 shrink-0 text-amber-600" />
      <span className="min-w-0 flex-1 truncate font-medium text-gray-900">{card.title}</span>
      <Chip tone={s.tone}>{s.label}</Chip>
    </Link>
  );
}

function Bubble({ m }: { m: AiChatMessage }) {
  if (m.role === 'USER')
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-gray-900 px-3.5 py-2.5 text-sm text-white">{m.text}</div>
      </div>
    );
  const read = [...new Set(m.tools.map((t) => TOOL_LABEL[t] ?? t))];
  return (
    <div className="flex gap-2.5">
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-100">
        <Sparkles className="h-4 w-4 text-amber-600" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="rounded-2xl rounded-tl-md border bg-white px-3.5 py-3 shadow-sm">
          <Rich text={m.text} />
        </div>
        {m.cards.length > 0 && (
          <div className="flex flex-col gap-1.5">
            {m.cards.map((c) => (
              <CardLink key={c.id} card={c} />
            ))}
            <p className="text-xs text-gray-500">Nothing changes until you press Approve on the card in AI Daily Briefing → Actions.</p>
          </div>
        )}
        <p className="text-[11px] text-gray-400">
          {dayTime(m.at)}
          {read.length ? ` · read ${read.join(', ')}` : ''}
          {m.costUsd ? ` · $${m.costUsd.toFixed(3)}` : ''}
        </p>
      </div>
    </div>
  );
}

function Thinking() {
  return (
    <div className="flex gap-2.5">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-100">
        <Sparkles className="h-4 w-4 text-amber-600" />
      </span>
      <div className="flex items-center gap-2 rounded-2xl rounded-tl-md border bg-white px-3.5 py-2.5 text-sm text-gray-500 shadow-sm">
        <Loader2 className="h-4 w-4 animate-spin" /> Reading the figures…
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- chat list

function ChatList({ chats, current, onPick }: { chats: AiChatSummary[]; current: string | null; onPick: (id: string | null) => void }) {
  return (
    <div className="flex flex-col gap-1">
      <Button variant="outline" size="sm" className="mb-2 justify-start" onClick={() => onPick(null)}>
        <Plus className="h-4 w-4" /> New chat
      </Button>
      {chats.length === 0 && <p className="px-2 text-xs text-gray-500">Your chats will appear here.</p>}
      {chats.map((c) => (
        <button
          key={c.id}
          type="button"
          onClick={() => onPick(c.id)}
          className={cn('flex flex-col rounded-lg px-2.5 py-2 text-left transition hover:bg-gray-100', c.id === current && 'bg-gray-100')}
        >
          <span className="truncate text-sm font-medium text-gray-900">{c.title}</span>
          <span className="text-[11px] text-gray-500">{dayTime(c.updatedAt)}</span>
        </button>
      ))}
    </div>
  );
}

function UsageChip({ usage }: { usage?: AiChatUsage }) {
  if (!usage) return null;
  const tone: Tone = usage.spentUsd >= usage.capUsd ? 'red' : usage.spentUsd >= usage.capUsd * 0.8 ? 'amber' : 'gray';
  return (
    <Chip tone={tone} className="shrink-0">
      Today ${usage.spentUsd.toFixed(2)} of ${usage.capUsd}
    </Chip>
  );
}

// ---------------------------------------------------------------- the page

function ChatPage() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const current = params.get('c');
  const [listOpen, setListOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);

  const { data: list, isLoading: listLoading } = useGetAiChatsQuery();
  const { data: chat, isFetching: chatLoading } = useGetAiChatQuery(current ?? '', { skip: !current });
  const [send, { isLoading: sending }] = useSendAiChatMutation();

  const messages = current && chat?.chat.id === current ? chat.messages : [];
  const usage = list?.usage;
  const blocked = usage && (!usage.ready || usage.off);

  const pick = (id: string | null) => {
    setListOpen(false);
    const q = new URLSearchParams(params.toString());
    if (id) q.set('c', id);
    else q.delete('c');
    router.replace(q.size ? `${pathname}?${q}` : pathname, { scroll: false });
  };

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, pending]);

  const ask = async (text: string) => {
    const t = text.trim();
    if (!t || sending) return;
    setPending(t);
    setDraft('');
    try {
      const res = await send({ chatId: current ?? undefined, text: t }).unwrap();
      if (res.chat.id !== current) pick(res.chat.id);
    } catch (err) {
      setDraft(t); // keep the question so it can be sent again
      toast.error(apiErrorMessage(err, 'The AI could not answer. Try again.'));
    } finally {
      setPending(null);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl gap-6 px-1 py-3 sm:px-3 sm:py-5">
      {/* chats, on wide screens */}
      <aside className="hidden w-60 shrink-0 lg:block">
        <div className="sticky top-20 max-h-[calc(100dvh-6rem)] overflow-y-auto">
          {listLoading ? <Skeleton className="h-40 w-full" /> : <ChatList chats={list?.chats ?? []} current={current} onPick={pick} />}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <header className="flex flex-col gap-2 px-1">
          <Link href="/ai-briefing" className="flex w-fit items-center gap-1 text-xs font-medium text-gray-500 hover:text-gray-800">
            <ArrowLeft className="h-3.5 w-3.5" /> AI Daily Briefing
          </Link>
          <div className="flex items-center justify-between gap-3">
            <h1 className="flex min-w-0 items-center gap-2 text-xl font-bold text-gray-900 sm:text-2xl">
              <MessageSquare className="h-5 w-5 shrink-0 text-amber-600 sm:h-6 sm:w-6" /> Ask the AI
            </h1>
            <div className="flex shrink-0 items-center gap-2">
              <UsageChip usage={usage} />
              <Button variant="outline" size="sm" className="lg:hidden" onClick={() => setListOpen(true)} aria-label="Chats">
                <History className="h-4 w-4" />
              </Button>
              {current && (
                <Button variant="outline" size="sm" className="lg:hidden" onClick={() => pick(null)} aria-label="New chat">
                  <Plus className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
          <p className="text-sm text-gray-500">The shop&apos;s own figures, in plain words. It can suggest a change; you approve it in Actions.</p>
        </header>

        {blocked && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            {usage?.off ? 'The AI chat is switched off on the server.' : 'The AI chat is not set up on the server yet (the AI key is missing).'}
          </p>
        )}

        <div className="flex min-h-[40vh] flex-col gap-4">
          {current && chatLoading && !messages.length ? (
            <div className="flex flex-col gap-3">
              <Skeleton className="ml-auto h-10 w-2/3" />
              <Skeleton className="h-28 w-full" />
            </div>
          ) : !messages.length && !pending ? (
            <div className="flex flex-col gap-3 rounded-xl border border-dashed bg-white/60 p-4">
              <p className="text-sm text-gray-600">
                Ask about sales, profit, products, stock, expenses or the ads, in English or Bangla. For example:
              </p>
              <div className="flex flex-wrap gap-2">
                {STARTERS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={!!blocked || sending}
                    onClick={() => ask(s)}
                    className="rounded-full border bg-white px-3 py-1.5 text-left text-sm text-gray-700 transition hover:border-amber-300 hover:bg-amber-50 disabled:opacity-50"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => <Bubble key={m.id} m={m} />)
          )}
          {pending && (
            <>
              <Bubble m={{ id: 'pending', role: 'USER', text: pending, tools: [], costUsd: null, at: new Date().toISOString(), cards: [] }} />
              <Thinking />
            </>
          )}
          <div ref={bottom} />
        </div>

        <form
          className="sticky bottom-0 z-10 -mx-1 border-t bg-gray-50/95 px-1 pb-3 pt-2 backdrop-blur sm:mx-0 sm:rounded-xl sm:border sm:bg-white sm:p-2 sm:shadow-sm"
          onSubmit={(e) => {
            e.preventDefault();
            ask(draft);
          }}
        >
          <div className="flex items-end gap-2">
            <Textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                // Enter sends; Shift+Enter is a new line; never while a Bangla keyboard is still composing
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  ask(draft);
                }
              }}
              rows={1}
              maxLength={2000}
              disabled={!!blocked}
              placeholder={blocked ? 'Not available yet' : 'Ask a question…'}
              className="max-h-40 min-h-11 resize-none bg-white text-base sm:border-0 sm:text-sm sm:shadow-none sm:focus-visible:ring-0"
            />
            <Button type="submit" size="icon" className="h-11 w-11 shrink-0 rounded-full" disabled={!draft.trim() || sending || !!blocked} aria-label="Send">
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-4 w-4" />}
            </Button>
          </div>
        </form>
      </div>

      <Sheet open={listOpen} onOpenChange={setListOpen}>
        <SheetContent side="left" className="w-[85vw] gap-0 p-0 sm:max-w-xs">
          <SheetHeader className="shrink-0 border-b pr-12">
            <SheetTitle>Chats</SheetTitle>
            <SheetDescription>Your earlier questions.</SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            <ChatList chats={list?.chats ?? []} current={current} onPick={pick} />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

export default function AskAiPage() {
  const { user } = useAuth();
  if (user && user.role !== 'SUPER_ADMIN')
    return <p className="mx-auto max-w-3xl px-3 py-10 text-center text-sm text-gray-600">Ask the AI is for the Super Admin only.</p>;
  return (
    <Suspense fallback={null}>
      <ChatPage />
    </Suspense>
  );
}
