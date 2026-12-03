"use client";

// Every message the shop sends, editable: order messages (email, WhatsApp, SMS), the starting
// text of promotions, account emails and the shop's own emails. A saved template is used from
// the next message on; "Back to default" brings the original words back.
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ChevronRight, Code2, Eye, Loader2, RotateCcw, Save, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useConfirm } from "@/components/admin/ConfirmProvider";
import { useUrlParam } from "@/lib/useUrlParam";
import { apiErrorMessage } from "@/lib/apiError";
import { cn } from "@/lib/utils";
import {
  useGetMessageTemplatesQuery, usePreviewMessageTemplateMutation, useResetMessageTemplateMutation, useSaveMessageTemplateMutation, useSendTestMessageMutation,
} from "@/redux/store/api/messages/messagesApi";
import type { MessageTemplate, Rendered, TemplateFields, TemplateGroup } from "@/types/messages.types";
import { CHANNEL_LABEL, ChannelIcon, Field, Segmented, waHref } from "./parts";

const GROUPS: { key: TemplateGroup; label: string; note: string }[] = [
  { key: "ORDER", label: "Order messages", note: "To customers about their order. Shipped and delivered go out by themselves (Automations)." },
  { key: "PROMOTION", label: "Promotions", note: "The starting text of a new promotion. Each promotion can still be changed." },
  { key: "ACCOUNT", label: "Account emails", note: "Sign-up, password and staff access emails." },
  { key: "SHOP", label: "Emails to the shop", note: "What the shop itself receives." },
];

/** Friendly names for the variable chips. */
const VAR_LABEL: Record<string, string> = {
  customer_name: "Full name", first_name: "First name", invoice: "Order number", order_total: "Total", order_date: "Order date", items: "Items",
  item_count: "Item count", payment_method: "Payment method", payment_status: "Paid / Due", shipping_address: "Address", phone: "Phone",
  tracking_code: "Tracking code", tracking_link: "Tracking link", track_order_link: "Track-order page", courier: "Courier",
  review_link: "Review link (website)", facebook_review_link: "Facebook review link", google_review_link: "Google review link",
  shop_name: "Shop name", shop_phone: "Shop phone", shop_whatsapp: "Shop WhatsApp", shop_email: "Shop email", website: "Website",
  facebook_page: "Facebook page", instagram: "Instagram", items_table: "Items table (email)", order_summary: "Totals box (email)",
  coupon_code: "Coupon code", coupon_box: "Coupon box (email)", unsubscribe_link: "Unsubscribe link", verification_code: "Verification code",
  reset_link: "Reset link", role: "Role", admin_link: "Admin link", customer_email: "Customer email", subject: "Subject", message: "Message",
  note: "Order note", admin_order_link: "Admin order link",
};

export default function Templates() {
  const { data, isLoading } = useGetMessageTemplatesQuery();
  const [openKey, setOpenKey] = useUrlParam<string>("template", "");
  const byEvent = useMemo(() => {
    const m = new Map<string, MessageTemplate[]>();
    for (const t of data ?? []) m.set(t.event, [...(m.get(t.event) ?? []), t]);
    return m;
  }, [data]);
  const open = data?.find((t) => t.key === openKey) ?? null;

  if (isLoading) return <div className="flex justify-center py-12"><Loader2 className="h-5 w-5 animate-spin text-gray-400" /></div>;

  return (
    <div className="space-y-3">
      {GROUPS.map((g) => {
        const events = [...byEvent.entries()].filter(([, list]) => list[0]?.group === g.key);
        if (!events.length) return null;
        return (
          <section key={g.key} className="rounded-xl border border-gray-200 bg-white">
            <header className="border-b border-gray-100 px-3 py-2.5">
              <h2 className="text-sm font-bold text-gray-900">{g.label}</h2>
              <p className="text-xs text-gray-500">{g.note}</p>
            </header>
            <ul className="divide-y divide-gray-100">
              {events.map(([event, list]) => (
                <li key={event} className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-gray-900">{list[0].name}</div>
                    <div className="text-xs text-gray-500">{list[0].when}</div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {list.map((t) => (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => setOpenKey(t.key)}
                        className={cn(
                          "inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition hover:bg-gray-50 sm:h-9",
                          t.enabled ? "border-gray-200 text-gray-800" : "border-dashed border-gray-300 text-gray-400"
                        )}
                        title={t.enabled ? "Edit" : "Switched off"}
                      >
                        <ChannelIcon channel={t.channel} className={t.enabled ? undefined : "opacity-40"} />
                        {CHANNEL_LABEL[t.channel]}
                        {t.customized ? <span className="h-1.5 w-1.5 rounded-full bg-amber-500" title="Changed from the default" /> : null}
                        {!t.enabled ? <span className="text-[11px]">off</span> : null}
                        <ChevronRight className="h-3.5 w-3.5 text-gray-400" />
                      </button>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      <p className="px-1 text-[11px] text-gray-500"><span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-amber-500" /> = changed from the default text.</p>
      {open ? <TemplateEditor key={open.key + (open.updatedAt ?? "")} template={open} onClose={() => setOpenKey("")} /> : null}
    </div>
  );
}

type Draft = Required<Pick<TemplateFields, "body" | "enabled">> & {
  subject: string; preheader: string; heading: string; buttonText: string; buttonUrl: string; footer: string; html: string; waTemplate: string;
};

const toDraft = (t: TemplateFields): Draft => ({
  subject: t.subject ?? "", preheader: t.preheader ?? "", heading: t.heading ?? "", body: t.body ?? "", buttonText: t.buttonText ?? "",
  buttonUrl: t.buttonUrl ?? "", footer: t.footer ?? "", html: t.html ?? "", enabled: t.enabled, waTemplate: t.waTemplate ?? "",
});

function TemplateEditor({ template: t, onClose }: { template: MessageTemplate; onClose: () => void }) {
  const confirm = useConfirm();
  const [draft, setDraft] = useState<Draft>(() => toDraft(t));
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [advanced, setAdvanced] = useState(!!t.html || !!t.waTemplate);
  const [testTo, setTestTo] = useState("");
  const [preview, setPreview] = useState<Rendered | null>(null);
  const [save, { isLoading: saving }] = useSaveMessageTemplateMutation();
  const [reset, { isLoading: resetting }] = useResetMessageTemplateMutation();
  const [runPreview, { isLoading: previewing }] = usePreviewMessageTemplateMutation();
  const [sendTest, { isLoading: testing }] = useSendTestMessageMutation();
  const focused = useRef<{ field: keyof Draft; el: HTMLInputElement | HTMLTextAreaElement } | null>(null);
  const isEmail = t.channel === "EMAIL";
  const dirty = JSON.stringify(draft) !== JSON.stringify(toDraft(t));

  // live preview, a moment after typing stops
  useEffect(() => {
    const timer = setTimeout(() => {
      runPreview({ key: t.key, draft })
        .unwrap()
        .then(setPreview)
        .catch(() => undefined);
    }, 450);
    return () => clearTimeout(timer);
  }, [draft, t.key, runPreview]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const track = (field: keyof Draft) => ({
    onFocus: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => { focused.current = { field, el: e.currentTarget }; },
  });

  const insert = (name: string) => {
    const target = focused.current ?? { field: "body" as keyof Draft, el: null as unknown as HTMLTextAreaElement };
    const token = `{${name}}`;
    const current = String(draft[target.field] ?? "");
    const el = target.el;
    const start = el?.selectionStart ?? current.length;
    const end = el?.selectionEnd ?? current.length;
    const blockVar = ["items_table", "order_summary", "coupon_box"].includes(name);
    const piece = blockVar ? `\n\n${token}\n\n` : token;
    const next = current.slice(0, start) + piece + current.slice(end);
    set(target.field, next as never);
    requestAnimationFrame(() => {
      if (el) { el.focus(); el.setSelectionRange(start + piece.length, start + piece.length); }
    });
  };

  const onSave = async () => {
    try {
      await save({ key: t.key, body: draft }).unwrap();
      toast.success("Saved. The next message uses it.");
      onClose();
    } catch (e) {
      toast.error(apiErrorMessage(e, "Could not save"));
    }
  };
  const onReset = async () => {
    if (!(await confirm({ title: "Back to the default text?", description: "Your changes to this message will be replaced by the original words.", confirmText: "Use the default" }))) return;
    try {
      const fresh = await reset(t.key).unwrap();
      setDraft(toDraft(fresh));
      toast.success("Default text back");
    } catch (e) {
      toast.error(apiErrorMessage(e, "Could not reset"));
    }
  };
  const onTest = async () => {
    if (t.channel === "WHATSAPP" || !testTo.trim()) {
      if (preview?.text) window.open(waHref(testTo.replace(/\D/g, "") || "", preview.text), "_blank", "noopener");
      return;
    }
    try {
      const r = await sendTest({ key: t.key, to: testTo.trim() }).unwrap();
      if (r.sent) toast.success(`Test sent to ${r.to}`);
      else if (r.text) window.open(t.channel === "SMS" ? `sms:+${r.to}?&body=${encodeURIComponent(r.text)}` : waHref(r.to, r.text), "_blank", "noopener");
    } catch (e) {
      toast.error(apiErrorMessage(e, "Test not sent"));
    }
  };

  const unknown = preview?.unknown ?? [];

  return (
    <Sheet open onOpenChange={(v) => { if (!v) onClose(); }}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-3xl lg:max-w-5xl">
        <SheetHeader className="border-b border-gray-100 p-4 pr-12 text-left">
          <SheetTitle className="flex items-center gap-2 text-base"><ChannelIcon channel={t.channel} /> {t.name} · {CHANNEL_LABEL[t.channel]}</SheetTitle>
          <SheetDescription className="text-xs">{t.when}</SheetDescription>
        </SheetHeader>

        <div className="border-b border-gray-100 px-3 py-2 lg:hidden">
          <Segmented label="Edit or preview" value={view} onChange={setView} options={[{ value: "edit", label: "Edit" }, { value: "preview", label: <><Eye className="h-4 w-4" /> Preview</> }]} />
        </div>

        <div className="grid min-h-0 flex-1 lg:grid-cols-2">
          {/* editor */}
          <div className={cn("min-h-0 space-y-3 overflow-y-auto p-4", view === "preview" && "max-lg:hidden")}>
            <label className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 px-3 py-2">
              <span className="text-sm">
                <span className="font-semibold">Use this message</span>
                <span className="block text-xs text-gray-500">{t.key === "account_verify.email" || t.key === "password_reset.email" ? "Always sent: people need it to sign in." : "Off = this one is never sent."}</span>
              </span>
              <Switch checked={draft.enabled} onCheckedChange={(v) => set("enabled", v)} aria-label="Use this message" />
            </label>

            {isEmail ? (
              <>
                <Field label="Subject"><Input value={draft.subject} onChange={(e) => set("subject", e.target.value)} {...track("subject")} className="h-10" /></Field>
                <Field label="Preview line" hint="The grey line many inboxes show after the subject."><Input value={draft.preheader} onChange={(e) => set("preheader", e.target.value)} {...track("preheader")} className="h-10" /></Field>
                <Field label="Heading"><Input value={draft.heading} onChange={(e) => set("heading", e.target.value)} {...track("heading")} className="h-10" /></Field>
              </>
            ) : null}

            <Field
              label={isEmail ? "Message" : "Text"}
              hint={isEmail ? "A blank line starts a new paragraph. **bold**, lines starting with “- ” become a list, links work by themselves." : t.channel === "WHATSAPP" ? "**bold** shows as bold in WhatsApp." : undefined}
            >
              <Textarea value={draft.body} onChange={(e) => set("body", e.target.value)} {...track("body")} rows={isEmail ? 12 : 9} className="font-mono text-[13px] leading-relaxed" />
            </Field>
            {!isEmail && preview?.sms ? (
              <p className={cn("text-xs", preview.sms.segments > 2 ? "text-amber-700" : "text-gray-500")}>
                {preview.sms.length} characters{t.channel === "SMS" ? ` · ${preview.sms.segments} SMS${preview.sms.unicode ? " (Bangla or emoji: 70 characters each)" : ""}` : ""} with example values.
              </p>
            ) : null}

            {isEmail ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Button text" hint="Leave empty for no button."><Input value={draft.buttonText} onChange={(e) => set("buttonText", e.target.value)} {...track("buttonText")} className="h-10" /></Field>
                <Field label="Button link"><Input value={draft.buttonUrl} onChange={(e) => set("buttonUrl", e.target.value)} {...track("buttonUrl")} className="h-10" placeholder="{track_order_link}" /></Field>
                <Field label="Small note under the button" className="sm:col-span-2"><Input value={draft.footer} onChange={(e) => set("footer", e.target.value)} {...track("footer")} className="h-10" /></Field>
              </div>
            ) : null}

            <div>
              <div className="mb-1 text-xs font-semibold text-gray-700">Insert a value <span className="font-normal text-gray-500">(goes where the cursor is)</span></div>
              <div className="flex flex-wrap gap-1.5">
                {t.variables.filter((v) => isEmail || !["items_table", "order_summary", "coupon_box"].includes(v)).map((v) => (
                  <button key={v} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => insert(v)} className="inline-flex h-8 items-center rounded-full border border-gray-200 bg-gray-50 px-2.5 text-xs text-gray-700 hover:border-gray-300 hover:bg-white max-md:h-9">
                    {VAR_LABEL[v] || v}
                  </button>
                ))}
              </div>
              {unknown.length ? <p className="mt-1.5 text-xs font-medium text-red-600">Not a known value: {unknown.map((u) => `{${u}}`).join(", ")}. It would be left out.</p> : null}
            </div>

            <button type="button" onClick={() => setAdvanced((a) => !a)} className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-gray-900">
              <Code2 className="h-3.5 w-3.5" /> {advanced ? "Hide" : "Show"} advanced
            </button>
            {advanced ? (
              <div className="space-y-3 rounded-lg border border-dashed border-gray-300 p-3">
                {isEmail ? (
                  <Field label="Whole email in HTML (optional)" hint="Replaces the layout above. Values like {first_name} still work. Leave empty to use the shop's layout.">
                    <Textarea value={draft.html} onChange={(e) => set("html", e.target.value)} {...track("html")} rows={8} className="font-mono text-xs" placeholder="<html>…</html>" />
                  </Field>
                ) : null}
                {t.channel === "WHATSAPP" ? (
                  <Field label="WhatsApp API template" hint={<>For automatic WhatsApp (when the WhatsApp Business API is connected): the approved template name, language and the values for {"{{1}}, {{2}}…"} in order, e.g. <code>order_shipped|en|first_name,invoice,tracking_link</code>. Empty = sent by one click from the outbox.</>}>
                    <Input value={draft.waTemplate} onChange={(e) => set("waTemplate", e.target.value)} className="h-10 font-mono text-xs" />
                  </Field>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* preview */}
          <div className={cn("min-h-0 overflow-y-auto border-gray-100 bg-gray-50 p-4 lg:border-l", view === "edit" && "max-lg:hidden")}>
            <div className="mb-2 flex items-center justify-between text-xs text-gray-500">
              <span>Preview with example values</span>
              {previewing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            </div>
            {preview ? (
              isEmail ? (
                <div className="space-y-2">
                  <div className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"><span className="text-gray-500">Subject: </span><strong>{preview.subject}</strong></div>
                  <iframe title="Email preview" srcDoc={preview.html} sandbox="" className="h-[70vh] w-full rounded-lg border border-gray-200 bg-white" />
                </div>
              ) : (
                <div className={cn("max-w-sm rounded-2xl p-3 text-[13px] leading-relaxed whitespace-pre-wrap shadow-xs", t.channel === "WHATSAPP" ? "rounded-tl-none bg-[#dcf8c6]" : "bg-white")}>
                  {t.channel === "WHATSAPP"
                    ? preview.text.split(/(\*[^*\n]+\*)/g).map((part, i) => (/^\*[^*\n]+\*$/.test(part) ? <strong key={i}>{part.slice(1, -1)}</strong> : <span key={i}>{part}</span>))
                    : preview.text}
                </div>
              )
            ) : (
              <Loader2 className="h-5 w-5 animate-spin text-gray-400" />
            )}
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-gray-100 p-3 sm:flex-row sm:items-center">
          <div className="flex flex-1 gap-2">
            <Input value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder={isEmail ? "Your email for a test" : "Your mobile for a test"} className="h-10 min-w-0 flex-1" aria-label="Send a test to" />
            <Button type="button" variant="outline" className="h-10 shrink-0 gap-1.5" onClick={onTest} disabled={testing || (isEmail && !testTo.trim())}>
              {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Test
            </Button>
          </div>
          <div className="flex gap-2">
            {t.customized ? (
              <Button type="button" variant="ghost" className="h-10 gap-1.5" onClick={onReset} disabled={resetting}><RotateCcw className="h-4 w-4" /> Default</Button>
            ) : null}
            <Button type="button" className="h-10 flex-1 gap-1.5 sm:flex-none" onClick={onSave} disabled={saving || !dirty || unknown.length > 0}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
