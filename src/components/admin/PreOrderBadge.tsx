// "Pre-order" mark: the product was out of stock when the customer ordered it, so it ships later.
import { cn } from '@/lib/utils';

export default function PreOrderBadge({ show, className }: { show?: boolean | null; className?: string }) {
  if (!show) return null;
  return (
    <span
      title="Out of stock when it was ordered: ships later"
      className={cn('inline-block shrink-0 whitespace-nowrap rounded bg-amber-100 px-1 py-0.5 align-middle text-[10px] font-bold uppercase text-amber-800', className)}
    >
      Pre-order
    </span>
  );
}
