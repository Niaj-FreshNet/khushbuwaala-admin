"use client";

// Chart colours for the light and dark look (charts draw with fixed colours, so they cannot
// follow the page's CSS by themselves).
import { useResolvedTheme } from "@/lib/theme";

const LIGHT = {
    brand: "#1b382b",
    line: "#4a7c59",
    grid: "#E5E7EB",
    tick: "#6B7280",
    tickStrong: "#374151",
    tooltipBg: "#ffffff",
    tooltipBorder: "#E2E8E4",
    text: "#111827",
    muted: "#6b7280",
};

const DARK: typeof LIGHT = {
    brand: "#4fb582",
    line: "#8fd3ae",
    grid: "#2a303a",
    tick: "#939cab",
    tickStrong: "#c7cdd6",
    tooltipBg: "#1b2027",
    tooltipBorder: "#3a414d",
    text: "#eceff3",
    muted: "#939cab",
};

export function useChartColors() {
    return useResolvedTheme() === "dark" ? DARK : LIGHT;
}
