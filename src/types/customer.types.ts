// Customer records: one per person, by mobile number (backend modules/Customer).
// Plan: D:\Projects\khushbuwaala\KHUSHBUWAALA_CUSTOMER_JOURNEY_PLAN.md (Phase 1).

export type CustomerStage =
  | 'NO_ORDER'
  | 'FIRST_ORDER_ON_WAY'
  | 'FIRST_TIME'
  | 'RETURNING'
  | 'REGULAR'
  | 'VIP'
  | 'COOLING'
  | 'LAPSED';

export type StageRules = {
  firstTimeDays: number;
  activeDays: number;
  lapsedDays: number;
  regularOrders: number;
  regularSpent12m: number;
  vipSpent12m: number;
};

export type CustomerRow = {
  id: string;
  ref: string | null;
  name: string | null;
  phone: string | null;
  phones: string[];
  email: string | null;
  district: string | null;
  stage: CustomerStage;
  stageLabel: string;
  vip: boolean;
  vipMarked: boolean;
  orders: number;
  spent: number;
  spent12m: number;
  avgOrder: number;
  openOrders: number;
  firstOrderAt: string | null;
  lastOrderAt: string | null;
  daysSinceOrder: number | null;
  channels: string[];
  hasAccount: boolean;
  tags: string[];
  offers: boolean;
  createdAt: string;
};

export type CustomerListQuery = {
  searchTerm?: string;
  stage?: string;
  channel?: string;
  district?: string;
  tag?: string;
  minSpent?: number;
  maxSpent?: number;
  minOrders?: number;
  lastOrderMinDays?: number;
  lastOrderMaxDays?: number;
  productId?: string;
  account?: 'yes' | 'no';
  offers?: 'yes' | 'no';
  vip?: 'yes';
  sort?: string;
  page?: number;
  limit?: number;
  all?: '1';
};

export type CustomerListResponse = {
  meta: { page: number; limit: number; total: number; totalPage: number };
  summary: { total: number; buyers: number; orders: number; spent: number; repeatBuyers: number; vip: number };
  counts: { stage: Partial<Record<CustomerStage, number>> };
  data: CustomerRow[];
  rules: StageRules;
};

export type CustomerNote = { id: string; profileId: string; text: string; byId: string | null; byName: string | null; createdAt: string };

export type CustomerFollowUp = {
  id: string;
  profileId: string;
  dueAt: string;
  reason: string;
  status: 'OPEN' | 'DONE' | 'CANCELED';
  outcome: string | null;
  doneAt: string | null;
  doneByName: string | null;
  byName: string | null;
  createdAt: string;
};

export type TimelineItem = {
  at: string;
  kind: 'ORDER' | 'MESSAGE' | 'REVIEW' | 'WISHLIST' | 'NOTE' | 'FOLLOW_UP' | 'ACCOUNT' | 'AI_CHAT';
  title: string;
  detail?: string | null;
  link?: string | null;
  tone?: string;
};

export type CustomerOrder = {
  id: string;
  invoice: string;
  orderTime: string;
  status: string;
  amount: number | null;
  source: string;
  platform: string | null;
  isPaid: boolean;
  items: { name: string; size: string; quantity: number }[];
  district: string | null;
};

export type CustomerDetail = CustomerRow & {
  address: string | null;
  accountSince: string | null;
  canceled: number;
  returned: number;
  orders12m: number;
  favourites: { productId: string; name: string; count: number }[];
  sizes: { size: string; count: number }[];
  birthday: string | null;
  ageGroup: string | null;
  accounts: { id: string; email: string; createdAt: string; isVerified: boolean }[];
  optedOutContacts: string[];
  orderList: CustomerOrder[];
  notes: CustomerNote[];
  followUps: CustomerFollowUp[];
  mergedFrom: { id: string; ref: string | null; name: string | null; phones: string[] }[];
  timeline: TimelineItem[];
  rules: StageRules;
};

export type FollowUpRow = CustomerFollowUp & {
  customer: { id: string; ref: string | null; name: string | null; phone: string | null; stage: CustomerStage; stageLabel: string; vip: boolean } | null;
};

export type CustomerLookup = CustomerRow & {
  address: string | null;
  favourites: { productId: string; name: string; count: number }[];
  sizes: { size: string; count: number }[];
  latestNote: { text: string; byName: string | null; createdAt: string } | null;
  openFollowUps: number;
};

/** Small badge next to a customer's name on order and sale lists */
export type CustomerBadge = { id: string; ref: string | null; stage: CustomerStage; stageLabel: string; orders: number; vip: boolean };
