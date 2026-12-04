// File: components/MetricCard.tsx
'use client';

// One period on the Overview (Today, This Week, ...): the order count, and the sales amount hidden
// behind a blur until tapped (it hides itself again after `blurTimeoutSeconds`).
// Built to sit two to a row on phones (390px): count and amount on their own lines, no truncation,
// the coloured icon only from `sm` up (a small colour bar marks the card on phones).
import { useState, useEffect } from "react";
import Image from "next/image";
import { Lock } from "lucide-react";

interface MetricCardProps {
    label: string;
    orders: number;
    /** already formatted, e.g. "৳12,500" */
    sales: string;
    circleColor: string;
    blurTimeoutSeconds?: number;
}

const MetricCard: React.FC<MetricCardProps> = ({
    label,
    orders,
    sales,
    circleColor,
    blurTimeoutSeconds = 0,
}) => {
    const [isVisible, setIsVisible] = useState(false);

    useEffect(() => {
        if (!isVisible || blurTimeoutSeconds <= 0) return;
        const timer = setTimeout(() => setIsVisible(false), blurTimeoutSeconds * 1000);
        return () => clearTimeout(timer);
    }, [isVisible, blurTimeoutSeconds]);

    return (
        <button
            type="button"
            onClick={() => setIsVisible((v) => !v)}
            aria-label={`${label}: ${orders} orders. ${isVisible ? "Hide" : "Show"} sales amount`}
            className="group relative flex w-full min-w-0 items-start justify-between gap-2 overflow-hidden rounded-xl border border-stone-200/70 bg-white p-2.5 text-left shadow-xs transition-all duration-200 hover:border-stone-300/80 hover:shadow-md active:scale-[0.99] sm:rounded-2xl sm:p-3"
        >
            {/* colour bar: phones only, where the icon is hidden */}
            <span className="absolute inset-y-0 left-0 w-1 sm:hidden" style={{ backgroundColor: circleColor }} aria-hidden />

            <div className="min-w-0 flex-1 pl-1 sm:pl-0">
                <h3 className="text-[10px] font-bold uppercase tracking-wider text-stone-500 sm:text-[11px]">{label}</h3>

                <p className="mt-1 leading-none text-stone-900">
                    <span className="text-xl font-extrabold tabular-nums sm:text-2xl">{orders}</span>
                    <span className="ml-1 text-[11px] font-semibold text-stone-500 sm:text-xs">{orders === 1 ? "order" : "orders"}</span>
                </p>

                <span
                    className={`mt-1.5 inline-flex max-w-full items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-bold tabular-nums transition-all duration-200 select-none sm:text-sm ${
                        isVisible
                            ? "bg-stone-50 text-stone-900"
                            : "border border-stone-200/60 bg-stone-100 text-stone-400"
                    }`}
                    title={isVisible ? "Tap to hide" : "Tap to show the sales amount"}
                >
                    {isVisible ? (
                        <span className="break-all">{sales}</span>
                    ) : (
                        <>
                            <Lock className="h-3 w-3 shrink-0" />
                            <span className="blur-[3px]">৳••••••</span>
                        </>
                    )}
                </span>
            </div>

            {/* Coloured icon badge (tablets and computers) */}
            <div
                className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-xs transition-transform duration-200 group-hover:scale-105 sm:flex"
                style={{ backgroundColor: circleColor }}
            >
                <Image src="/vector.png" alt="" width={18} height={18} className="brightness-0 invert object-contain" />
            </div>
        </button>
    );
};

export default MetricCard;
