"use client";

// The account menu on the top bar: tap the picture (or name) at the top right to open
// "My account & profile" and "Log out". It replaced the Logout button at the bottom of the side
// menu and the "My Account" menu item, so they sit where people look for them.
import { useState } from "react";
import Link from "next/link";
import { useDispatch, useSelector } from "react-redux";
import { ChevronDown, Loader2, LogOut, UserCircle2 } from "lucide-react";
import type { RootState } from "@/redux/store/store";
import { useLogoutMutation } from "@/redux/store/api/auth/authApi";
import { logout } from "@/redux/store/features/auth/authSlice";
import Thumb from "@/components/admin/Thumb";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type MenuUser = { name?: string; role?: string; imageUrl?: string; email?: string } | null;

const initials = (name?: string) => {
    if (!name) return "?";
    const parts = name.trim().split(/\s+/);
    return (parts.length >= 2 ? `${parts[0][0]}${parts[1][0]}` : name.slice(0, 2)).toUpperCase();
};

const niceRole = (role?: string) =>
    role ? role.toLowerCase().split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ") : "";

function Avatar({ user, size }: { user: MenuUser; size: number }) {
    // a fixed round frame: the picture inside is fetched at twice the size for sharp screens,
    // so it must never set the size itself
    return user?.imageUrl ? (
        <span
            className="block shrink-0 overflow-hidden rounded-full border border-stone-200 shadow-xs"
            style={{ width: size, height: size }}
        >
            <Thumb src={user.imageUrl} alt={user?.name || ""} className="h-full w-full object-cover" size={size} />
        </span>
    ) : (
        <span
            className="flex shrink-0 items-center justify-center rounded-full bg-[#1b382b] text-xs font-bold tracking-wider text-white shadow-xs"
            style={{ width: size, height: size }}
        >
            {initials(user?.name)}
        </span>
    );
}

export default function AccountMenu() {
    const user = useSelector((state: RootState) => state.auth.user) as MenuUser;
    const dispatch = useDispatch();
    const [logoutApi] = useLogoutMutation();
    const [leaving, setLeaving] = useState(false);

    const signOut = async () => {
        setLeaving(true);
        try {
            await logoutApi({}).unwrap();
        } catch (error) {
            console.error("Backend logout failed", error);
        } finally {
            dispatch(logout());
            setTimeout(() => window.location.replace("/login"), 100);
        }
    };

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <button
                    type="button"
                    aria-label="Account menu"
                    className="flex h-10 min-h-0 items-center gap-2 rounded-xl pr-1 pl-0.5 lg:h-11 text-left transition-colors hover:bg-stone-100 focus-visible:ring-2 focus-visible:ring-emerald-600/40 focus-visible:outline-none data-[state=open]:bg-stone-100"
                >
                    <Avatar user={user} size={32} />
                    <span className="hidden leading-tight sm:block">
                        <span className="block max-w-[150px] truncate text-xs font-bold text-stone-900">{user?.name || "Administrator"}</span>
                        <span className="mt-0.5 block text-[11px] font-medium text-green-700">{niceRole(user?.role)}</span>
                    </span>
                    <ChevronDown className="h-4 w-4 shrink-0 text-stone-400" aria-hidden />
                </button>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end" sideOffset={6} className="w-64 rounded-xl p-1.5">
                <DropdownMenuLabel className="flex items-center gap-3 px-2 py-2 font-normal">
                    <Avatar user={user} size={40} />
                    <span className="min-w-0 leading-tight">
                        <span className="block truncate text-sm font-bold text-stone-900">{user?.name || "Administrator"}</span>
                        {user?.email ? <span className="block truncate text-xs text-stone-500">{user.email}</span> : null}
                        <span className="mt-0.5 block text-[11px] font-semibold text-green-700">{niceRole(user?.role)}</span>
                    </span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild className="h-11 cursor-pointer gap-2.5 rounded-lg px-2.5 text-sm">
                    <Link href="/account">
                        <UserCircle2 className="h-4 w-4 text-stone-500" />
                        My account & profile
                    </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                    onSelect={(e) => {
                        e.preventDefault();
                        if (!leaving) void signOut();
                    }}
                    className="h-11 cursor-pointer gap-2.5 rounded-lg px-2.5 text-sm font-semibold text-red-600 focus:bg-red-50 focus:text-red-700"
                >
                    {leaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
                    {leaving ? "Logging out…" : "Log out"}
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
