'use client';

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { Confidence, Kind, Proposal, ReviewStatus, ScentDecision, Vocab } from '@/types/scentReview.types';

export const STATUS: Record<ReviewStatus, { label: string; cls: string }> = {
  PENDING: { label: 'Waiting for you', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  NEEDS_WORK: { label: 'Needs more research', cls: 'bg-sky-50 text-sky-800 border-sky-200' },
  APPROVED: { label: 'Approved', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  REJECTED: { label: 'Rejected', cls: 'bg-rose-50 text-rose-800 border-rose-200' },
};

export const CONFIDENCE: Record<Confidence, { label: string; cls: string; hint: string }> = {
  HIGH: { label: 'Sure', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200', hint: 'Several sources agree on the same perfume.' },
  MEDIUM: { label: 'Fairly sure', cls: 'bg-amber-50 text-amber-800 border-amber-200', hint: 'Good sources, but something needs your nose or your answer.' },
  LOW: { label: 'Not sure', cls: 'bg-rose-50 text-rose-800 border-rose-200', hint: 'Little public information: your own smelling decides.' },
};

export const KIND: Record<Kind, string> = {
  INSPIRED: 'Inspired by a designer/niche perfume',
  ARABIAN: 'Arabian attar (maker name)',
  LOCAL: 'Local / traditional attar',
  NATURAL: 'Natural attar',
  BRAND: 'Original brand perfume',
  GIFT: 'Gift set / package',
  OTHER: 'Other',
};

export const LONGEVITY = [['WEAK', 'Light (a few hours)'], ['MODERATE', 'Moderate'], ['LONG_LASTING', 'Long-lasting'], ['ETERNAL', 'Very long (next morning)']] as const;
export const PROJECTION = [['CLOSE', 'Close to skin'], ['MODERATE', 'Moderate'], ['STRONG', 'Strong'], ['NUCLEAR', 'Very strong']] as const;
export const SILLAGE = [['SOFT', 'Soft'], ['MODERATE', 'Moderate'], ['HEAVY', 'Heavy'], ['ENORMOUS', 'Enormous']] as const;

export function Pill({ children, className, title }: { children: ReactNode; className?: string; title?: string }) {
  return <span title={title} className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap', className)}>{children}</span>;
}

export function Box({ title, children, right, className }: { title: ReactNode; children: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <section className={cn('rounded-xl border border-gray-200 bg-white p-3 sm:p-4', className)}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-gray-900">{title}</h3>
        {right}
      </div>
      {children}
    </section>
  );
}

/** Starting point of the editor: the owner's saved draft, else research's proposal, else empty. */
export function startDecision(proposal: Proposal, draft: Partial<ScentDecision> | null, productGender: string | null): ScentDecision {
  const src: Partial<ScentDecision> = { ...proposal, ...(draft ?? {}) };
  const g = String(src.gender ?? productGender ?? '').toUpperCase();
  return {
    identity: { kind: src.identity?.kind ?? 'OTHER', inspiredBy: src.identity?.inspiredBy ?? null, maker: src.identity?.maker ?? null },
    family: src.family ?? '',
    accords: (src.accords ?? []).map((a) => ({ key: a.key, strength: a.strength })),
    notes: { top: src.notes?.top ?? [], middle: src.notes?.middle ?? [], base: src.notes?.base ?? [] },
    character: { sweetness: src.character?.sweetness ?? 0, freshness: src.character?.freshness ?? 0, intensity: src.character?.intensity ?? 0 },
    seasons: src.seasons ?? [],
    time: src.time ?? '',
    occasions: src.occasions ?? [],
    gender: g === 'MALE' || g === 'FEMALE' ? g : 'UNISEX',
    performance: src.performance ?? null,
    ownOilMatches: src.ownOilMatches ?? false,
  };
}

export const accordLabel = (v: Vocab, key: string) => v.accords[key]?.en ?? key;

/** A strength bar like Fragrantica's, coloured by family. */
const FAMILY_COLOUR: Record<string, string> = {
  fresh: 'bg-sky-400', floral: 'bg-pink-400', fruity: 'bg-orange-400', sweet: 'bg-amber-400',
  amber: 'bg-amber-700', woody: 'bg-lime-800', oud: 'bg-stone-700', musk: 'bg-violet-300',
};
export function AccordBars({ accords, vocab }: { accords: { key: string; strength: number }[]; vocab: Vocab }) {
  if (!accords.length) return <p className="text-xs text-gray-500">None</p>;
  return (
    <div className="space-y-1">
      {[...accords].sort((a, b) => b.strength - a.strength).map((a) => (
        <div key={a.key} className="flex items-center gap-2">
          <span className="w-28 shrink-0 truncate text-xs text-gray-700" title={vocab.accords[a.key]?.bn}>{accordLabel(vocab, a.key)}</span>
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-gray-100">
            <div className={cn('h-full rounded-full', FAMILY_COLOUR[vocab.accords[a.key]?.family ?? ''] ?? 'bg-gray-400')} style={{ width: `${Math.max(4, Math.min(100, a.strength))}%` }} />
          </div>
          <span className="w-7 text-right text-[11px] tabular-nums text-gray-500">{a.strength}</span>
        </div>
      ))}
    </div>
  );
}

/** Links to other websites: https only, never passing our address along. */
export const safeUrl = (u?: string) => (u && /^https:\/\//.test(u) ? u : undefined);
