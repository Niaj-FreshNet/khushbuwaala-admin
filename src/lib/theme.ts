"use client";

// Light / Dark / System look for the admin (System, i.e. same as the device, until someone picks). The choice is kept in this browser (localStorage
// `kw-theme`); nothing is saved on the server. The `dark` class on <html> switches the colours
// (see src/app/dark-theme.css). The root layout runs THEME_SCRIPT before the page paints, so a
// dark-mode page never flashes white while it loads.
import { useSyncExternalStore } from "react";

export type ThemeChoice = "light" | "dark" | "system";

export const THEME_KEY = "kw-theme";

/** Runs in <head> before anything is drawn. Keep it small and free of imports. */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");var d=t==="dark"||(t!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.classList.toggle("dark",d);r.style.colorScheme=d?"dark":"light"}catch(e){}})()`;

const DARK_QUERY = "(prefers-color-scheme: dark)";
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

export function readChoice(): ThemeChoice {
    try {
        const t = localStorage.getItem(THEME_KEY);
        // nothing saved yet = follow the device (the default since 2026-12-04)
        return t === "dark" || t === "light" ? t : "system";
    } catch {
        return "system";
    }
}

function apply(choice: ThemeChoice) {
    const dark = choice === "dark" || (choice === "system" && window.matchMedia(DARK_QUERY).matches);
    const root = document.documentElement;
    root.classList.toggle("dark", dark);
    root.style.colorScheme = dark ? "dark" : "light";
}

export function setChoice(choice: ThemeChoice) {
    try {
        localStorage.setItem(THEME_KEY, choice);
    } catch {
        // private mode: the choice lasts until the page is closed
    }
    apply(choice);
    notify();
}

function subscribe(cb: () => void) {
    listeners.add(cb);
    const media = window.matchMedia(DARK_QUERY);
    const onSystem = () => {
        if (readChoice() === "system") apply("system");
        cb();
    };
    // another tab changed the choice
    const onStorage = (e: StorageEvent) => {
        if (e.key === THEME_KEY) {
            apply(readChoice());
            cb();
        }
    };
    media.addEventListener("change", onSystem);
    window.addEventListener("storage", onStorage);
    return () => {
        listeners.delete(cb);
        media.removeEventListener("change", onSystem);
        window.removeEventListener("storage", onStorage);
    };
}

/** The saved choice ("system" on the server and before the page has loaded). */
export function useThemeChoice(): ThemeChoice {
    return useSyncExternalStore(subscribe, readChoice, () => "system");
}

/** What is showing now: "dark" or "light" (System resolved). */
export function useResolvedTheme(): "light" | "dark" {
    return useSyncExternalStore(
        subscribe,
        () => (document.documentElement.classList.contains("dark") ? "dark" : "light"),
        () => "light",
    );
}
