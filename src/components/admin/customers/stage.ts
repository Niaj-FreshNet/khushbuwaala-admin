import type { CustomerStage } from '@/types/customer.types';

/** One colour per stage, used on every customer screen (Tailwind palette classes: dark mode follows). */
export const STAGE_TONE: Record<CustomerStage, string> = {
  NO_ORDER: 'bg-gray-100 text-gray-600 border-gray-200',
  FIRST_ORDER_ON_WAY: 'bg-sky-50 text-sky-700 border-sky-200',
  FIRST_TIME: 'bg-sky-50 text-sky-700 border-sky-200',
  RETURNING: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  REGULAR: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  VIP: 'bg-amber-50 text-amber-800 border-amber-300',
  COOLING: 'bg-orange-50 text-orange-700 border-orange-200',
  LAPSED: 'bg-rose-50 text-rose-700 border-rose-200',
};

export const STAGE_ORDER: CustomerStage[] = ['FIRST_ORDER_ON_WAY', 'FIRST_TIME', 'RETURNING', 'REGULAR', 'VIP', 'COOLING', 'LAPSED', 'NO_ORDER'];

/** What each stage means, in the owner's words (plan section 4). */
export const STAGE_HELP: Record<CustomerStage, string> = {
  NO_ORDER: 'An account, or only cancelled/returned orders',
  FIRST_ORDER_ON_WAY: 'First order placed, not delivered yet',
  FIRST_TIME: 'One delivered order, within 120 days of it',
  RETURNING: '2–3 orders, last one within 60 days',
  REGULAR: '4+ orders or ৳5,000+ in 12 months, last within 60 days',
  VIP: '৳15,000+ in 12 months or marked VIP, last within 60 days',
  COOLING: '2+ orders, nothing for 60–120 days',
  LAPSED: 'Nothing for over 120 days',
};

export const stageTone = (s: string) => STAGE_TONE[s as CustomerStage] ?? STAGE_TONE.NO_ORDER;
