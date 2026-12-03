"use client";

// Customer messages: what went out and what waits for a click (Outbox), every text and email
// (Templates), what goes out by itself (Automations), offers to groups of customers (Promotions)
// and shop details / channels (Settings).
import { Suspense } from "react";
import { Loader2, MessageSquareText } from "lucide-react";
import { useAuth } from "@/redux/store/hooks/useAuth";
import { useUrlParam } from "@/lib/useUrlParam";
import { cn } from "@/lib/utils";
import { useGetMessageSettingsQuery } from "@/redux/store/api/messages/messagesApi";
import Outbox from "./_components/Outbox";
import Templates from "./_components/Templates";
import Automations from "./_components/Automations";
import Promotions from "./_components/Promotions";
import MessageSettings from "./_components/MessageSettings";

const TABS = [
  { value: "outbox", label: "Outbox" },
  { value: "templates", label: "Templates" },
  { value: "automations", label: "Automations" },
  { value: "promotions", label: "Promotions" },
  { value: "settings", label: "Settings" },
] as const;
type Tab = (typeof TABS)[number]["value"];

function MessagesPage() {
  const { user } = useAuth();
  const [tab, setTab] = useUrlParam<Tab>("tab", "outbox");
  const { data, isLoading } = useGetMessageSettingsQuery(undefined, { pollingInterval: 60_000 });
  const canEdit = user?.role === "ADMIN" || user?.role === "SUPER_ADMIN";
  const attention = (data?.summary.status.MANUAL ?? 0) + (data?.summary.status.FAILED ?? 0);

  return (
    <main className="mx-auto w-full max-w-6xl space-y-3 p-3 md:p-6">
      <header className="flex items-center gap-2.5">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-900 text-white"><MessageSquareText className="h-5 w-5" /></span>
        <div>
          <h1 className="text-lg font-bold text-gray-900">Customer messages</h1>
          <p className="text-xs text-gray-500">Order updates, review requests and offers by email, WhatsApp and SMS.</p>
        </div>
      </header>

      <nav className="-mx-3 overflow-x-auto px-3 md:mx-0 md:px-0" aria-label="Messages sections">
        <div className="flex w-max gap-1 rounded-xl border border-gray-200 bg-white p-1">
          {TABS.map((t) => (
            <button
              key={t.value}
              type="button"
              aria-pressed={tab === t.value}
              onClick={() => setTab(t.value)}
              className={cn("flex h-10 items-center gap-1.5 rounded-lg px-3.5 text-sm font-medium whitespace-nowrap", tab === t.value ? "bg-gray-900 text-white" : "text-gray-700 hover:bg-gray-50")}
            >
              {t.label}
              {t.value === "outbox" && attention ? <span className="rounded-full bg-orange-500 px-1.5 text-[11px] font-bold text-white">{attention}</span> : null}
            </button>
          ))}
        </div>
      </nav>

      {tab === "outbox" ? <Outbox summary={data?.summary} /> : null}
      {tab === "templates" ? <Templates /> : null}
      {tab === "promotions" ? <Promotions /> : null}
      {tab === "automations" || tab === "settings" ? (
        isLoading || !data ? (
          <div className="flex justify-center py-12"><Loader2 className="h-5 w-5 animate-spin text-gray-400" /></div>
        ) : tab === "automations" ? (
          <Automations key={JSON.stringify(data.settings.automations)} settings={data.settings} summary={data.summary} />
        ) : (
          <MessageSettings key={JSON.stringify([data.settings.brand, data.settings.links])} settings={data.settings} summary={data.summary} canEdit={canEdit} />
        )
      ) : null}
    </main>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<div className="flex justify-center py-12"><Loader2 className="h-5 w-5 animate-spin text-gray-400" /></div>}>
      <MessagesPage />
    </Suspense>
  );
}
