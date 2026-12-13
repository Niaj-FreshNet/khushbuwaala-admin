"use client";

// Message a customer about their order on WhatsApp or by SMS, from any order or sale.
//
// Nothing is sent by the server: the button opens WhatsApp (or the phone's SMS app) on the
// staff member's own phone or computer with the message already written, and they press send.
// So it costs nothing, needs no setup, and the customer sees the shop's own number.
// The ready messages come from Customer messages → Templates (the built-in two if those cannot be
// read); the text can be changed before sending, and each send is kept in the order's history.
import { useMemo, useState } from "react";
import { useGetOrderMessagesQuery, useSendOrderMessageMutation } from "@/redux/store/api/messages/messagesApi";
import { MessageCircle, MessageSquareText, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { Order } from "@/types/order.types";

const SHOP = "https://khushbuwaala.com";

type Template = { key: string; label: string; text: (invoice: string) => string };

export const MESSAGE_TEMPLATES: Template[] = [
  {
    key: "confirm-request",
    label: "Ask to confirm",
    text: (id) =>
      `Assalamu Alaikum.\n\nThank you for ordering from Khushbuwaala Perfumes! We are reaching out to confirm your order (Order ID: ${id}), which was placed recently on our website.\n\nPlease reply to confirm. Delivery takes 1-2 days inside Dhaka and 2-3 days outside Dhaka, Insha'Allah.\n\nTrack your order here:\n${SHOP}/track-order?query=${id}`,
  },
  {
    key: "confirmed",
    label: "Order confirmed",
    text: (id) =>
      `Thank you for reaching out to Khushbuwaala Perfumes! Your order (Order ID: ${id}) is now confirmed.\n\nDelivery takes 1-2 days inside Dhaka and 2-3 days outside Dhaka, Insha'Allah.\n\nTrack your order here:\n${SHOP}/track-order?query=${id}`,
  },
  { key: "own", label: "Write my own", text: () => "" },
];

/** A Bangladeshi number as WhatsApp wants it (8801XXXXXXXXX), or null when it is not one. */
export function waNumber(raw: string | null | undefined): string | null {
  const digits = String(raw || "").replace(/\D/g, "");
  if (/^8801\d{9}$/.test(digits)) return digits;
  if (/^01\d{9}$/.test(digits)) return "88" + digits;
  if (/^1\d{9}$/.test(digits)) return "880" + digits;
  return digits.length >= 10 ? digits : null;
}

const phoneOf = (o: Pick<Order, "shipping" | "phone" | "customer" | "billing">) =>
  o.shipping?.phone || o.phone || o.billing?.phone || o.customer?.phone || "";

export function OrderMessageButton({ order, compact = false }: { order: Order; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const phone = phoneOf(order);
  if (!waNumber(phone)) return null;
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className={cn("h-9 gap-1.5 border-emerald-200 px-2.5 text-xs text-emerald-800 hover:bg-emerald-50", compact && "w-9 px-0")}
        aria-label={`Message the customer of order ${order.invoice}`}
        title="Message on WhatsApp or SMS"
      >
        <MessageCircle className="h-4 w-4" />
        {compact ? null : "Message"}
      </Button>
      {open ? <OrderMessageDialog order={order} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

type Ready = { event: string; name: string; text: Partial<Record<"WHATSAPP" | "SMS", string>> };

export function OrderMessageDialog({ order, onClose }: { order: Order; onClose: () => void }) {
  const invoice = String(order.invoice || order.id);
  const phone = phoneOf(order);
  const wa = waNumber(phone);
  const name = order.shipping?.name || order.customer?.name || order.name || "the customer";
  // The shop's own templates (Customer messages → Templates), with this order's details filled in.
  // If they cannot be read, the two built-in messages are used.
  const { data, isError } = useGetOrderMessagesQuery(order.id, { skip: !order.id });
  const [record] = useSendOrderMessageMutation();
  const ready = useMemo<Ready[]>(() => {
    if (!data) {
      return MESSAGE_TEMPLATES.filter((t) => t.key !== "own").map((t) => ({ event: t.key, name: t.label, text: { WHATSAPP: t.text(invoice), SMS: t.text(invoice) } }));
    }
    const byEvent = new Map<string, Ready>();
    for (const t of data.templates) {
      if (t.channel === "EMAIL") continue;
      const r = byEvent.get(t.event) ?? { event: t.event, name: t.name, text: {} };
      r.text[t.channel] = t.text;
      byEvent.set(t.event, r);
    }
    return [...byEvent.values()];
  }, [data, invoice]);

  const [channel, setChannel] = useState<"WHATSAPP" | "SMS">("WHATSAPP");
  const [event, setEvent] = useState<string>("");
  const [text, setText] = useState<string | null>(null);
  const current = ready.find((r) => r.event === event) ?? (event === "own" ? null : ready[0]);
  const templateText = current ? current.text[channel] ?? current.text.WHATSAPP ?? current.text.SMS ?? "" : "";
  const shown = text ?? templateText;

  const pick = (e: string) => { setEvent(e); setText(e === "own" ? "" : null); };
  const switchChannel = (c: "WHATSAPP" | "SMS") => { setChannel(c); if (text !== null && event !== "own") setText(null); };

  const encoded = encodeURIComponent(shown.trim());
  const waHref = wa ? `https://wa.me/${wa}?text=${encoded}` : null;
  // "?&body=" works on both iPhone and Android
  const smsHref = `sms:${phone.replace(/[^\d+]/g, "")}?&body=${encoded}`;
  const empty = !shown.trim();

  // Keep a record in the order's message history (best effort: the chat opens either way).
  const onSend = (c: "WHATSAPP" | "SMS") => {
    if (data && !isError) {
      const key = current && event !== "own" && current.text[c] !== undefined ? `${current.event}.${c.toLowerCase()}` : undefined;
      void record({ orderId: order.id, channel: c, templateKey: key, text: shown.trim() }).unwrap().catch(() => undefined);
    }
    setTimeout(onClose, 300);
  };

  const options = [...ready.map((r) => ({ key: r.event, label: r.name })), { key: "own", label: "Write my own" }];
  const selected = event || ready[0]?.event || "own";
  const history = data?.history ?? [];

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[92dvh] w-[94vw] max-w-lg gap-3 overflow-y-auto p-4 sm:p-5">
        <DialogHeader className="pr-10 text-left">
          <DialogTitle className="text-base">Message {name}</DialogTitle>
          <DialogDescription className="text-xs">
            Order #{invoice} · {phone}. WhatsApp or your SMS app opens with this message; you press send there.
          </DialogDescription>
        </DialogHeader>

        <div role="radiogroup" aria-label="Send by" className="grid grid-cols-2 gap-1 rounded-lg bg-gray-100 p-1">
          {(["WHATSAPP", "SMS"] as const).map((c) => (
            <button key={c} type="button" role="radio" aria-checked={channel === c} onClick={() => switchChannel(c)}
              className={cn("h-10 rounded-md text-sm font-semibold sm:h-9 sm:text-xs", channel === c ? "bg-white text-gray-900 shadow-sm" : "text-gray-600")}>
              {c === "WHATSAPP" ? "WhatsApp" : "SMS"}
            </button>
          ))}
        </div>

        <div role="radiogroup" aria-label="Message" className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          {options.map((t) => (
            <button
              key={t.key}
              type="button"
              role="radio"
              aria-checked={selected === t.key}
              onClick={() => pick(t.key)}
              className={cn(
                "min-h-10 rounded-lg border px-2 py-1.5 text-xs font-semibold leading-tight transition",
                selected === t.key ? "border-emerald-600 bg-emerald-50 text-emerald-900" : "border-gray-200 text-gray-700 hover:bg-gray-50"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        <Textarea
          value={shown}
          onChange={(e) => setText(e.target.value)}
          rows={9}
          placeholder="Write the message…"
          className="text-sm leading-relaxed"
          aria-label="Message text"
        />

        <div className="grid grid-cols-2 gap-2">
          <Button asChild disabled={empty || !waHref} className={cn("h-11 gap-2 bg-[#1f9d55] text-white hover:bg-[#178246]", (empty || !waHref) && "pointer-events-none opacity-50")}>
            <a href={waHref ?? "#"} target="_blank" rel="noreferrer" onClick={() => onSend("WHATSAPP")}>
              <Send className="h-4 w-4" /> WhatsApp
            </a>
          </Button>
          <Button asChild variant="outline" className={cn("h-11 gap-2", empty && "pointer-events-none opacity-50")}>
            <a href={smsHref} onClick={() => onSend("SMS")}>
              <MessageSquareText className="h-4 w-4" /> SMS
            </a>
          </Button>
        </div>

        {history.length ? (
          <details className="rounded-lg border border-gray-200 text-xs">
            <summary className="cursor-pointer px-3 py-2 font-semibold text-gray-700">Messages about this order ({history.length})</summary>
            <ul className="divide-y divide-gray-100">
              {history.map((m) => (
                <li key={m.id} className="px-3 py-1.5">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{m.channel === "WHATSAPP" ? "WhatsApp" : m.channel === "SMS" ? "SMS" : "Email"}</span>
                    <span className="text-gray-500">{HISTORY_STATUS[m.status] ?? m.status}</span>
                    <span className="ml-auto text-gray-400">{new Date(m.sentAt || m.createdAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                  </div>
                  <p className="line-clamp-2 text-gray-600">{m.subject || m.body}</p>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

const HISTORY_STATUS: Record<string, string> = {
  QUEUED: "waiting", SENDING: "sending", SENT: "sent", DONE: "sent by hand", MANUAL: "waits for a click", FAILED: "failed", SKIPPED: "not sent", CANCELED: "not needed",
};
