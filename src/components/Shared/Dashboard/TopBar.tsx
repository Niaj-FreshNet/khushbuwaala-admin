// File: components/Layout/TopBar/TopBar.tsx (or your respective path)
'use client';

import type { Dispatch, SetStateAction } from "react";
import { LuMenu, LuX } from "react-icons/lu";
import AccountMenu from "@/components/admin/AccountMenu";
import ThemeToggle from "@/components/admin/ThemeToggle";

interface TopBarProps {
    isOpen: boolean;
    setIsOpen: Dispatch<SetStateAction<boolean>>;
}

export default function TopBar({
    isOpen,
    setIsOpen,
}: TopBarProps) {
    return (
        <header className={`sticky top-0 z-30 w-full backdrop-blur-md bg-white/90 border-b border-stone-200/80 transition-all`}>
            <div className="flex items-center justify-between gap-4 px-2 sm:px-4 py-1 lg:py-2">
                
                {/* Left: Mobile Toggle & Title Branding */}
                <div className="flex items-center gap-3">
                    <button
                        type="button"
                        className="lg:hidden p-2 rounded-xl text-stone-600 hover:bg-stone-100 transition-colors cursor-pointer"
                        onClick={() => setIsOpen(!isOpen)}
                        aria-label="Toggle navigation menu"
                    >
                        {isOpen ? <LuX className="h-5 w-5" /> : <LuMenu className="h-5 w-5" />}
                    </button>

                    <div className="flex items-center gap-2">
                        <div>
                            <h1 className="text-base sm:text-lg font-bold text-stone-900 font-serif tracking-tight truncate">
                                Khushbuwaala <span className="font-sans font-normal text-xs text-stone-500 uppercase tracking-wider ml-1 hidden md:inline-block">Admin Portal</span>
                            </h1>
                        </div>
                    </div>
                </div>

                {/* Right: light/dark switch, then the account menu (profile, my account, log out) */}
                <div className="flex items-center gap-1">
                    <ThemeToggle />
                    <div className="flex items-center pl-1.5 border-l border-stone-200/60">
                        <AccountMenu />
                    </div>
                </div>

            </div>
        </header>
    );
}