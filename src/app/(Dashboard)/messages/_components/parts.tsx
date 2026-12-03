"use client";

import { Mail, MessageCircle, MessageSquareText } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Channel, MessageStatus } from "@/types/messages.types";

export const CHANNEL_LABEL: Record<Channel, string> = { EMAIL: "Email", SMS: "SMS", WHATSAPP: "WhatsApp" };
export const CHANNELS: Channel[] = ["EMAIL", "WHATSAPP", "SMS"];

export function ChannelIcon({ channel, className }: { channel: Channel; className?: string }) {
  const Icon = channel === "EMAIL" ? Mail : channel === "WHATSAPP" ? MessageCircle : MessageSquareText;
  return <Icon className={cn("h-4 w-4 shrink-0", channel === "WHATSAPP" ? "text-emerald-600" : channel === "EMAIL" ? "text-sky-600" : "text-violet-600", className)} aria-hidden />;
}

export const EVENT_LABEL: Record<string, string> = {
  order_placed: "Order received",
  order_confirm_request: "Ask to confirm",
  order_confirmed: "Order confirmed",
  order_shipped: "Shipped",
  order_delivered: "Delivered · review",
  order_canceled: "Cancelled",
  campaign: "Promotion",
  promotion: "Promotion",
  manual: "Written by staff",
  test: "Test",
  account_verify: "Verify email",
  account_welcome: "Welcome",
  password_reset: "Reset password",
  password_reset_done: "Password reset",
  password_changed: "Password changed",
  role_approved: "Access approved",
  role_rejected: "Access declined",
  contact_form: "Contact form",
  admin_new_order: "New order (shop)",
};

export const STATUS: Record<MessageStatus, { label: string; tone: string }> = {
  QUEUED: { label: "Waiting", tone: "bg-amber-50 text-amber-800 border-amber-200" },
  SENDING: { label: "Sending", tone: "bg-sky-50 text-sky-800 border-sky-200" },
  SENT: { label: "Sent", tone: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  DONE: { label: "Sent by staff", tone: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  MANUAL: { label: "To send", tone: "bg-orange-50 text-orange-800 border-orange-300" },
  FAILED: { label: "Failed", tone: "bg-red-50 text-red-700 border-red-200" },
  SKIPPED: { label: "Not needed", tone: "bg-gray-50 text-gray-600 border-gray-200" },
  CANCELED: { label: "Not sent", tone: "bg-gray-50 text-gray-600 border-gray-200" },
};

export function StatusPill({ status }: { status: MessageStatus }) {
  const s = STATUS[status] || { label: status, tone: "bg-gray-50 text-gray-700 border-gray-200" };
  return <span className={cn("inline-flex h-6 items-center rounded-full border px-2 text-[11px] font-semibold whitespace-nowrap", s.tone)}>{s.label}</span>;
}

/** 8801712345678 -> 01712-345678 */
export const prettyPhone = (p: string) => (/^8801\d{9}$/.test(p) ? `0${p.slice(3, 7)}-${p.slice(7)}` : p);

export const waHref = (to: string, text: string) => `https://wa.me/${to.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
export const smsHref = (to: string, text: string) => `sms:+${to.replace(/\D/g, "")}?&body=${encodeURIComponent(text)}`;

export const when = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Dhaka" }) : "";

/** Segmented two-to-five choice control, finger-sized on phones. */
export function Segmented<T extends string>({ value, onChange, options, label, className }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: React.ReactNode }[]; label: string; className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("inline-flex flex-wrap gap-1 rounded-lg border border-gray-200 bg-white p-1", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "inline-flex min-h-9 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition max-md:min-h-10",
            value === o.value ? "bg-gray-900 text-white" : "text-gray-600 hover:bg-gray-50"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Field({ label, hint, children, className }: { label: string; hint?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("block space-y-1", className)}>
      <span className="text-xs font-semibold text-gray-700">{label}</span>
      {children}
      {hint ? <span className="block text-[11px] leading-snug text-gray-500">{hint}</span> : null}
    </label>
  );
}
