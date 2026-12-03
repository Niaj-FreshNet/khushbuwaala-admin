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

// ---------------------------------------------------------------- Weekly boardroom (Phase 3 stage 6, Super Admin only)

export type WeeklyVerdict = 'WORKED' | 'MIXED' | 'DID_NOT_WORK' | 'TOO_EARLY' | 'NOT_DONE';
export type WeeklyMoveStatus = 'OPEN' | 'DONE' | 'SKIPPED';
export type WeeklySectionKey = 'sales' | 'products' | 'customers' | 'returns' | 'ads' | 'operations';
export type WeeklyAdVerdict = 'TIRED' | 'WATCH' | 'NEW' | 'FRESH';
/** Every figure below is already formatted by the worker ("৳36,000", "$0.125", "10.3%"): shown as given. */
export type WeeklyTile = { label: string; value: string | number; note: string | null; change: string | null; better: 'up' | 'down' | 'neutral' };
export type WeeklyProductRow = {
  name: string;
  kind: 'product' | 'combo';
  units: number;
  sales: string;
  profit: string;
  margin: string | null;
  units_week_before: number | null;
  units_with_no_cost: number;
};
export type WeeklyDistrictRow = { district: string; shipped: number; delivered: number; came_back: number; still_open: number; return_rate: string | null };
export type WeeklyAdWeek = {
  from: string;
  to: string;
  spend: string;
  impressions: number;
  frequency: string | null;
  link_click_rate: string | null;
  cost_per_link_click: string | null;
};
export type WeeklyAd = { ad: string; verdict: WeeklyAdVerdict; reasons: string[]; weeks: WeeklyAdWeek[] };
export type WeeklyActionRow = {
  title: string;
  status: string;
  proposed_by: string;
  proposed_on?: string | null;
  carried_out_on?: string | null;
  undone_on?: string | null;
  expected?: string | null;
  measured?: Record<string, string | number | Record<string, string | null>>;
};
export type WeeklyWork = {
  briefingTasks?: Record<string, number>;
  growthFollowUps?: Record<string, number>;
  pagePosts?: Record<string, number>;
  watchdogAlerts?: { byCheck?: Record<string, number>; bySeverity?: Record<string, number>; critical?: string[] };
  inbox?: { repliesSent?: number; aiDrafts?: number };
};
export type WeeklyFigures = {
  tiles?: WeeklyTile[] | null;
  key?: Record<string, string | number> | null;
  products?: { items_sold: number; top: WeeklyProductRow[]; thinnest_margins: WeeklyProductRow[] } | null;
  districts?: { orders_placed: string; rows: WeeklyDistrictRow[]; all: WeeklyDistrictRow; cancelled_before_shipping: number | null } | null;
  ads?: WeeklyAd[] | null;
  actions?: WeeklyActionRow[] | null;
  work?: WeeklyWork | null;
  problems?: string[] | null;
  unmatchedNumbers?: string[] | null;
};
export type WeeklyMove = {
  title: string;
  why: string;
  metric: string;
  expect: string;
  area: string;
  actionKey: string | null;
  status: WeeklyMoveStatus;
  note: string | null;
  doneAt: string | null;
  doneByName: string | null;
};
export type WeeklyScore = { subject: string; kind: 'ACTION' | 'MOVE'; verdict: WeeklyVerdict; note: string };
export type WeeklyCard = { id: string; key: string; title: string; type: AiActionType; status: AiActionStatus };
export type WeeklyReport = {
  id: string;
  weekStart: string;
  weekEnd: string;
  headline: string;
  summary: string;
  sections: { key: WeeklySectionKey; text: string }[];
  scorecard: WeeklyScore[];
  moves: WeeklyMove[];
  figures: WeeklyFigures;
  model: string | null;
  costUsd: number | null;
  createdAt: string;
  updatedAt: string;
  /** The action cards the moves proposed (looked up by key), for their live status. */
  cards: WeeklyCard[];
};
export type WeeklyListItem = Pick<WeeklyReport, 'id' | 'weekStart' | 'weekEnd' | 'headline' | 'createdAt' | 'costUsd'>;

// ---- Competitor radar (Phase 3 stage 7) ----
// The shops the Super Admin wants watched, and the worker's nightly report. Every figure was worked out by the worker
// from public pages and is shown as given.

export type CompetitorKind = 'RETAIL' | 'WHOLESALE' | 'BOTH';
export type Competitor = {
  id: string;
  name: string;
  kind: CompetitorKind;
  website: string | null;
  instagram: string | null;
  facebookPageId: string | null;
  facebookUrl: string | null;
  notes: string | null;
  notesUpdatedAt: string | null;
  active: boolean;
  createdByName: string | null;
  createdAt: string;
  updatedAt: string;
  /** The Meta Ad Library page of the shop's ads in Bangladesh (opened by a person; the worker never reads it). */
  adLibraryUrl: string;
};
export type CompetitorInput = Partial<Pick<Competitor, 'name' | 'kind' | 'website' | 'instagram' | 'facebookPageId' | 'facebookUrl' | 'notes' | 'active'>>;

export type RadarSourceStatus = 'OK' | 'PARTIAL' | 'BLOCKED' | 'NOT_ALLOWED' | 'BUDGET' | 'ERROR' | 'NOT_SET' | 'NOT_FOUND' | 'LINK' | 'UNAVAILABLE';
export type RadarSource = { status: RadarSourceStatus; via?: string | null; note?: string | null; pages?: number };
export type RadarSite = { products: number; inStock: number; bundles: number; onSale: number; retailSizes: string | null; wholesaleSizes: boolean };
export type RadarIg = {
  username: string | null;
  followers: number | null;
  followersChange: string | null;
  posts: number | null;
  posts7d: number;
  posts30d: number;
  reelsShare30d: string | null;
  avgEngagement30d: string | null;
  offerPosts30d: number;
  pricePosts30d: number;
  scentsMentioned30d: string[];
  topPost7d: { date: string; likes: number | null; comments: number | null; type: string | null; url: string | null } | null;
};
export type RadarShop = {
  id: string | null;
  name: string;
  kind: CompetitorKind | null;
  website: string | null;
  instagram: string | null;
  adLibraryUrl: string | null;
  sources: { website: RadarSource; instagram: RadarSource; ads: RadarSource; facebook: RadarSource };
  site: RadarSite | null;
  ig: RadarIg | null;
  aiNote: string | null;
};
export type RadarChangeKind = 'LAUNCH' | 'PRICE_DOWN' | 'PRICE_UP' | 'OUT_OF_STOCK' | 'BACK_IN_STOCK' | 'REMOVED' | 'IG_SPIKE' | 'IG_OFFER';
export type RadarChange = { competitor: string; kind: RadarChangeKind; text: string; url: string | null; ourScent: string | null };
export type RadarPrice = {
  scent: string;
  slug: string;
  competitor: string;
  theirName: string;
  url: string | null;
  segment: 'retail' | 'wholesale';
  ours: string;
  oursPerUnit: string;
  theirs: string;
  theirsPerUnit: string;
  /** Our price per ml against theirs, e.g. "+16.7%" (we are dearer). */
  difference: string;
  cheaper: 'THEM' | 'US' | 'SAME';
};
export type RadarFacts = {
  generatedAt?: string;
  counts?: { competitors: number; websitesRead: number; instagramRead: number; changes: number; priceChecks: number };
  competitors?: RadarShop[];
  changes?: RadarChange[];
  prices?: RadarPrice[];
  unavailable?: string[];
  problems?: string[];
  unmatchedNumbers?: string[];
};
export type RadarMoveKind = 'AD_HOOK' | 'BUNDLE' | 'CONTENT' | 'STOCK' | 'PRICE' | 'OTHER';
export type RadarMove = {
  title: string;
  why: string;
  steps: string;
  kind: RadarMoveKind;
  competitor: string | null;
  status: WeeklyMoveStatus;
  note: string | null;
  doneAt: string | null;
  doneByName: string | null;
};
export type RadarReport = {
  id: string;
  day: string;
  headline: string;
  summary: string;
  moves: RadarMove[];
  facts: RadarFacts;
  model: string | null;
  costUsd: number | null;
  createdAt: string;
  updatedAt: string;
};
export type RadarListItem = Pick<RadarReport, 'id' | 'day' | 'headline' | 'createdAt' | 'costUsd'>;
