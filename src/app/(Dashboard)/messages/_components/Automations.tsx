"use client";

// What goes out by itself, when, and on which channel.
import { useState } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { apiErrorMessage } from "@/lib/apiError";
import { cn } from "@/lib/utils";
import { useSaveMessageSettingsMutation } from "@/redux/store/api/messages/messagesApi";
import type { Automation, AutomationEvent, Channel, MessagingSettings, OutboxSummary } from "@/types/messages.types";
import { CHANNEL_LABEL, ChannelIcon, Field, Segmented } from "./parts";

const EVENTS: { key: AutomationEvent; title: string; when: string; delayHint?: string }[] = [
  { key: "order_placed", title: "Order received", when: "A website order is placed (cash on delivery), or paid online." },
  { key: "order_shipped", title: "Order shipped", when: "The order turns Shipped: booked with Steadfast or changed by staff." },
  { key: "order_delivered", title: "Delivered: thank you & review", when: "The order turns Delivered or Completed.", delayHint: "Waiting a day gives the customer time to try the fragrance." },
  { key: "order_canceled", title: "Order cancelled", when: "The order turns Cancelled." },
];

const DELAYS: [number, string][] = [[0, "At once"], [15, "15 min"], [60, "1 hour"], [180, "3 hours"], [720, "12 hours"], [1440, "1 day"], [2880, "2 days"], [4320, "3 days"], [10080, "7 days"]];

const readyText = (c: Channel, providers?: Record<Channel, boolean>) =>
  providers?.[c] ? "goes out by itself" : c === "EMAIL" ? "not set up" : "one click in the outbox";

export default function Automations({ settings, summary }: { settings: MessagingSettings; summary?: OutboxSummary }) {
  const [autos, setAutos] = useState(settings.automations);
  const [quiet, setQuiet] = useState(settings.quietHours);
  const [limits, setLimits] = useState(settings.limits);
  const [save, { isLoading }] = useSaveMessageSettingsMutation();
  const dirty = JSON.stringify({ autos, quiet, limits }) !== JSON.stringify({ autos: settings.automations, quiet: settings.quietHours, limits: settings.limits });

  const patch = (e: AutomationEvent, p: Partial<Automation>) => setAutos((a) => ({ ...a, [e]: { ...a[e], ...p } }));
  const move = (e: AutomationEvent, i: number, dir: -1 | 1) => {
    const order = [...autos[e].order];
    const j = i + dir;
    if (j < 0 || j >= order.length) return;
    [order[i], order[j]] = [order[j], order[i]];
    patch(e, { order });
  };

  const onSave = async () => {
    try {
      await save({ automations: autos, quietHours: quiet, limits }).unwrap();
      toast.success("Saved");
    } catch (err) {
      toast.error(apiErrorMessage(err, "Could not save"));
    }
  };

  return (
    <div className="space-y-3 pb-20">
      <p className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-600">
        Each message is sent once per order. It goes out about a minute after the change, and only if the order still has that status then, so a mistake you correct at once sends nothing.
        {" "}Email {readyText("EMAIL", summary?.providers)} · WhatsApp {readyText("WHATSAPP", summary?.providers)} · SMS {readyText("SMS", summary?.providers)}.
      </p>

      {EVENTS.map((ev) => {
        const a = autos[ev.key];
        const order = [...new Set([...a.order, "EMAIL", "WHATSAPP", "SMS"] as Channel[])];
        return (
          <section key={ev.key} className={cn("rounded-xl border bg-white", a.enabled ? "border-gray-200" : "border-dashed border-gray-300")}>
            <header className="flex items-start gap-3 border-b border-gray-100 px-3 py-2.5">
              <div className="flex-1">
                <h3 className="text-sm font-bold text-gray-900">{ev.title}</h3>
                <p className="text-xs text-gray-500">{ev.when}</p>
              </div>
              <Switch checked={a.enabled} onCheckedChange={(v) => patch(ev.key, { enabled: v })} aria-label={`${ev.title} on or off`} />
            </header>
            {a.enabled ? (
              <div className="space-y-3 p-3">
                <Field label="Send by">
                  <Segmented
                    label="Send by"
                    value={a.mode}
                    onChange={(v) => patch(ev.key, { mode: v })}
                    options={[{ value: "first", label: "The best one only" }, { value: "all", label: "Every channel ticked" }]}
                  />
                </Field>
                <ol className="space-y-1.5">
                  {order.map((c, i) => (
                    <li key={c} className="flex items-center gap-2 rounded-lg border border-gray-200 px-2.5 py-1.5">
                      {a.mode === "first" ? <span className="w-4 text-center text-xs font-bold text-gray-400">{i + 1}</span> : null}
                      <ChannelIcon channel={c} />
                      <span className="flex-1 text-sm">
                        {CHANNEL_LABEL[c]}
                        <span className="block text-[11px] text-gray-500">{readyText(c, summary?.providers)}{c === "EMAIL" ? " · only when the customer gave an email" : ""}</span>
                      </span>
                      {a.mode === "first" ? (
                        <span className="flex">
                          <Button type="button" size="sm" variant="ghost" className="h-9 w-9 p-0" disabled={i === 0} onClick={() => move(ev.key, i, -1)} aria-label={`Move ${CHANNEL_LABEL[c]} up`}><ArrowUp className="h-4 w-4" /></Button>
                          <Button type="button" size="sm" variant="ghost" className="h-9 w-9 p-0" disabled={i === order.length - 1} onClick={() => move(ev.key, i, 1)} aria-label={`Move ${CHANNEL_LABEL[c]} down`}><ArrowDown className="h-4 w-4" /></Button>
                        </span>
                      ) : null}
                      <Switch checked={a.channels[c]} onCheckedChange={(v) => patch(ev.key, { channels: { ...a.channels, [c]: v } })} aria-label={`Use ${CHANNEL_LABEL[c]}`} />
                    </li>
                  ))}
                </ol>
                {a.mode === "first" ? (
                  <p className="text-[11px] text-gray-500">The first ticked channel the customer can get that goes out by itself; if none can, the first one for a click in the outbox.</p>
                ) : null}
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Wait before sending" hint={ev.delayHint}>
                    <div className="flex flex-wrap gap-1.5">
                      {DELAYS.map(([m, label]) => (
                        <button
                          key={m}
                          type="button"
                          aria-pressed={a.delayMinutes === m}
                          onClick={() => patch(ev.key, { delayMinutes: m })}
                          className={cn("h-9 rounded-full border px-3 text-xs font-medium max-md:h-10", a.delayMinutes === m ? "border-gray-900 bg-gray-900 text-white" : "border-gray-200 text-gray-700 hover:bg-gray-50")}
                        >
                          {label}
                        </button>
                      ))}
                      {!DELAYS.some(([m]) => m === a.delayMinutes) ? <span className="self-center text-xs text-gray-500">now {a.delayMinutes} min</span> : null}
                    </div>
                  </Field>
                  <Field label="Which orders">
                    <Segmented
                      label="Which orders"
                      value={a.sources}
                      onChange={(v) => patch(ev.key, { sources: v })}
                      options={[{ value: "WEBSITE", label: "Website orders" }, { value: "ALL", label: "Also sales entered here" }]}
                    />
                  </Field>
                </div>
              </div>
            ) : null}
          </section>
        );
      })}

      <section className="rounded-xl border border-gray-200 bg-white p-3">
        <div className="flex items-start gap-3">
          <div className="flex-1">
            <h3 className="text-sm font-bold text-gray-900">Quiet hours</h3>
            <p className="text-xs text-gray-500">No SMS or WhatsApp at night: they wait until the morning. Emails can arrive any time.</p>
          </div>
          <Switch checked={quiet.enabled} onCheckedChange={(v) => setQuiet({ ...quiet, enabled: v })} aria-label="Quiet hours on or off" />
        </div>
        {quiet.enabled ? (
          <div className="mt-3 flex items-center gap-2 text-sm">
            From <Input type="time" value={quiet.start} onChange={(e) => setQuiet({ ...quiet, start: e.target.value })} className="h-10 w-32" aria-label="Quiet from" />
            to <Input type="time" value={quiet.end} onChange={(e) => setQuiet({ ...quiet, end: e.target.value })} className="h-10 w-32" aria-label="Quiet until" />
          </div>
        ) : null}
      </section>

      <section className="rounded-xl border border-gray-200 bg-white p-3">
        <h3 className="text-sm font-bold text-gray-900">Daily limits</h3>
        <p className="mb-3 text-xs text-gray-500">Gmail allows about 500 emails a day. Above the limit, messages wait for the next morning (promotions spread over several days).</p>
        <div className="grid grid-cols-3 gap-2">
          {([["emailPerDay", "Emails"], ["whatsappPerDay", "WhatsApp"], ["smsPerDay", "SMS"]] as const).map(([k, label]) => (
            <Field key={k} label={label}>
              <Input type="number" min={0} inputMode="numeric" value={limits[k]} onChange={(e) => setLimits({ ...limits, [k]: Math.max(0, Number(e.target.value) || 0) })} className="h-10" />
            </Field>
          ))}
        </div>
      </section>

      <div className={cn("fixed right-3 bottom-3 z-30 transition md:right-6 md:bottom-6", dirty ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0")}>
        <Button type="button" onClick={onSave} disabled={isLoading || !dirty} className="h-11 gap-2 shadow-lg">
          {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save changes
        </Button>
      </div>
    </div>
  );
}
