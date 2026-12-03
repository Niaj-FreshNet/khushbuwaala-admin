'use client';

// Small shared pieces of the AI Daily Briefing page: section headers, chips, Dhaka dates, jump-to-section.
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export type Tone = 'red' | 'amber' | 'green' | 'blue' | 'gray';

export const TONE: Record<Tone, { chip: string; tile: string; icon: string; bar: string }> = {
  red: { chip: 'bg-red-100 text-red-700', tile: 'border-red-200 bg-red-50', icon: 'text-red-600', bar: 'bg-red-500' },
  amber: { chip: 'bg-amber-100 text-amber-800', tile: 'border-amber-200 bg-amber-50', icon: 'text-amber-600', bar: 'bg-amber-500' },
  green: { chip: 'bg-emerald-100 text-emerald-700', tile: 'border-emerald-200 bg-emerald-50', icon: 'text-emerald-600', bar: 'bg-emerald-500' },
  blue: { chip: 'bg-blue-100 text-blue-700', tile: 'border-blue-200 bg-blue-50', icon: 'text-blue-600', bar: 'bg-blue-500' },
  gray: { chip: 'bg-gray-100 text-gray-600', tile: 'border-gray-200 bg-white', icon: 'text-gray-500', bar: 'bg-gray-400' },
};

export function Chip({ tone = 'gray', className, children }: { tone?: Tone; className?: string; children: React.ReactNode }) {
  return <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold', TONE[tone].chip, className)}>{children}</span>;
}

/** A page section with an icon, a title, an optional count and controls on the right. `id` is the jump target. */
export function Section({
  id,
  icon: Icon,
  iconClass = 'text-gray-600',
  title,
  badge,
  right,
  children,
}: {
  id: string;
  icon: LucideIcon;
  iconClass?: string;
  title: string;
  badge?: React.ReactNode;
  right?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="@container flex min-w-0 scroll-mt-20 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 className="flex min-w-0 items-center gap-2 text-base font-semibold text-gray-900">
          <Icon className={cn('h-5 w-5 shrink-0', iconClass)} />
          <span className="truncate">{title}</span>
          {badge}
        </h2>
        {right}
      </div>
      {children}
    </section>
  );
}

/** A white card. */
export function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn('rounded-xl border bg-white p-3 shadow-sm sm:p-4', className)}>{children}</div>;
}

export const jumpTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

const DHAKA = 'Asia/Dhaka';
export const dhakaToday = () => new Date(Date.now() + 6 * 3_600_000).toISOString().slice(0, 10);
/** "21:20" in Dhaka. */
export const clock = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: DHAKA, hour: '2-digit', minute: '2-digit' });
/** "3 Dec, 21:20" in Dhaka, or "today 21:20". */
export const dayTime = (iso: string | null | undefined) => {
  if (!iso) return '';
  const d = new Date(iso);
  const ymd = new Date(d.getTime() + 6 * 3_600_000).toISOString().slice(0, 10);
  if (ymd === dhakaToday()) return `today ${clock(iso)}`;
  return d.toLocaleString('en-GB', { timeZone: DHAKA, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};
/** "2026-12-03" -> "Wed 3 Dec". */
export const prettyDay = (ymd: string) =>
  new Date(`${ymd}T12:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });
