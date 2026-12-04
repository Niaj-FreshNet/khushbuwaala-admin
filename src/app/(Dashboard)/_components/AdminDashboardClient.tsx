// File: app/dashboard/_components/AdminDashboardClient.tsx
"use client";

import { useUrlParam } from "@/lib/useUrlParam";
import AdminChartData from "./AdminChartData";
import RecentOrderList from "./RecentOrderList";
import { useGetDashboardMetricsQuery } from "@/redux/store/api/order/ordersApi";
import BestSelling from "./BestSelling";
import MetricCard from "./MetricCard";
import { Button } from "@/components/ui/button";
import { RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

type DashboardType = "all" | "website" | "manual";

/** How many orders of this kind came in today (Dhaka day), shown on its tab. */
function TodayCount({ type, active }: { type: DashboardType; active: boolean }) {
    const { data, isLoading } = useGetDashboardMetricsQuery({ type }, { pollingInterval: 120_000 });
    const n = data?.data?.today?.orders ?? 0;
    return (
        <span
            className={cn(
                "ml-1.5 inline-flex min-w-6 items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums",
                active ? "bg-white/20 text-white" : "bg-stone-100 text-stone-700"
            )}
            title="Orders today"
        >
            {isLoading ? "·" : n}
        </span>
    );
}

export default function AdminDashboardClient() {
    const [type, setType] = useUrlParam<DashboardType>("type", "all");

    const { data, isLoading, isError, refetch, isFetching } = useGetDashboardMetricsQuery(
        { type },
        { refetchOnMountOrArgChange: true }
    );

    // The spinning icon is enough to show it worked; no pop-up message.
    const handleManualRefresh = () => {
        refetch();
    };

    const metricsData = data?.data;
    const formatBDT = (v: number) => `৳${Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;

    const todayData = metricsData?.today;
    const weekData = metricsData?.thisWeek;
    const monthlyData = metricsData?.thisMonth;
    const last3MonthsData = metricsData?.last3Months;

    // The four period cards: order count, and the sales amount (hidden until tapped)
    const metrics = [
        {
            label: "Today's",
            orders: todayData?.orders ?? 0,
            sales: formatBDT(todayData?.sales ?? 0),
            circleColor: "#FF8C38",
        },
        {
            label: "This Week",
            orders: weekData?.orders ?? 0,
            sales: formatBDT(weekData?.sales ?? 0),
            circleColor: "#6366f1",
        },
        {
            label: "This Month",
            orders: monthlyData?.orders ?? 0,
            sales: formatBDT(monthlyData?.sales ?? 0),
            circleColor: "#FFD700",
        },
        {
            label: "Last 3 Months",
            orders: last3MonthsData?.orders ?? 0,
            sales: formatBDT(last3MonthsData?.sales ?? 0),
            circleColor: "#00C4B4",
        },
    ];

    return (
        <div className="space-y-2">
            {/* Filter Tabs & Refresh Bar */}
            <div className="flex items-center justify-between gap-2 bg-white px-2 py-2 sm:px-3 rounded-xl border border-stone-200 shadow-2xs">
                <div role="tablist" aria-label="Which orders" className="grid min-w-0 flex-1 grid-cols-3 gap-1.5 sm:flex sm:flex-none">
                    {[
                        { key: "all", label: "All" },
                        { key: "website", label: "Website" },
                        { key: "manual", label: "Manual" },
                    ].map((t) => (
                        <button
                            key={t.key}
                            type="button"
                            role="tab"
                            aria-selected={type === t.key}
                            onClick={() => setType(t.key as DashboardType)}
                            className={`inline-flex h-10 min-w-0 items-center justify-center px-2 sm:px-3 rounded-lg text-sm font-semibold border transition-all cursor-pointer ${type === t.key
                                ? "bg-[#1b382b] text-white border-[#1b382b] shadow-sm"
                                : "bg-white text-stone-600 border-stone-200 hover:bg-stone-50"
                                }`}
                        >
                            {t.label}
                            <TodayCount type={t.key as DashboardType} active={type === t.key} />
                        </button>
                    ))}
                </div>

                <Button
                    variant="outline"
                    size="sm"
                    onClick={handleManualRefresh}
                    disabled={isFetching}
                    className="bg-white border-stone-300 text-stone-700 hover:bg-stone-50 h-10 w-10 shrink-0 sm:w-auto sm:h-9 text-xs px-0 sm:px-3 flex items-center gap-1.5 shadow-2xs justify-center"
                    title="Refresh Dashboard"
                    aria-label="Refresh"
                >
                    <RefreshCw className={cn("w-4 h-4 sm:w-3 sm:h-3 text-stone-600", isFetching && "animate-spin text-[#FB923C]")} />
                    <span className="hidden sm:inline">Refresh</span>
                </Button>
            </div>

            {/* Metrics: two per row on phones and tablets, four from lg */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-4">
                {isLoading ? (
                    [...Array(4)].map((_, i) => (
                        <div key={i} className="bg-white rounded-xl sm:rounded-2xl p-2.5 sm:p-3 border border-stone-200/80 shadow-sm animate-pulse space-y-2">
                            <div className="h-3 w-16 bg-stone-100 rounded" />
                            <div className="h-6 w-20 bg-stone-200 rounded" />
                            <div className="h-5 w-24 bg-stone-100 rounded" />
                        </div>
                    ))
                ) : isError ? (
                    <div className="col-span-full bg-red-50 border border-red-200 rounded-2xl p-4 text-center">
                        <p className="text-red-500 text-xs font-medium">Failed to load statistics.</p>
                    </div>
                ) : (
                    metrics.map((metric, index) => (
                        <MetricCard
                            key={index}
                            {...metric}
                            blurTimeoutSeconds={10}
                        />
                    ))
                )}
            </div>

            {/* Chart + Best Selling Section */}
            {/* Each box draws its own card (no second border around it) */}
            <div className="grid grid-cols-1 lg:grid-cols-6 gap-2 sm:gap-4">
                <div className="min-w-0 lg:col-span-4">
                    <AdminChartData type={type} />
                </div>
                <div className="min-w-0 lg:col-span-2">
                    <BestSelling />
                </div>
            </div>

            <div className="bg-white shadow-sm rounded-2xl border border-stone-200/80">
                <RecentOrderList type={type} />
            </div>
        </div>
    );
}