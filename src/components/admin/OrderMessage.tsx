"use client";

// Message a customer about their order on WhatsApp or by SMS, from any order or sale.
//
// Nothing is sent by the server: the button opens WhatsApp (or the phone's SMS app) on the
// staff member's own phone or computer with the message already written, and they press send.
// So it costs nothing, needs no setup, and the customer sees the shop's own number.
// The two ready messages are the shop's own wording; the text can be changed before sending.
import { useMemo, useState } from "react";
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
      `Assalamu Alaikum.\n\nThank you for ordering from Khushbuwaala Perfumes! We are reaching out to confirm your order (Order ID: ${id}), which was placed recently on our website.\n\nPlease reply to confirm, and you will receive your parcel within 1-2 days, Insha'Allah.\n\nTrack your order here:\n${SHOP}/track-order?query=${id}`,
  },
  {
    key: "confirmed",
    label: "Order confirmed",
    text: (id) =>
      `Thank you for reaching out to Khushbuwaala Perfumes! Your order (Order ID: ${id}) is now confirmed.\n\nYou will receive your parcel within 1–2 days, Insha'Allah.\n\nTrack your order here:\n${SHOP}/track-order?query=${id}`,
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

export function OrderMessageDialog({ order, onClose }: { order: Order; onClose: () => void }) {
  const invoice = String(order.invoice || order.id);
  const phone = phoneOf(order);
  const wa = waNumber(phone);
  const [templateKey, setTemplateKey] = useState(MESSAGE_TEMPLATES[0].key);
  const [text, setText] = useState(MESSAGE_TEMPLATES[0].text(invoice));
  const name = order.shipping?.name || order.customer?.name || order.name || "the customer";

  const pick = (key: string) => {
    setTemplateKey(key);
    const t = MESSAGE_TEMPLATES.find((x) => x.key === key);
    setText(t ? t.text(invoice) : "");
  };

  const encoded = useMemo(() => encodeURIComponent(text.trim()), [text]);
  const waHref = wa ? `https://wa.me/${wa}?text=${encoded}` : null;
  // "?&body=" works on both iPhone and Android
  const smsHref = `sms:${phone.replace(/[^\d+]/g, "")}?&body=${encoded}`;
  const empty = !text.trim();

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="w-[94vw] max-w-lg gap-3 p-4 sm:p-5">
        <DialogHeader className="pr-10 text-left">
          <DialogTitle className="text-base">Message {name}</DialogTitle>
          <DialogDescription className="text-xs">
            Order #{invoice} · {phone}. WhatsApp or your SMS app opens with this message; you press send there.
          </DialogDescription>
        </DialogHeader>

        <div role="radiogroup" aria-label="Message" className="grid grid-cols-3 gap-1.5">
          {MESSAGE_TEMPLATES.map((t) => (
            <button
              key={t.key}
              type="button"
              role="radio"
              aria-checked={templateKey === t.key}
              onClick={() => pick(t.key)}
              className={cn(
                "min-h-10 rounded-lg border px-2 py-1.5 text-xs font-semibold leading-tight transition",
                templateKey === t.key ? "border-emerald-600 bg-emerald-50 text-emerald-900" : "border-gray-200 text-gray-700 hover:bg-gray-50"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={9}
          placeholder="Write the message…"
          className="text-sm leading-relaxed"
          aria-label="Message text"
        />

        <div className="grid grid-cols-2 gap-2">
          <Button asChild disabled={empty || !waHref} className={cn("h-11 gap-2 bg-[#1f9d55] text-white hover:bg-[#178246]", (empty || !waHref) && "pointer-events-none opacity-50")}>
            <a href={waHref ?? "#"} target="_blank" rel="noreferrer" onClick={() => setTimeout(onClose, 300)}>
              <Send className="h-4 w-4" /> WhatsApp
            </a>
          </Button>
          <Button asChild variant="outline" className={cn("h-11 gap-2", empty && "pointer-events-none opacity-50")}>
            <a href={smsHref} onClick={() => setTimeout(onClose, 300)}>
              <MessageSquareText className="h-4 w-4" /> SMS
            </a>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
