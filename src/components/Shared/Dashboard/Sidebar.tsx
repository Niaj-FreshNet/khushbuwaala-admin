"use client";

import { cn } from "@/lib/utils";
import MainNavLink from "./MainNavLink";
import { NavLink } from "@/types/navlink.types";
import { useAuth } from "@/redux/store/hooks/useAuth";
import { navLinks } from "@/config/navLink";
import { UserRole } from "@/types/auth.types";

interface SideBarProps {
  navRef: React.RefObject<HTMLDivElement | null>;
  isOpen: boolean;
  setIsOpen?: (open: boolean) => void;
  isShort: boolean;
  additionalRoutes: NavLink[] | null;
  setIsShort: React.Dispatch<React.SetStateAction<boolean>>;
  dark?: boolean;
}

export default function SideBar({
  navRef,
  isOpen,
  setIsOpen,
  isShort,
  additionalRoutes,
  setIsShort,
  dark = true,
}: SideBarProps) {
  const { user, isLoading } = useAuth();

  const SkeletonNav = () => (
    <div className="flex flex-col justify-between h-full p-4">
      <div className="space-y-4 mt-10">
        {[...Array(8)].map((_, idx) => (
          <div key={idx} className="space-y-2">
            <div className={cn("flex items-center gap-3 rounded-xl animate-pulse px-3 py-3", dark ? "bg-slate-800/50" : "bg-slate-200", isShort ? "justify-center" : "")}>
              <div className={cn("rounded-lg", dark ? "bg-slate-700" : "bg-slate-300", "h-5 w-5")} />
              {!isShort && <div className={cn("h-4 rounded-lg", dark ? "bg-slate-700" : "bg-slate-300", "w-28")} />}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const containerClasses = cn(
    "kw-light flex flex-col h-dvh transition-all duration-300 ease-in-out fixed top-0 left-0 z-50 border-r",
    dark ? "bg-slate-950 border-slate-800 text-white" : "bg-white border-slate-200 text-slate-900"
  );

  if (isLoading || !user) {
    return (
      <aside ref={navRef}>
        <div className={cn(containerClasses, "w-72 sm:w-80 lg:hidden", isOpen ? "translate-x-0" : "-translate-x-full")}>
          <SkeletonNav />
        </div>
        <div className={cn(containerClasses, "hidden lg:flex shadow-xl", isShort ? "w-20" : "w-64")}>
          <SkeletonNav />
        </div>
      </aside>
    );
  }

  const role: UserRole | undefined = user.role;
  const filteredNavLinks = navLinks
    .filter((link) => !!role && link.roles.includes(role))
    .map((link) => ({
      ...link,
      subItems: link.subItems?.filter((sub) => !!role && sub.roles.includes(role)),
    }));

  const combinedNavLinks = [...filteredNavLinks, ...(additionalRoutes?.filter((link) => !!role && link.roles.includes(role)) || [])];

  return (
    <aside ref={navRef}>
      {/* Mobile Sidebar */}
      <div
        className={cn(containerClasses, "w-64 sm:w-72 lg:hidden shadow-2xl", isOpen ? "translate-x-0" : "-translate-x-full")}
        style={{ touchAction: "pan-y" }}
      >
        <div className="flex flex-col h-full min-h-0 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="flex-1 min-h-0">
            <MainNavLink dark={dark} isShort={false} setIsShort={setIsShort} additionalRoutes={additionalRoutes} navLink={combinedNavLinks} role={user.role} onLinkClick={() => setIsOpen && setIsOpen(false)} />
          </div>
        </div>
      </div>

      {/* Desktop Sidebar */}
      <div className={cn(containerClasses, "hidden lg:flex shadow-2xl", isShort ? "w-20" : "w-64")}>
        <div className="flex flex-col h-full min-h-0 p-4">
          <div className="flex-1 min-h-0 overflow-x-hidden">
            <MainNavLink dark={dark} isShort={isShort} setIsShort={setIsShort} additionalRoutes={additionalRoutes} navLink={combinedNavLinks} role={user.role} />
          </div>
        </div>
      </div>
    </aside>
  );
}