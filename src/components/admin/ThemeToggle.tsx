"use client";

// The sun / moon button on the top bar, next to the account menu: Light, Dark or System
// (follows the phone or computer setting). Remembered in this browser only.
import { Check, Monitor, Moon, Sun } from "lucide-react";
import { setChoice, useResolvedTheme, useThemeChoice, type ThemeChoice } from "@/lib/theme";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const OPTIONS: { value: ThemeChoice; label: string; Icon: typeof Sun }[] = [
    { value: "light", label: "Light", Icon: Sun },
    { value: "dark", label: "Dark", Icon: Moon },
    { value: "system", label: "Same as device", Icon: Monitor },
];

export default function ThemeToggle() {
    const choice = useThemeChoice();
    const shown = useResolvedTheme();
    const Icon = shown === "dark" ? Moon : Sun;

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <button
                    type="button"
                    aria-label="Screen look: light or dark"
                    title="Light or dark screen"
                    className="flex h-9 w-9 min-h-0 items-center justify-center rounded-xl text-stone-600 transition-colors hover:bg-stone-100 focus-visible:ring-2 focus-visible:ring-emerald-600/40 focus-visible:outline-none data-[state=open]:bg-stone-100"
                >
                    <Icon className="h-5 w-5" />
                </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuLabel className="text-xs font-semibold text-muted-foreground">Screen look</DropdownMenuLabel>
                {OPTIONS.map(({ value, label, Icon: OptionIcon }) => (
                    <DropdownMenuItem key={value} onSelect={() => setChoice(value)} className="gap-2.5 py-2">
                        <OptionIcon className="h-4 w-4" />
                        <span className="flex-1">{label}</span>
                        {choice === value ? <Check className="h-4 w-4 text-emerald-600" /> : null}
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
