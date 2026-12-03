"use client";

// Promotions: one message (email, SMS or WhatsApp) to a chosen group of customers, now or at a
// set time. People who unsubscribed are always left out; the daily limits spread a big list over
// several days. Starting one is the Super Admin's click.
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { CalendarClock, Eye, Loader2, Megaphone, Plus, Save, Send, Square, Users } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useConfirm } from "@/components/admin/ConfirmProvider";
import { useAuth } from "@/redux/store/hooks/useAuth";
import { apiErrorMessage } from "@/lib/apiError";
import { formatTaka } from "@/lib/money";
import { cn } from "@/lib/utils";
import {
  useCancelCampaignMutation, useGetCampaignsQuery, useGetMessageTemplatesQuery, usePreviewAudienceMutation, usePreviewCampaignMutation,
  useSaveCampaignMutation, useStartCampaignMutation,
} from "@/redux/store/api/messages/messagesApi";
import type { AudienceFilter, AudiencePreview, Campaign, CampaignInput, Channel, Rendered } from "@/types/messages.types";
import { CHANNEL_LABEL, ChannelIcon, Field, Segmented, when } from "./parts";

const STATUS_TONE: Record<Campaign["status"], string> = {
  DRAFT: "bg-gray-100 text-gray-700",
  SCHEDULED: "bg-sky-50 text-sky-800",
  SENDING: "bg-amber-50 text-amber-800",
  SENT: "bg-emerald-50 text-emerald-800",
  CANCELED: "bg-gray-100 text-gray-500",
};
const STATUS_LABEL: Record<Campaign["status"], string> = { DRAFT: "Draft", SCHEDULED: "Scheduled", SENDING: "Sending", SENT: "Finished", CANCELED: "Stopped" };

const PRESETS: { label: string; audience: AudienceFilter }[] = [
  { label: "Everyone who ordered", audience: { who: "CUSTOMERS" } },
  { label: "Bought in the last 90 days", audience: { who: "CUSTOMERS", orderedWithinDays: 90 } },
  { label: "Win back: nothing for 60 days", audience: { who: "CUSTOMERS", notOrderedForDays: 60 } },
  { label: "Loyal: 3+ orders", audience: { who: "CUSTOMERS", minOrders: 3 } },
  { label: "Big spenders: ৳5,000+", audience: { who: "CUSTOMERS", minSpent: 5000 } },
];

export default function Promotions() {
  const { data, isLoading } = useGetCampaignsQuery(undefined, { pollingInterval: 30_000 });
  const [editing, setEditing] = useState<Campaign | "new" | null>(null);
  const [cancel] = useCancelCampaignMutation();
  const confirm = useConfirm();

  const stop = async (c: Campaign) => {
    if (!(await confirm({ title: `Stop “${c.name}”?`, description: "Messages that have not gone out yet will not be sent.", confirmText: "Stop it", danger: true }))) return;
    try {
      await cancel(c.id).unwrap();
      toast.success("Stopped");
    } catch (e) {
      toast.error(apiErrorMessage(e, "Could not stop it"));
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 rounded-xl border border-gray-200 bg-white p-3">
        <p className="text-xs text-gray-600">Send an offer to a group of customers. Unsubscribed people are always left out, and every email has an unsubscribe link.</p>
        <Button type="button" onClick={() => setEditing("new")} className="h-10 shrink-0 gap-1.5"><Plus className="h-4 w-4" /> New promotion</Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-5 w-5 animate-spin text-gray-400" /></div>
      ) : !data?.length ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-gray-300 bg-white px-4 py-12 text-center text-sm text-gray-500">
          <Megaphone className="h-6 w-6" /> No promotions yet.
        </div>
      ) : (
        <ul className="space-y-2">
          {data.map((c) => {
            const total = c.counts?.recipients ?? 0;
            const sent = (c.live?.SENT ?? 0) + (c.live?.DONE ?? 0);
            const manual = c.live?.MANUAL ?? 0;
            return (
              <li key={c.id} className="flex flex-col gap-2 rounded-xl border border-gray-200 bg-white p-3 md:flex-row md:items-center">
                <div className="flex min-w-0 flex-1 items-start gap-2.5">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-50"><ChannelIcon channel={c.channel} /></span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-semibold text-gray-900">{c.name}</span>
                      <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", STATUS_TONE[c.status])}>{STATUS_LABEL[c.status]}</span>
                      {c.ref ? <span className="font-mono text-[11px] text-gray-400">#{c.ref}</span> : null}
                    </div>
                    <div className="text-xs text-gray-500">
                      {CHANNEL_LABEL[c.channel]}{c.couponCode ? ` · code ${c.couponCode}` : ""}
                      {c.status === "SCHEDULED" && c.scheduledAt ? ` · goes out ${when(c.scheduledAt)}` : ""}
                      {c.startedAt ? ` · started ${when(c.startedAt)}` : ` · made ${when(c.createdAt)}`}
                    </div>
                    {total ? (
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="h-1.5 w-40 overflow-hidden rounded-full bg-gray-100"><div className="h-full bg-emerald-500" style={{ width: `${Math.min(100, (sent / total) * 100)}%` }} /></div>
                        <span className="text-[11px] text-gray-600">{sent} of {total} sent{manual ? ` · ${manual} to send by one click` : ""}{c.live?.FAILED ? ` · ${c.live.FAILED} failed` : ""}</span>
                      </div>
                    ) : null}
                  </div>
                </div>
                <div className="flex shrink-0 gap-1.5 pl-10 md:pl-0">
                  {c.status === "DRAFT" || c.status === "SCHEDULED" ? <Button type="button" size="sm" variant="outline" className="h-9" onClick={() => setEditing(c)}>Open</Button> : null}
                  {c.status === "SENDING" || c.status === "SENT" ? (
                    <Button asChild size="sm" variant="outline" className="h-9"><Link href={`/messages?tab=outbox&status=ALL&campaign=${c.id}`}>Messages</Link></Button>
                  ) : null}
                  {c.status === "SENDING" || c.status === "SCHEDULED" ? (
                    <Button type="button" size="sm" variant="ghost" className="h-9 gap-1 text-red-600" onClick={() => stop(c)}><Square className="h-3.5 w-3.5" /> Stop</Button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {editing ? <CampaignEditor campaign={editing === "new" ? null : editing} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}

type Draft = {
  name: string; channel: Channel; subject: string; preheader: string; heading: string; body: string; buttonText: string; buttonUrl: string;
  couponCode: string; audience: AudienceFilter; scheduledAt: string;
};

const toLocalInput = (iso?: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

function CampaignEditor({ campaign, onClose }: { campaign: Campaign | null; onClose: () => void }) {
  const { user } = useAuth();
  const isSuper = user?.role === "SUPER_ADMIN";
  const confirm = useConfirm();
  const { data: templates } = useGetMessageTemplatesQuery();
  const [saveCampaign, { isLoading: saving }] = useSaveCampaignMutation();
  const [start, { isLoading: starting }] = useStartCampaignMutation();
  const [countAudience, { isLoading: counting }] = usePreviewAudienceMutation();
  const [renderPreview] = usePreviewCampaignMutation();
  const [audiencePreview, setAudiencePreview] = useState<AudiencePreview | null>(null);
  const [preview, setPreview] = useState<Rendered | null>(null);
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [draft, setDraft] = useState<Draft>(() => ({
    name: campaign?.name ?? "",
    channel: campaign?.channel ?? "EMAIL",
    subject: campaign?.subject ?? "",
    preheader: campaign?.preheader ?? "",
    heading: campaign?.heading ?? "",
    body: campaign?.body ?? "",
    buttonText: campaign?.buttonText ?? "",
    buttonUrl: campaign?.buttonUrl ?? "",
    couponCode: campaign?.couponCode ?? "",
    audience: campaign?.audience ?? { who: "CUSTOMERS" },
    scheduledAt: toLocalInput(campaign?.scheduledAt),
  }));
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const isEmail = draft.channel === "EMAIL";

  // a new promotion starts from the template of its channel
  useEffect(() => {
    if (campaign || !templates) return;
    const t = templates.find((x) => x.key === `promotion.${draft.channel.toLowerCase()}`);
    if (!t) return;
    setDraft((d) => ({ ...d, subject: t.subject ?? "", preheader: t.preheader ?? "", heading: t.heading ?? "", body: t.body, buttonText: t.buttonText ?? "", buttonUrl: t.buttonUrl ?? "" }));
  }, [campaign, templates, draft.channel]);

  const body = useMemo<Partial<CampaignInput>>(() => ({
    name: draft.name || "Promotion",
    channel: draft.channel,
    subject: draft.subject, preheader: draft.preheader, heading: draft.heading, body: draft.body, buttonText: draft.buttonText, buttonUrl: draft.buttonUrl,
    couponCode: draft.couponCode.trim() || null,
    audience: draft.audience,
    scheduledAt: draft.scheduledAt ? new Date(draft.scheduledAt).toISOString() : null,
  }), [draft]);

  useEffect(() => {
    const t = setTimeout(() => { countAudience({ channel: draft.channel, audience: draft.audience }).unwrap().then(setAudiencePreview).catch(() => undefined); }, 400);
    return () => clearTimeout(t);
  }, [draft.channel, draft.audience, countAudience]);
  useEffect(() => {
    if (!draft.body.trim()) return;
    const t = setTimeout(() => { renderPreview(body).unwrap().then(setPreview).catch(() => undefined); }, 450);
    return () => clearTimeout(t);
  }, [body, draft.body, renderPreview]);

  const aud = (p: Partial<AudienceFilter>) => set("audience", { ...draft.audience, ...p });
  const num = (v: string) => (v.trim() === "" ? null : Math.max(0, Number(v) || 0));

  const persist = async () => {
    if (!draft.name.trim()) { toast.error("Give the promotion a name"); return null; }
    try {
      const saved = await saveCampaign({ id: campaign?.id, body: { ...body, name: draft.name.trim() } }).unwrap();
      return saved;
    } catch (e) {
      toast.error(apiErrorMessage(e, "Could not save"));
      return null;
    }
  };
  const onSave = async () => {
    if (await persist()) { toast.success("Saved as a draft"); onClose(); }
  };
  const onStart = async () => {
    const count = audiencePreview?.count ?? 0;
    const later = draft.scheduledAt && new Date(draft.scheduledAt).getTime() > Date.now() + 60_000;
    const ok = await confirm({
      title: later ? `Schedule for ${new Date(draft.scheduledAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}?` : `Send to ${count} customer${count === 1 ? "" : "s"} now?`,
      description: draft.channel === "EMAIL"
        ? `Emails go out ${audiencePreview?.days && audiencePreview.days > 1 ? `over about ${audiencePreview.days} days (${audiencePreview.perDay} a day)` : "within the hour"}. This cannot be undone, only stopped.`
        : "Without an SMS gateway / WhatsApp API they appear in the outbox, ready for one click each.",
      confirmText: later ? "Schedule" : "Send",
    });
    if (!ok) return;
    const saved = await persist();
    if (!saved) return;
    try {
      await start({ id: saved.id, scheduledAt: body.scheduledAt }).unwrap();
      toast.success(later ? "Scheduled" : "Started");
      onClose();
    } catch (e) {
      toast.error(apiErrorMessage(e, "Could not start"));
    }
  };

  return (
    <Sheet open onOpenChange={(v) => !v && onClose()}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-3xl lg:max-w-5xl">
        <SheetHeader className="border-b border-gray-100 p-4 pr-12 text-left">
          <SheetTitle className="text-base">{campaign ? campaign.name : "New promotion"}</SheetTitle>
          <SheetDescription className="text-xs">Who gets it, what it says, when it goes.</SheetDescription>
        </SheetHeader>
        <div className="border-b border-gray-100 px-3 py-2 lg:hidden">
          <Segmented label="Edit or preview" value={view} onChange={setView} options={[{ value: "edit", label: "Edit" }, { value: "preview", label: <><Eye className="h-4 w-4" /> Preview</> }]} />
        </div>
        <div className="grid min-h-0 flex-1 lg:grid-cols-2">
          <div className={cn("min-h-0 space-y-4 overflow-y-auto p-4", view === "preview" && "max-lg:hidden")}>
            <Field label="Name (for you)"><Input value={draft.name} onChange={(e) => set("name", e.target.value)} placeholder="Eid offer 2026" className="h-10" /></Field>
            <Field label="Send by">
              <Segmented label="Channel" value={draft.channel} onChange={(c) => set("channel", c)} options={(["EMAIL", "WHATSAPP", "SMS"] as Channel[]).map((c) => ({ value: c, label: <><ChannelIcon channel={c} /> {CHANNEL_LABEL[c]}</> }))} />
            </Field>

            <section className="space-y-2 rounded-lg border border-gray-200 p-3">
              <div className="flex items-center gap-2 text-sm font-semibold"><Users className="h-4 w-4" /> Who gets it</div>
              <div className="flex flex-wrap gap-1.5">
                {PRESETS.map((p) => (
                  <button key={p.label} type="button" onClick={() => set("audience", p.audience)} className={cn("h-9 rounded-full border px-3 text-xs max-md:h-10", JSON.stringify(p.audience) === JSON.stringify({ who: draft.audience.who, ...Object.fromEntries(Object.entries(draft.audience).filter(([k, v]) => k !== "who" && v !== null && v !== undefined && !(Array.isArray(v) && !v.length))) }) ? "border-gray-900 bg-gray-900 text-white" : "border-gray-200 hover:bg-gray-50")}>
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Bought in the last … days"><Input type="number" min={0} value={draft.audience.orderedWithinDays ?? ""} onChange={(e) => aud({ orderedWithinDays: num(e.target.value) })} className="h-10" /></Field>
                <Field label="Nothing in the last … days"><Input type="number" min={0} value={draft.audience.notOrderedForDays ?? ""} onChange={(e) => aud({ notOrderedForDays: num(e.target.value) })} className="h-10" /></Field>
                <Field label="At least … delivered orders"><Input type="number" min={0} value={draft.audience.minOrders ?? ""} onChange={(e) => aud({ minOrders: num(e.target.value) })} className="h-10" /></Field>
                <Field label="Spent at least ৳"><Input type="number" min={0} value={draft.audience.minSpent ?? ""} onChange={(e) => aud({ minSpent: num(e.target.value) })} className="h-10" /></Field>
                <Field label="District (comma between)" className="col-span-2"><Input value={(draft.audience.districts ?? []).join(", ")} onChange={(e) => aud({ districts: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })} placeholder="Dhaka, Chattogram" className="h-10" /></Field>
              </div>
              <Field label="Also people with an account who never ordered">
                <Segmented label="Who" value={draft.audience.who} onChange={(w) => aud({ who: w })} options={[{ value: "CUSTOMERS", label: "No" }, { value: "BOTH", label: "Yes" }, { value: "ACCOUNTS", label: "Only them" }]} />
              </Field>
              <div className="rounded-lg bg-gray-50 px-3 py-2 text-sm">
                {counting && !audiencePreview ? <Loader2 className="h-4 w-4 animate-spin" /> : audiencePreview ? (
                  <>
                    <strong>{audiencePreview.count}</strong> {isEmail ? "email addresses" : "mobile numbers"}
                    {audiencePreview.days && audiencePreview.days > 1 ? <span className="text-gray-500"> · about {audiencePreview.days} days at {audiencePreview.perDay} a day</span> : null}
                    {audiencePreview.sample.length ? (
                      <ul className="mt-1 space-y-0.5 text-xs text-gray-500">
                        {audiencePreview.sample.slice(0, 5).map((r) => <li key={r.contact}>{r.name || "—"} · {r.contact} · {r.orders} order{r.orders === 1 ? "" : "s"}{r.spent ? ` · ${formatTaka(r.spent)}` : ""}</li>)}
                      </ul>
                    ) : null}
                  </>
                ) : null}
              </div>
            </section>

            <Field label="Discount code (optional)" hint="Make it in Discounts first; it is checked before sending. Use {coupon_code} or, in emails, the coupon box.">
              <Input value={draft.couponCode} onChange={(e) => set("couponCode", e.target.value.toUpperCase())} placeholder="EID15" className="h-10 font-mono uppercase" />
            </Field>

            {isEmail ? (
              <>
                <Field label="Subject"><Input value={draft.subject} onChange={(e) => set("subject", e.target.value)} className="h-10" /></Field>
                <Field label="Preview line"><Input value={draft.preheader} onChange={(e) => set("preheader", e.target.value)} className="h-10" /></Field>
                <Field label="Heading"><Input value={draft.heading} onChange={(e) => set("heading", e.target.value)} className="h-10" /></Field>
              </>
            ) : null}
            <Field label={isEmail ? "Message" : "Text"} hint="Values you can use: {first_name} {customer_name} {coupon_code} {website} {shop_name}{isEmail ? ', and {coupon_box} on its own line' : ''}">
              <Textarea value={draft.body} onChange={(e) => set("body", e.target.value)} rows={isEmail ? 10 : 7} className="font-mono text-[13px] leading-relaxed" />
            </Field>
            {!isEmail && preview?.sms ? <p className="text-xs text-gray-500">{preview.sms.length} characters{draft.channel === "SMS" ? ` · ${preview.sms.segments} SMS each (a STOP line is added)` : ""}</p> : null}
            {isEmail ? (
              <div className="grid gap-2 sm:grid-cols-2">
                <Field label="Button text"><Input value={draft.buttonText} onChange={(e) => set("buttonText", e.target.value)} className="h-10" /></Field>
                <Field label="Button link"><Input value={draft.buttonUrl} onChange={(e) => set("buttonUrl", e.target.value)} placeholder="{website}" className="h-10" /></Field>
              </div>
            ) : null}
            <Field label="When" hint="Empty = when you press Send.">
              <Input type="datetime-local" value={draft.scheduledAt} onChange={(e) => set("scheduledAt", e.target.value)} className="h-10" />
            </Field>
          </div>

          <div className={cn("min-h-0 overflow-y-auto border-gray-100 bg-gray-50 p-4 lg:border-l", view === "edit" && "max-lg:hidden")}>
            <div className="mb-2 text-xs text-gray-500">Preview for “Rahim”</div>
            {preview ? (
              isEmail ? (
                <div className="space-y-2">
                  <div className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"><span className="text-gray-500">Subject: </span><strong>{preview.subject}</strong></div>
                  <iframe title="Promotion preview" srcDoc={preview.html} sandbox="" className="h-[70vh] w-full rounded-lg border border-gray-200 bg-white" />
                </div>
              ) : (
                <div className={cn("max-w-sm rounded-2xl p-3 text-[13px] leading-relaxed whitespace-pre-wrap", draft.channel === "WHATSAPP" ? "rounded-tl-none bg-[#dcf8c6]" : "bg-white")}>{preview.text}</div>
              )
            ) : <p className="text-xs text-gray-500">Write a message to see it here.</p>}
          </div>
        </div>
        <div className="flex flex-col gap-2 border-t border-gray-100 p-3 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" className="h-11 gap-1.5" onClick={onSave} disabled={saving}><Save className="h-4 w-4" /> Save draft</Button>
          {isSuper ? (
            <Button type="button" className="h-11 gap-1.5" onClick={onStart} disabled={starting || saving || !audiencePreview?.count}>
              {starting ? <Loader2 className="h-4 w-4 animate-spin" /> : draft.scheduledAt ? <CalendarClock className="h-4 w-4" /> : <Send className="h-4 w-4" />}
              {draft.scheduledAt ? "Schedule" : `Send to ${audiencePreview?.count ?? 0}`}
            </Button>
          ) : (
            <p className="self-center text-xs text-gray-500">The Super Admin sends promotions.</p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
