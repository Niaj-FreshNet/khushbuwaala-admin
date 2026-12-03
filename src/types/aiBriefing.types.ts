// AI Daily Briefing, as the backend returns it (/api/ai/briefings).

export type AiPostStatus = 'NONE' | 'DRAFT' | 'HELD' | 'PUBLISHING' | 'PUBLISHED' | 'FAILED' | 'SKIPPED';
export type AiTaskStatus = 'OPEN' | 'DONE' | 'SKIPPED';

export type AiDecision = { title: string; why?: string; metric?: string; expect?: string };

export type AiTask = {
  id: string;
  day: string;
  title: string;
  detail: string | null;
  area: string | null;
  priority: number;
  status: AiTaskStatus;
  note: string | null;
  doneAt: string | null;
};

export type AiBriefing = {
  id: string;
  day: string;
  dataDay: string;
  headline: string;
  summary: string;
  decisions: AiDecision[];
  figures: Record<string, unknown>;
  pagePostStatus: AiPostStatus;
  pagePostProduct: string | null;
  pagePostCaption: string | null;
  pagePostImageUrl: string | null;
  pagePostHeldReason: string | null;
  pagePostId: string | null;
  pagePostError: string | null;
  approvedAt: string | null;
  publishedAt: string | null;
  model: string | null;
  costUsd: number | null;
  createdAt: string;
  tasks: AiTask[];
};

export type AiBriefingListItem = Pick<AiBriefing, 'id' | 'day' | 'headline' | 'pagePostStatus' | 'createdAt' | 'costUsd'>;

// AI actions (/api/ai/actions): the AI proposes, the Super Admin approves, the backend executes once.

export type AiActionType = 'RECORD_AD_SPEND' | 'ADS_SET_BUDGET' | 'ADS_SET_STATUS' | 'CREATE_DISCOUNT';
export type AiActionStatus = 'PROPOSED' | 'EXECUTING' | 'EXECUTED' | 'FAILED' | 'REJECTED' | 'EXPIRED' | 'REVERTED';
export type AiActionRisk = 'LOW' | 'MEDIUM' | 'HIGH';

/** One row of "what will change" on an action card, worked out by the backend. */
export type AiPreviewLine = { label: string; before?: string; after?: string; note?: string };

export type AiAction = {
  id: string;
  key: string;
  type: AiActionType;
  source: string;
  day: string;
  title: string;
  why: string | null;
  expect: string | null;
  payload: Record<string, unknown>;
  preview: { lines?: AiPreviewLine[]; problems?: string[] } | null;
  risk: AiActionRisk;
  status: AiActionStatus;
  expiresAt: string;
  dryRunAt: string | null;
  decidedByName: string | null;
  decidedAt: string | null;
  executedAt: string | null;
  result: Record<string, unknown> | null;
  error: string | null;
  undo: Record<string, unknown> | null;
  revertedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AiActionLogEntry = {
  id: string;
  actionId: string | null;
  at: string;
  event: string;
  actor: string;
  actorName: string | null;
  detail: unknown;
  action: { title: string; type: AiActionType; status: AiActionStatus } | null;
};

export type AiActionSettings = {
  actionsEnabled: boolean;
  dryRun: boolean;
  usdBdtRate: number;
  metaVatPercent: number;
  adsCeilingUsd: number;
  adsMaxStepPercent: number;
  adsMinDaysBetweenIncreases: number;
  discountMaxPercent: number;
  discountMaxFixedTaka: number;
  discountMaxDays: number;
  maxExecutionsPerDay: number;
  proposalHours: number;
};

export type AiActionSettingsView = { settings: AiActionSettings; serverOff: boolean; adsReady: boolean };
export type AiExecuteResult = { action: AiAction; dryRun: boolean };

// The watchdog: a check every 2 hours (11:00 to 23:00 Dhaka) and the alerts it keeps open until they clear.
export type AiAlertSeverity = 'INFO' | 'WARN' | 'CRITICAL';
export type AiAlertStatus = 'OPEN' | 'ACKED' | 'CLEARED';

export type AiAlert = {
  id: string;
  key: string;
  code: string;
  severity: AiAlertSeverity;
  title: string;
  detail: string | null;
  status: AiAlertStatus;
  firstSeenAt: string;
  lastSeenAt: string;
  seenCount: number;
  ackedByName: string | null;
  ackedAt: string | null;
  clearedAt: string | null;
};

export type AiPulseCheck = {
  id: string;
  at: string;
  day: string;
  figures: Record<string, string | number | null>;
  note: string | null;
  model: string | null;
  costUsd: number | null;
  problems: string[] | null;
  alertCount: number;
};

export type AiPulseView = { latest: AiPulseCheck | null; alerts: AiAlert[]; cleared: AiAlert[] };

// ---------------------------------------------------------------- growth lists (stage 3)

export type GrowthKind = 'CALL' | 'REFILL' | 'RESTOCK' | 'BUNDLE';
export type GrowthFollow = { outcome: string; note: string | null; at: string; byName: string | null; hideUntil: string | null; tries: number };

export type GrowthSettings = {
  refillMinDays: number;
  refillMaxDays: number;
  coverDays: number;
  leadDays: number;
  bundlePercent: number;
  refillCode: string;
  confirmMessage: string;
  refillMessage: string;
};

export type GrowthCallGroup = 'FRESH' | 'OLDER' | 'STALE';
export type GrowthCall = {
  id: string;
  invoice: string;
  orderTime: string;
  days: number;
  group: GrowthCallGroup;
  status: string;
  isPaid: boolean;
  method: string | null;
  amount: number;
  name: string | null;
  phone: string | null;
  whatsapp: string | null;
  area: string | null;
  address: string | null;
  customerNote: string | null;
  items: string[];
  last: GrowthFollow | null;
};

export type GrowthRefill = {
  ref: string;
  name: string | null;
  phone: string;
  whatsapp: string;
  lastAt: string;
  days: number;
  orders: number;
  spent: number;
  products: string[];
  last: GrowthFollow | null;
};

export type GrowthRestock = {
  id: string;
  name: string;
  supplier: string | null;
  stock: number;
  used30: number;
  unit?: string;
  perDay: number;
  daysLeft: number | null;
  suggest: number | null;
  level: 'FIX' | 'NOW' | 'SOON';
  last: GrowthFollow | null;
};

export type GrowthBundlePart = { productId: string; name: string; slug: string; image: string; variantId: string; size: number; unit: string; price: number };
export type GrowthBundle = {
  ref: string;
  reason: 'TOGETHER' | 'SAME_BUYER' | 'MOVE_SLOW';
  count: number;
  parts: GrowthBundlePart[];
  full: number;
  price: number;
  saving: number;
  aboveCost: boolean | null;
  cost?: number | null; // Super Admin only
  margin?: number | null; // Super Admin only
  last: GrowthFollow | null;
};

export type GrowthView = {
  generatedAt: string;
  settings: GrowthSettings;
  calls: { rows: GrowthCall[]; counts: Record<GrowthCallGroup, number> };
  refills: { rows: GrowthRefill[]; total: number };
  restock: { coverDays: number; leadDays: number; rows: GrowthRestock[]; supplierText: string };
  bundles: { percent: number; rows: GrowthBundle[] };
};

// ---------------------------------------------------------------- AI chat (Phase 3 stage 4, Super Admin only)

export type AiChatCard = { id: string; title: string; status: AiActionStatus; risk: string };
export type AiChatMessage = {
  id: string;
  role: 'USER' | 'ASSISTANT';
  text: string;
  tools: string[];
  costUsd: number | null;
  at: string;
  cards: AiChatCard[];
};
export type AiChatSummary = { id: string; title: string; updatedAt: string; costUsd: number };
export type AiChatUsage = { day: string; spentUsd: number; capUsd: number; answers: number; maxAnswers: number; model: string; off: boolean; ready: boolean };
export type AiChatList = { chats: AiChatSummary[]; usage: AiChatUsage };
export type AiChatView = { chat: { id: string; title: string; costUsd: number; updatedAt: string }; messages: AiChatMessage[] };
export type AiChatSent = { chat: { id: string; title: string }; messages: AiChatMessage[]; usage: AiChatUsage };

// ---- AI inbox (Phase 3 stage 5): Messenger and Instagram chats

export type InboxPlatform = 'messenger' | 'instagram';
export type InboxState = 'WAITING' | 'MISSED' | 'ANSWERED';
export type InboxItem = {
  id: string;
  platform: InboxPlatform;
  customer: string;
  lastAt: string;
  lastFromCustomer: boolean;
  preview: string;
  waitingMinutes: number | null;
  /** Minutes left in Meta's 24-hour reply window (0 = closed, null = unknown). */
  windowLeftMinutes: number | null;
  state: InboxState;
  unread: number | null;
  tags: string[];
};
export type InboxSettings = { sendEnabled: boolean; facts: string };
export type InboxUsage = { spentUsd: number; capUsd: number; drafts: number; maxDrafts: number; ready: boolean };
export type InboxView = {
  items: InboxItem[];
  counts: { waiting: number; waitingOverAnHour: number; closingSoon: number; missed: number };
  errors: string[];
  readAt: string;
  pageId: string;
  settings: InboxSettings;
  canSend: boolean;
  usage: InboxUsage;
};
export type InboxMessage = { id: string; at: string; fromCustomer: boolean; text: string; attachments: string[] };
export type InboxDraft = { id: string; text: string; note: string | null; lastMessageId: string | null; at: string; costUsd: number; stale: boolean };
export type InboxReplyRow = { id: string; text: string; status: 'SENDING' | 'SENT' | 'FAILED'; error?: string | null; byName: string | null; at: string };
export type InboxThread = {
  id: string;
  platform: InboxPlatform;
  customer: string;
  state: InboxState;
  windowLeftMinutes: number | null;
  tags: string[];
  /** Oldest first. */
  messages: InboxMessage[];
  draft: InboxDraft | null;
  replies: InboxReplyRow[];
  canSend: boolean;
};
