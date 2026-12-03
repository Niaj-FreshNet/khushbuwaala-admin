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
