"use client";

// The sun / moon button on the top bar, next to the account menu. One tap moves to the next look:
// Light -> Dark -> Same as device (follows the phone or computer) -> Light. Remembered in this browser only.
import { Monitor, Moon, Sun } from "lucide-react";
import { toast } from "sonner";
import { setChoice, useThemeChoice, type ThemeChoice } from "@/lib/theme";

const LOOKS: { value: ThemeChoice; label: string; Icon: typeof Sun }[] = [
    { value: "light", label: "Light", Icon: Sun },
    { value: "dark", label: "Dark", Icon: Moon },
    { value: "system", label: "Same as device", Icon: Monitor },
];

export default function ThemeToggle() {
    const choice = useThemeChoice();
    const index = Math.max(0, LOOKS.findIndex((l) => l.value === choice));
    const current = LOOKS[index];
    const next = LOOKS[(index + 1) % LOOKS.length];
    const Icon = current.Icon;

    return (
        <button
            type="button"
            onClick={() => {
                setChoice(next.value);
                toast(`Screen look: ${next.label}`, { id: "theme-look", duration: 1500 });
            }}
            aria-label={`Screen look: ${current.label}. Tap for ${next.label}`}
            title={`${current.label} (tap for ${next.label})`}
            className="flex h-9 w-9 min-h-0 items-center justify-center rounded-xl text-stone-600 transition-colors hover:bg-stone-100 focus-visible:ring-2 focus-visible:ring-emerald-600/40 focus-visible:outline-none"
        >
            <Icon className="h-5 w-5" />
        </button>
    );
}
