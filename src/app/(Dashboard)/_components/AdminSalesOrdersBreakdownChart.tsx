// File: components/AdminSalesOrdersBreakdownChart.tsx
"use client";

import { useChartColors } from "@/lib/chartColors";
import { useState, useMemo } from "react";
import {
    ResponsiveContainer,
    ComposedChart,
    Bar,
    Line,
    XAxis,
    YAxis,
    Tooltip,
    CartesianGrid,
} from "recharts";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Order } from "@/types/order.types";

type Row = {
    day?: string;
    date?: string;
    totalSales: number;
    totalNetReceivable?: number;
    totalOrders: number;
    orders?: Order[];
};

interface AdminSalesChartProps {
    weeklyData?: Row[];
    monthlyData?: Row[];
    isLoading?: boolean;
    selectedMonth?: number;
    selectedYear?: number;
    onPrevMonth?: () => void;
    onNextMonth?: () => void;
}

export default function AdminSalesOrdersBreakdownChart({
    weeklyData = [],
    monthlyData = [],
    isLoading = false,
    selectedMonth = new Date().getMonth() + 1,
    selectedYear = new Date().getFullYear(),
    onPrevMonth = () => { },
    onNextMonth = () => { },
}: AdminSalesChartProps) {
    const c = useChartColors();
    const [viewMode, setViewMode] = useState<"weekly" | "monthly">("monthly");

    // Zero-fill and generate every single day of the selected target month
    const fullyFilledMonthlyData = useMemo(() => {
        const totalDays = new Date(selectedYear, selectedMonth, 0).getDate();
        const monthStr = String(selectedMonth).padStart(2, "0");
        const yearShort = String(selectedYear).slice(-2);

        const map = new Map<string, Row>();

        monthlyData.forEach((item) => {
            const rawDate = item.date || item.day;
            if (rawDate) {
                map.set(String(rawDate).trim(), {
                    ...item,
                    totalSales: Number(item.totalSales ?? 0),
                    totalNetReceivable: Number(item.totalNetReceivable ?? 0),
                    totalOrders: Number(item.totalOrders ?? item.orders?.length ?? 0),
                    orders: item.orders || [],
                });
            }
        });

        const filled: Row[] = [];
        for (let day = 1; day <= totalDays; day++) {
            const formattedDay = String(day).padStart(2, "0");
            const backendKey = `${formattedDay}-${monthStr}-${yearShort}`; // e.g. "01-11-26"
            const labelStr = `${formattedDay}-${monthStr}`; // e.g. "01-11"

            if (map.has(backendKey)) {
                const existing = map.get(backendKey)!;
                filled.push({
                    ...existing,
                    date: labelStr,
                    totalSales: Number(existing.totalSales || 0),
                    totalNetReceivable: Number(existing.totalNetReceivable || 0),
                    totalOrders: Number(existing.totalOrders || 0),
                });
            } else {
                filled.push({
                    date: labelStr,
                    totalSales: 0,
                    totalNetReceivable: 0,
                    totalOrders: 0,
                    orders: [],
                });
            }
        }
        return filled;
    }, [monthlyData, selectedMonth, selectedYear]);

    const activeData = viewMode === "weekly" ? weeklyData : fullyFilledMonthlyData;

    // Aggregate summary ensuring totalSales, totalOrders, and totalNetReceivable sum correctly
    const aggregateSummary = useMemo(() => {
        let totalSales = 0;
        let totalOrders = 0;
        let totalNetReceivable = 0;

        activeData.forEach((curr) => {
            totalOrders += Number(curr.totalOrders || 0);
            totalSales += Number(curr.totalSales || 0);
            totalNetReceivable += Number(curr.totalNetReceivable || 0);
        });

        return { totalSales, totalOrders, totalNetReceivable };
    }, [activeData]);

    const formatBDT = (v: number) => `${Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })} BDT`;

    // the small tiles use ৳ so the amount fits a third of a phone screen
    const taka = (v: number) => `৳${Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 0 })}`;

    const salesTick = (v: number) => {
        const n = Number(v || 0);
        if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
        if (n >= 1000) return `${Math.round(n / 1000)}K`;
        return `${n}`;
    };

    const monthsNames = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December"
    ];

    const currentMonthLabel = `${monthsNames[selectedMonth - 1]} ${selectedYear}`;

    return (
        <div className="bg-white rounded-2xl shadow-sm border border-stone-200/80 p-3 sm:p-6 transition-all duration-200">
            {/* Header section */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-3 sm:mb-5">
                <div>
                    <h2 className="text-base sm:text-lg font-bold text-stone-900 font-serif tracking-tight">
                        Sales & Orders
                    </h2>
                    <p className="text-xs text-stone-500 mt-0.5">
                        Performance overview for{" "}
                        <span className="font-semibold text-stone-700">
                            {viewMode === "weekly" ? "the last 7 days" : currentMonthLabel}
                        </span>
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {viewMode === "monthly" && (
                        <div className="flex items-center gap-1 bg-stone-100 border border-stone-200/60 rounded-xl p-1">
                            <button
                                type="button"
                                onClick={onPrevMonth}
                                className="inline-flex h-8 w-8 max-md:h-9 max-md:w-9 items-center justify-center hover:bg-white rounded-lg text-stone-600 transition-all cursor-pointer"
                                title="Previous month"
                                aria-label="Previous month"
                            >
                                <ChevronLeft size={16} />
                            </button>
                            <span className="text-xs font-semibold text-stone-800 px-1 min-w-[64px] text-center tabular-nums">
                                {monthsNames[selectedMonth - 1].slice(0, 3)} {selectedYear}
                            </span>
                            <button
                                type="button"
                                onClick={onNextMonth}
                                className="inline-flex h-8 w-8 max-md:h-9 max-md:w-9 items-center justify-center hover:bg-white rounded-lg text-stone-600 transition-all cursor-pointer"
                                title="Next month"
                                aria-label="Next month"
                            >
                                <ChevronRight size={16} />
                            </button>
                        </div>
                    )}

                    {/* Range Tab Switcher */}
                    <div role="tablist" aria-label="Chart range" className="ml-auto sm:ml-0 inline-flex p-1 bg-stone-100 rounded-xl border border-stone-200/60">
                        <button
                            type="button"
                            onClick={() => setViewMode("weekly")}
                            role="tab"
                            aria-selected={viewMode === "weekly"}
                            className={`h-8 max-md:h-9 px-3 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${viewMode === "weekly"
                                    ? "bg-white text-stone-900 shadow-sm"
                                    : "text-stone-500 hover:text-stone-900"
                                }`}
                        >
                            7 Days
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode("monthly")}
                            role="tab"
                            aria-selected={viewMode === "monthly"}
                            className={`h-8 max-md:h-9 px-3 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${viewMode === "monthly"
                                    ? "bg-white text-stone-900 shadow-sm"
                                    : "text-stone-500 hover:text-stone-900"
                                }`}
                        >
                            Month
                        </button>
                    </div>
                </div>
            </div>

            {/* Metric Overview Mini Badges */}
            <div className="grid grid-cols-3 gap-1.5 sm:gap-3 mb-3 sm:mb-5">
                <div className="bg-[#F6F8F6] border border-[#E2E8E4] dark:bg-[#1f242c] dark:border-[#2a303a] rounded-xl p-2 sm:p-3.5 min-w-0">
                    <p className="text-[10px] sm:text-[11px] font-medium text-stone-500 uppercase tracking-wide leading-tight">Sales</p>
                    <p className="text-[13px] sm:text-base font-bold tabular-nums break-words text-[#1b382b] dark:text-[#8fd3ae] mt-0.5">
                        {isLoading ? "..." : taka(aggregateSummary.totalSales)}
                    </p>
                </div>
                <div className="bg-[#F6F8F6] border border-[#E2E8E4] dark:bg-[#1f242c] dark:border-[#2a303a] rounded-xl p-2 sm:p-3.5 min-w-0">
                    <p className="text-[10px] sm:text-[11px] font-medium text-stone-500 uppercase tracking-wide leading-tight">Receivable</p>
                    <p className="text-[13px] sm:text-base font-bold tabular-nums break-words text-emerald-700 mt-0.5">
                        {isLoading ? "..." : taka(aggregateSummary.totalNetReceivable)}
                    </p>
                </div>
                <div className="bg-[#F6F8F6] border border-[#E2E8E4] dark:bg-[#1f242c] dark:border-[#2a303a] rounded-xl p-2 sm:p-3.5 min-w-0">
                    <p className="text-[10px] sm:text-[11px] font-medium text-stone-500 uppercase tracking-wide leading-tight">Orders</p>
                    <p className="text-[13px] sm:text-base font-bold tabular-nums break-words text-[#1b382b] dark:text-[#8fd3ae] mt-0.5">
                        {isLoading ? "..." : aggregateSummary.totalOrders}
                    </p>
                </div>
            </div>

            {/* Chart Container */}
            {isLoading ? (
                <div className="h-[240px] sm:h-[320px] w-full flex flex-col items-center justify-center bg-stone-50/50 rounded-xl animate-pulse">
                    <div className="w-8 h-8 rounded-full border-2 border-stone-300 border-t-[#1b382b] animate-spin mb-2" />
                    <p className="text-xs text-stone-400 font-medium">Loading sales data...</p>
                </div>
            ) : activeData.length === 0 ? (
                <div className="h-[240px] sm:h-[320px] w-full flex flex-col items-center justify-center bg-stone-50/50 rounded-xl border border-dashed border-stone-200">
                    <p className="text-sm font-medium text-stone-500">No data found for this range</p>
                </div>
            ) : (
                <div className="w-full h-[240px] sm:h-[320px]">
                    <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={activeData} margin={{ top: 8, right: 4, left: -18, bottom: 18 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={c.grid} />
                            <XAxis
                                dataKey={viewMode === "weekly" ? "day" : "date"}
                                // a month has ~30 days: let the chart skip labels that would overlap on a phone
                                interval={viewMode === "weekly" ? 0 : "preserveStartEnd"}
                                minTickGap={2}
                                tickFormatter={(v: string) => String(v ?? "").slice(0, 5)}
                                angle={-45}
                                textAnchor="end"
                                dy={4}
                                tick={{ fontSize: 10, fill: c.tick }}
                            />
                            <YAxis
                                tick={{ fontSize: 10, fill: c.tick }}
                                yAxisId="sales"
                                tickFormatter={salesTick}
                                width={48}
                                axisLine={false}
                                tickLine={false}
                            />
                            {/* orders are a few per day next to thousands of taka: their own (hidden) scale so the line shows */}
                            <YAxis yAxisId="orders" orientation="right" hide allowDecimals={false} domain={[0, (max: number) => Math.max(4, Math.ceil(max * 1.15))]} />
                            <Tooltip
                                content={({ active, payload, label }) => {
                                    if (!active || !payload?.length) return null;
                                    const row = payload[0]?.payload as Row;
                                    return (
                                        <div style={{ background: c.tooltipBg, border: `1px solid ${c.tooltipBorder}`, borderRadius: 12, padding: "12px 14px", boxShadow: "0 10px 25px rgba(0,0,0,.08)", minWidth: 170 }}>
                                            <div style={{ fontWeight: 700, marginBottom: 8, color: c.text, fontSize: 13 }}>Date: {label}</div>
                                            <div style={{ fontSize: 12, display: "grid", gap: 6 }}>
                                                <div style={{ display: "flex", justifyContent: "space-between" }}>
                                                    <span style={{ color: c.muted }}>Total Sales</span>
                                                    <span style={{ fontWeight: 700, color: c.brand }}>{formatBDT(row.totalSales)}</span>
                                                </div>
                                                <div style={{ display: "flex", justifyContent: "space-between" }}>
                                                    <span style={{ color: c.muted }}>Total Orders</span>
                                                    <span style={{ fontWeight: 700 }}>{row.totalOrders}</span>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                }}
                            />
                            <Bar yAxisId="sales" dataKey="totalSales" name="Sales" fill={c.brand} radius={[4, 4, 0, 0]} maxBarSize={viewMode === "weekly" ? 40 : 10} />
                            <Line yAxisId="orders" type="monotone" dataKey="totalOrders" name="Orders" stroke={c.line} strokeWidth={2} dot={{ r: 1.5, fill: c.line }} activeDot={{ r: 4, fill: c.brand }} />
                        </ComposedChart>
                    </ResponsiveContainer>
                </div>
            )}
        </div>
    );
}