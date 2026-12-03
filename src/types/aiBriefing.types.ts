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
