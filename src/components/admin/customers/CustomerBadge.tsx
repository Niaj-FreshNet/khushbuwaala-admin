'use client';

import Link from 'next/link';
import { cn } from '@/lib/utils';
import type { CustomerBadge as Badge } from '@/types/customer.types';
import { stageTone } from './stage';

/** "Regular · 5 orders" next to a customer's name on order and sale lists; opens the customer page. */
export default function CustomerBadge({ badge, className }: { badge?: Badge | null; className?: string }) {
  if (!badge) return null;
  const text =
    badge.stage === 'FIRST_ORDER_ON_WAY' || badge.stage === 'NO_ORDER'
      ? 'New customer'
      : `${badge.vip && badge.stage !== 'VIP' ? 'VIP · ' : ''}${badge.stageLabel} · ${badge.orders} ${badge.orders === 1 ? 'order' : 'orders'}`;
  return (
    <Link
      href={`/customer-list/${badge.id}`}
      onClick={(e) => e.stopPropagation()}
      title="Open customer"
      className={cn('inline-block whitespace-nowrap rounded border px-1 py-px align-middle text-[10px] font-semibold leading-4 hover:underline', stageTone(badge.stage), className)}
    >
      {text}
    </Link>
  );
}
