"use client";

// Shop details used in every message, review links, the connection status of each channel, and
// the people who asked not to get offers.
import { useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Loader2, Plus, Save, Trash2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useConfirm } from "@/components/admin/ConfirmProvider";
import { apiErrorMessage } from "@/lib/apiError";
import { cn } from "@/lib/utils";
import { useAddOptOutMutation, useGetOptOutsQuery, useRemoveOptOutMutation, useSaveMessageSettingsMutation } from "@/redux/store/api/messages/messagesApi";
import type { Channel, MessagingSettings, OutboxSummary } from "@/types/messages.types";
import { CHANNEL_LABEL, ChannelIcon, Field, when } from "./parts";

type Brand = MessagingSettings["brand"];
type Links = MessagingSettings["links"];

const BRAND_FIELDS: { key: keyof Brand; label: string; hint?: string; placeholder?: string; wide?: boolean }[] = [
  { key: "shopName", label: "Shop name" },
  { key: "website", label: "Website", placeholder: "https://khushbuwaala.com" },
  { key: "phone", label: "Phone" },
  { key: "whatsapp", label: "WhatsApp number" },
  { key: "email", label: "Email shown to customers" },
  { key: "senderName", label: "Sender name", hint: "The name customers see in their inbox." },
  { key: "replyTo", label: "Replies go to", hint: "Where a customer's reply to an email arrives." },
  { key: "facebookPage", label: "Facebook page" },
  { key: "instagram", label: "Instagram" },
  { key: "logoUrl", label: "Logo picture link", hint: "Shown at the top of emails. Leave empty to show the shop name.", wide: true },
  { key: "address", label: "Address", wide: true },
];

const CONNECT: Record<Channel, { how: string; env: string[] }> = {
  EMAIL: { how: "Sent from the shop's Gmail.", env: ["GMAIL_USER", "GMAIL_APP_PASSWORD"] },
  WHATSAPP: {
    how: "Without the WhatsApp Business API, each message waits in the outbox for one click (WhatsApp opens with the text written). To send by itself: a Meta WhatsApp Business account, approved templates, then these values on the server.",
    env: ["WA_PHONE_NUMBER_ID", "WA_ACCESS_TOKEN"],
  },
  SMS: {
    how: "Without an SMS gateway, each SMS waits in the outbox for one click. To send by itself: an account with a Bangladesh SMS company (for example BulkSMSBD), then these values on the server.",
    env: ["SMS_PROVIDER", "SMS_API_KEY", "SMS_SENDER_ID"],
  },
};

export default function MessageSettings({ settings, summary, canEdit }: { settings: MessagingSettings; summary?: OutboxSummary; canEdit: boolean }) {
  const [brand, setBrand] = useState<Brand>(settings.brand);
  const [links, setLinks] = useState<Links>(settings.links);
  const [save, { isLoading }] = useSaveMessageSettingsMutation();
  const dirty = JSON.stringify({ brand, links }) !== JSON.stringify({ brand: settings.brand, links: settings.links });

  const onSave = async () => {
    try {
      await save({ brand, links }).unwrap();
      toast.success("Saved");
    } catch (e) {
      toast.error(apiErrorMessage(e, "Could not save"));
    }
  };

  return (
    <div className="space-y-3 pb-20">
      <section className="rounded-xl border border-gray-200 bg-white p-3">
        <h3 className="text-sm font-bold text-gray-900">Channels</h3>
        <p className="mb-3 text-xs text-gray-500">{summary?.live ? "Messages are being sent." : "This copy of the system does not send messages (only the live server does)."}</p>
        <ul className="space-y-2">
          {(["EMAIL", "WHATSAPP", "SMS"] as Channel[]).map((c) => {
            const ok = !!summary?.providers[c];
            return (
              <li key={c} className="rounded-lg border border-gray-200 p-2.5">
                <div className="flex items-center gap-2">
                  <ChannelIcon channel={c} />
                  <span className="flex-1 text-sm font-semibold">{CHANNEL_LABEL[c]}</span>
                  <span className={cn("flex items-center gap-1 text-xs font-semibold", ok ? "text-emerald-700" : c === "EMAIL" ? "text-red-600" : "text-orange-600")}>
                    {ok ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                    {ok ? "Sends by itself" : c === "EMAIL" ? "Not set up" : "One click in the outbox"}
                  </span>
                </div>
                {!ok || c !== "EMAIL" ? (
                  <p className="mt-1.5 text-[11px] leading-snug text-gray-500">
                    {CONNECT[c].how} {!ok ? <>Server values: {CONNECT[c].env.map((e) => <code key={e} className="mx-0.5 rounded bg-gray-100 px-1 font-mono">{e}</code>)}</> : null}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="rounded-xl border border-gray-200 bg-white p-3">
        <h3 className="text-sm font-bold text-gray-900">Shop details in messages</h3>
        <p className="mb-3 text-xs text-gray-500">Every template can use these as {"{shop_name}"}, {"{website}"}, {"{shop_phone}"}… Change them here once and all messages follow.</p>
        <fieldset disabled={!canEdit} className="grid gap-2 sm:grid-cols-2">
          {BRAND_FIELDS.map((f) => (
            <Field key={f.key} label={f.label} hint={f.hint} className={f.wide ? "sm:col-span-2" : undefined}>
              <Input value={brand[f.key]} onChange={(e) => setBrand({ ...brand, [f.key]: e.target.value })} placeholder={f.placeholder} className="h-10" />
            </Field>
          ))}
          <Field label="Main colour">
            <div className="flex gap-2">
              <input type="color" value={brand.primaryColor || "#1b382b"} onChange={(e) => setBrand({ ...brand, primaryColor: e.target.value })} className="h-10 w-12 cursor-pointer rounded border border-gray-200" aria-label="Main colour" />
              <Input value={brand.primaryColor} onChange={(e) => setBrand({ ...brand, primaryColor: e.target.value })} className="h-10 font-mono" />
            </div>
          </Field>
          <Field label="Accent colour">
            <div className="flex gap-2">
              <input type="color" value={brand.accentColor || "#c9a227"} onChange={(e) => setBrand({ ...brand, accentColor: e.target.value })} className="h-10 w-12 cursor-pointer rounded border border-gray-200" aria-label="Accent colour" />
              <Input value={brand.accentColor} onChange={(e) => setBrand({ ...brand, accentColor: e.target.value })} className="h-10 font-mono" />
            </div>
          </Field>
          <Field label="Email footer line" className="sm:col-span-2">
            <Textarea value={brand.footerText} onChange={(e) => setBrand({ ...brand, footerText: e.target.value })} rows={2} />
          </Field>
        </fieldset>
      </section>

      <section className="rounded-xl border border-gray-200 bg-white p-3">
        <h3 className="text-sm font-bold text-gray-900">Review links</h3>
        <p className="mb-3 text-xs text-gray-500">The “thank you” message after delivery asks for a review. {"{review_link}"} opens the shop&apos;s own review page for that order (stars for each perfume, shown on the product as a verified buyer). The others are used by {"{facebook_review_link}"} and {"{google_review_link}"}.</p>
        <fieldset disabled={!canEdit} className="grid gap-2 sm:grid-cols-3">
          <Field label="Website reviews page" hint="Empty = the order's own review page."><Input value={links.websiteReview} onChange={(e) => setLinks({ ...links, websiteReview: e.target.value })} className="h-10" /></Field>
          <Field label="Facebook reviews"><Input value={links.facebookReview} onChange={(e) => setLinks({ ...links, facebookReview: e.target.value })} className="h-10" /></Field>
          <Field label="Google reviews" hint="From Google Business Profile → Ask for reviews."><Input value={links.googleReview} onChange={(e) => setLinks({ ...links, googleReview: e.target.value })} className="h-10" /></Field>
        </fieldset>
      </section>

      <OptOuts canEdit={canEdit} />

      {canEdit ? (
        <div className={cn("fixed right-3 bottom-3 z-30 transition md:right-6 md:bottom-6", dirty ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0")}>
          <Button type="button" onClick={onSave} disabled={isLoading || !dirty} className="h-11 gap-2 shadow-lg">
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save changes
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function OptOuts({ canEdit }: { canEdit: boolean }) {
  const { data, isLoading } = useGetOptOutsQuery();
  const [add, { isLoading: adding }] = useAddOptOutMutation();
  const [remove] = useRemoveOptOutMutation();
  const confirm = useConfirm();
  const [contact, setContact] = useState("");

  const onAdd = async () => {
    if (!contact.trim()) return;
    try {
      await add(contact.trim()).unwrap();
      setContact("");
      toast.success("Added: no more offers to them");
    } catch (e) {
      toast.error(apiErrorMessage(e, "Could not add"));
    }
  };
  const onRemove = async (id: string, who: string) => {
    if (!(await confirm({ title: `Send offers to ${who} again?`, description: "Only do this if they asked for it.", confirmText: "Yes, remove" }))) return;
    try {
      await remove(id).unwrap();
    } catch (e) {
      toast.error(apiErrorMessage(e, "Could not remove"));
    }
  };

  return (
    <section className="rounded-xl border border-gray-200 bg-white p-3">
      <h3 className="text-sm font-bold text-gray-900">No offers to these people</h3>
      <p className="mb-3 text-xs text-gray-500">People who pressed “unsubscribe” or replied STOP. They still get messages about their own orders, never promotions.</p>
      {canEdit ? (
        <div className="mb-2 flex gap-2">
          <Input value={contact} onChange={(e) => setContact(e.target.value)} onKeyDown={(e) => e.key === "Enter" && onAdd()} placeholder="Email or mobile number" className="h-10" />
          <Button type="button" variant="outline" onClick={onAdd} disabled={adding || !contact.trim()} className="h-10 gap-1"><Plus className="h-4 w-4" /> Add</Button>
        </div>
      ) : null}
      {isLoading ? <Loader2 className="h-4 w-4 animate-spin text-gray-400" /> : !data?.length ? (
        <p className="text-xs text-gray-500">Nobody yet.</p>
      ) : (
        <ul className="divide-y divide-gray-100 text-sm">
          {data.map((o) => (
            <li key={o.id} className="flex items-center gap-2 py-1.5">
              <span className="min-w-0 flex-1 truncate">{o.contact}</span>
              <span className="text-[11px] text-gray-500">{o.reason ? `${o.reason} · ` : ""}{when(o.createdAt)}</span>
              {canEdit ? <Button type="button" size="sm" variant="ghost" className="h-9 w-9 p-0 text-gray-500" onClick={() => onRemove(o.id, o.contact)} aria-label={`Remove ${o.contact}`}><Trash2 className="h-4 w-4" /></Button> : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
