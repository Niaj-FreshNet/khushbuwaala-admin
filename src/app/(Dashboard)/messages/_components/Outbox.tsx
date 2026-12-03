"use client";

// The outbox: every message the shop sent or will send. "To send" holds WhatsApp / SMS messages
// that wait for one click (no WhatsApp API or SMS gateway connected yet): the button opens
// WhatsApp with the message written, and the row is marked as sent.
import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, Eye, Loader2, MailCheck, RefreshCw, RotateCcw, Search, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useUrlParam } from "@/lib/useUrlParam";
import { apiErrorMessage } from "@/lib/apiError";
import { cn } from "@/lib/utils";
import { useGetOutboxQuery, useLazyGetOutboxMessageQuery, useMarkOutboxMessageMutation } from "@/redux/store/api/messages/messagesApi";
import type { Channel, MessageLog, OutboxSummary } from "@/types/messages.types";
import { CHANNEL_LABEL, ChannelIcon, EVENT_LABEL, Segmented, StatusPill, prettyPhone, smsHref, waHref, when } from "./parts";

const FILTERS = [
  { value: "ATTENTION", label: "Needs you" },
  { value: "QUEUED", label: "Waiting" },
  { value: "SENT", label: "Sent" },
  { value: "ALL", label: "All" },
] as const;

export default function Outbox({ summary }: { summary?: OutboxSummary }) {
  const [status, setStatus] = useUrlParam<string>("status", "ATTENTION");
  const [channel, setChannel] = useUrlParam<string>("channel", "");
  const [q, setQ] = useUrlParam<string>("q", "");
  const [page, setPage] = useUrlParam<number>("page", 1);
  const [campaign, setCampaign] = useUrlParam<string>("campaign", "");
  const [typed, setTyped] = useState(q);
  const { data, isFetching, refetch } = useGetOutboxQuery(
    { status: status === "ALL" ? undefined : status, channel: channel || undefined, q: q || undefined, campaignId: campaign || undefined, page, limit: 25 },
    { pollingInterval: 60_000 }
  );
  const [mark, { isLoading: marking }] = useMarkOutboxMessageMutation();
  const [open, setOpen] = useState<MessageLog | null>(null);

  const act = async (m: MessageLog, action: "done" | "skip" | "retry") => {
    try {
      await mark({ id: m.id, action }).unwrap();
      toast.success(action === "done" ? "Marked as sent" : action === "skip" ? "Will not be sent" : "Will be tried again");
    } catch (e) {
      toast.error(apiErrorMessage(e, "Could not change it"));
    }
  };

  const oneClick = (m: MessageLog) => {
    window.open(m.channel === "SMS" ? smsHref(m.to, m.body) : waHref(m.to, m.body), "_blank", "noopener");
    void act(m, "done");
  };

  const rows = data?.data ?? [];
  const manualCount = summary?.status.MANUAL ?? 0;
  const failedCount = summary?.status.FAILED ?? 0;
  const firstManual = rows.find((r) => r.status === "MANUAL");

  return (
    <div className="space-y-2">
      <Tiles summary={summary} />

      {campaign ? (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-sky-900">
          Showing one promotion&apos;s messages.
          <Button type="button" size="sm" variant="ghost" className="h-9" onClick={() => { setCampaign(""); setPage(1); }}>Show all</Button>
        </div>
      ) : null}

      {manualCount > 0 && status === "ATTENTION" && firstManual ? (
        <div className="flex flex-col gap-2 rounded-xl border border-orange-200 bg-orange-50 p-3 sm:flex-row sm:items-center">
          <p className="flex-1 text-sm text-orange-900">
            <strong>{manualCount}</strong> message{manualCount > 1 ? "s" : ""} wait for one click: WhatsApp opens with the text written, you press send, and it is ticked off here.
          </p>
          <Button type="button" onClick={() => oneClick(firstManual)} className="h-10 gap-2 bg-[#1f9d55] text-white hover:bg-[#178246]">
            <Send className="h-4 w-4" /> Send the next one
          </Button>
        </div>
      ) : null}

      <div className="flex flex-col gap-2 rounded-xl border border-gray-200 bg-white p-2 md:flex-row md:items-center">
        <Segmented label="Show" value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={FILTERS.map((f) => ({ value: f.value, label: f.value === "ATTENTION" && manualCount + failedCount ? <>{f.label} <span className="rounded-full bg-orange-500 px-1.5 text-[11px] font-bold text-white">{manualCount + failedCount}</span></> : f.label }))} />
        <Segmented
          label="Channel"
          value={channel}
          onChange={(v) => { setChannel(v); setPage(1); }}
          options={[{ value: "", label: "All" }, ...(["EMAIL", "WHATSAPP", "SMS"] as Channel[]).map((c) => ({ value: c, label: <><ChannelIcon channel={c} /> <span className="max-sm:sr-only">{CHANNEL_LABEL[c]}</span></> }))]}
        />
        <form
          className="relative flex-1"
          onSubmit={(e) => { e.preventDefault(); setQ(typed.trim()); setPage(1); }}
        >
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input value={typed} onChange={(e) => setTyped(e.target.value)} onBlur={() => { if (typed.trim() !== q) { setQ(typed.trim()); setPage(1); } }} placeholder="Order number, phone, email or name" className="h-10 pl-8" aria-label="Search messages" />
        </form>
        <Button type="button" variant="outline" size="sm" className="h-10 gap-1.5" onClick={() => refetch()} aria-label="Refresh">
          <RefreshCw className={cn("h-4 w-4", isFetching && "animate-spin")} />
        </Button>
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        {rows.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-12 text-center text-sm text-gray-500">
            {isFetching ? <Loader2 className="h-5 w-5 animate-spin" /> : <CheckCircle2 className="h-6 w-6 text-emerald-500" />}
            {isFetching ? "Loading…" : status === "ATTENTION" ? "Nothing needs you. Every message has gone out." : "No messages here."}
          </div>
        ) : (
          <ul className="divide-y divide-gray-100">
            {rows.map((m) => (
              <li key={m.id} className="flex flex-col gap-2 px-3 py-2.5 md:flex-row md:items-center md:gap-3">
                <button type="button" onClick={() => setOpen(m)} className="flex min-w-0 flex-1 items-start gap-2.5 text-left">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-50"><ChannelIcon channel={m.channel} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="truncate text-sm font-semibold text-gray-900">{m.toName || prettyPhone(m.to)}</span>
                      <span className="text-xs text-gray-500">{EVENT_LABEL[m.event] || m.event}{m.invoice ? ` · #${m.invoice}` : ""}</span>
                    </span>
                    <span className="block truncate text-xs text-gray-500">{m.channel === "EMAIL" ? m.to : prettyPhone(m.to)} · {when(m.sentAt || (m.status === "QUEUED" ? m.sendAfter : m.createdAt))}{m.status === "QUEUED" && new Date(m.sendAfter) > new Date() ? " (planned)" : ""}</span>
                    <span className="mt-0.5 line-clamp-1 block text-xs text-gray-600">{m.subject || m.body || "…"}</span>
                    {m.note && (m.status === "FAILED" || m.status === "SKIPPED" || m.status === "QUEUED") ? <span className="mt-0.5 block text-[11px] text-gray-500 italic">{m.note}</span> : null}
                  </span>
                </button>
                <div className="flex shrink-0 items-center gap-1.5 pl-10 md:pl-0">
                  <StatusPill status={m.status} />
                  {m.status === "MANUAL" ? (
                    <>
                      <Button type="button" size="sm" onClick={() => oneClick(m)} disabled={marking} className={cn("h-9 gap-1.5 text-white", m.channel === "SMS" ? "bg-violet-600 hover:bg-violet-700" : "bg-[#1f9d55] hover:bg-[#178246]")}>
                        <Send className="h-3.5 w-3.5" /> {m.channel === "SMS" ? "SMS" : "WhatsApp"}
                      </Button>
                      <Button type="button" size="sm" variant="ghost" className="h-9 w-9 p-0" aria-label="Do not send" title="Do not send" onClick={() => act(m, "skip")}><X className="h-4 w-4" /></Button>
                    </>
                  ) : null}
                  {m.status === "FAILED" ? (
                    <Button type="button" size="sm" variant="outline" className="h-9 gap-1.5" onClick={() => act(m, "retry")}><RotateCcw className="h-3.5 w-3.5" /> Try again</Button>
                  ) : null}
                  {m.orderId ? (
                    <Button asChild size="sm" variant="ghost" className="h-9 px-2 text-xs"><Link href={`/orders?tab=all&q=${m.invoice}`}>Order</Link></Button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
        {data && data.meta.totalPage > 1 ? (
          <div className="flex items-center justify-between border-t border-gray-100 px-3 py-2 text-xs text-gray-500">
            <span>{data.meta.total} messages</span>
            <div className="flex gap-1.5">
              <Button size="sm" variant="outline" className="h-9" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
              <span className="self-center px-1">{page} / {data.meta.totalPage}</span>
              <Button size="sm" variant="outline" className="h-9" disabled={page >= data.meta.totalPage} onClick={() => setPage(page + 1)}>Next</Button>
            </div>
          </div>
        ) : null}
      </div>

      {open ? <MessageSheet message={open} onClose={() => setOpen(null)} onAct={act} onOneClick={oneClick} /> : null}
    </div>
  );
}

function Tiles({ summary }: { summary?: OutboxSummary }) {
  if (!summary) return null;
  const tile = (label: string, value: React.ReactNode, note: React.ReactNode, tone = "text-gray-900") => (
    <div className="rounded-xl border border-gray-200 bg-white px-3 py-2.5">
      <div className="text-[11px] font-semibold tracking-wide text-gray-500 uppercase">{label}</div>
      <div className={cn("text-xl font-bold", tone)}>{value}</div>
      <div className="text-[11px] text-gray-500">{note}</div>
    </div>
  );
  const ch = (c: Channel, cap: number) => `${summary.sentToday[c] ?? 0} of ${cap} today`;
  return (
    <div className="space-y-2">
      {!summary.live ? (
        <p className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> The automatic sender is off on this server (only the live server sends). Messages are recorded but wait here.
        </p>
      ) : null}
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {tile("To send", summary.status.MANUAL ?? 0, "one click each", (summary.status.MANUAL ?? 0) > 0 ? "text-orange-600" : undefined)}
        {tile("Failed", summary.status.FAILED ?? 0, "check and try again", (summary.status.FAILED ?? 0) > 0 ? "text-red-600" : undefined)}
        {tile("Waiting", (summary.status.QUEUED ?? 0) + (summary.status.SENDING ?? 0), "planned or in the queue")}
        {tile("Sent", (summary.status.SENT ?? 0) + (summary.status.DONE ?? 0), <span className="flex items-center gap-1"><MailCheck className="h-3 w-3" /> {ch("EMAIL", summary.limits.emailPerDay)}</span>, "text-emerald-700")}
      </div>
    </div>
  );
}

function MessageSheet({ message, onClose, onAct, onOneClick }: {
  message: MessageLog; onClose: () => void; onAct: (m: MessageLog, a: "done" | "skip" | "retry") => void; onOneClick: (m: MessageLog) => void;
}) {
  const [load, { data: full, isFetching }] = useLazyGetOutboxMessageQuery();
  const [showEmail, setShowEmail] = useState(false);
  return (
    <Sheet open onOpenChange={(v) => !v && onClose()}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-xl">
        <SheetHeader className="border-b border-gray-100 p-4 pr-12 text-left">
          <SheetTitle className="flex items-center gap-2 text-base"><ChannelIcon channel={message.channel} /> {EVENT_LABEL[message.event] || message.event}{message.invoice ? ` · #${message.invoice}` : ""}</SheetTitle>
          <SheetDescription className="text-xs">
            To {message.toName ? `${message.toName}, ` : ""}{message.channel === "EMAIL" ? message.to : prettyPhone(message.to)} · <StatusPill status={message.status} />
          </SheetDescription>
        </SheetHeader>
        <div className="flex-1 space-y-3 overflow-y-auto p-4 text-sm">
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs text-gray-600">
            <dt className="font-semibold">Created</dt><dd>{when(message.createdAt)}</dd>
            {message.sentAt ? <><dt className="font-semibold">Sent</dt><dd>{when(message.sentAt)}{message.provider ? ` · ${message.provider}` : ""}</dd></> : null}
            {message.status === "QUEUED" ? <><dt className="font-semibold">Goes out</dt><dd>{when(message.sendAfter)}</dd></> : null}
            {message.note ? <><dt className="font-semibold">Note</dt><dd>{message.note}</dd></> : null}
          </dl>
          {message.subject ? <p className="font-semibold text-gray-900">{message.subject}</p> : null}
          {message.body ? (
            <pre className="rounded-lg border border-gray-200 bg-gray-50 p-3 font-sans text-[13px] leading-relaxed whitespace-pre-wrap text-gray-800">{message.body}</pre>
          ) : (
            <p className="text-xs text-gray-500">The words are written when the message goes out (so they show the latest tracking link).</p>
          )}
          {message.channel === "EMAIL" && (message.status === "SENT" || message.status === "FAILED") ? (
            showEmail && full?.html ? (
              <iframe title="Email as the customer sees it" srcDoc={full.html} sandbox="" className="h-[60vh] w-full rounded-lg border border-gray-200" />
            ) : (
              <Button type="button" variant="outline" size="sm" className="h-9 gap-1.5" onClick={() => { setShowEmail(true); void load(message.id); }}>
                {isFetching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />} Show the email
              </Button>
            )
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2 border-t border-gray-100 p-3">
          {message.status === "MANUAL" ? (
            <>
              <Button type="button" onClick={() => { onOneClick(message); onClose(); }} className="h-11 flex-1 gap-2 bg-[#1f9d55] text-white hover:bg-[#178246]"><Send className="h-4 w-4" /> Send on {message.channel === "SMS" ? "SMS" : "WhatsApp"}</Button>
              <Button type="button" variant="outline" className="h-11" onClick={() => { onAct(message, "done"); onClose(); }}>I sent it</Button>
              <Button type="button" variant="ghost" className="h-11" onClick={() => { onAct(message, "skip"); onClose(); }}>Don&apos;t send</Button>
            </>
          ) : null}
          {message.status === "FAILED" ? <Button type="button" className="h-11 flex-1 gap-2" onClick={() => { onAct(message, "retry"); onClose(); }}><RotateCcw className="h-4 w-4" /> Try again</Button> : null}
          {message.status === "QUEUED" ? <Button type="button" variant="outline" className="h-11" onClick={() => { onAct(message, "skip"); onClose(); }}>Cancel this message</Button> : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}
