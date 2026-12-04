// AI Product Studio (backend /api/product-studio): names queued, researched by the AI, checked by staff, created.
import type { Confidence, Flag, Gender, Kind, ScentDecision, Vocab } from './scentReview.types';

export type DraftStatus = 'QUEUED' | 'RESEARCHING' | 'READY' | 'FAILED' | 'CREATED' | 'DISCARDED';
export type ProductType = 'FRAGRANCE' | 'ACCESSORY';

export type StudioSource = { url: string; label: string; what: string; weak: boolean };

/** The AI's research after the backend's checks. */
export type Research = {
  productType: ProductType;
  found: boolean;
  name: string;
  brand: string | null;
  origin: string | null;
  gender: Gender;
  categoryId: string | null;
  categoryName: string | null;
  identity: { kind: Kind; inspiredBy: string | null; maker: string | null };
  decision: Partial<ScentDecision> | null;
  decisionOk: boolean;
  decisionProblems: string[];
  description: string;
  metaTitle: string;
  metaDescription: string;
  tags: string[];
  bnName: string | null;
  aliases: string[];
  summary: string;
  flags: Flag[];
  questions: string[];
  sources: StudioSource[];
  droppedSources: number;
  confidence: Confidence;
  confidenceWhy: string;
};

export type StudioUsage = { spentUsd: number; capUsd: number; researches: number; maxResearches: number; ready: boolean; runner: boolean };

export type DraftRow = {
  id: string;
  name: string;
  hint: string | null;
  status: DraftStatus;
  error: string | null;
  costUsd: number;
  attempts: number;
  productId: string | null;
  reviewId: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  startedAt: string | null;
  batch: string | null;
  source: string | null;
  found: boolean | null;
  confidence: Confidence | null;
  kind: Kind | null;
  inspiredBy: string | null;
  productType: ProductType | null;
  categoryName: string | null;
  flagCount: number;
  wrongCount: number;
  sourceCount: number;
};

export type DraftList = { rows: DraftRow[]; counts: Record<DraftStatus, number>; usage: StudioUsage };

export type Duplicate = { id: string; name: string; slug: string; published: boolean; score: number; why: string };
export type PriceGuideRow = { size: number; unit: string; median: number; low: number; high: number; count: number };
export type StudioCategory = { id: string; name: string; published: boolean };

export type VariantInput = { size: number; unit: 'ML' | 'GM' | 'PCS'; price: number; compareAtPrice?: number | null };

/** What staff fill in before creating (also saved as the draft's edits). */
export type CreateBody = {
  name: string;
  categoryId: string;
  brand: string | null;
  origin: string | null;
  gender: Gender;
  description: string;
  metaTitle: string | null;
  metaDescription: string | null;
  tags: string[];
  supplier: string | null;
  stock: number;
  published: boolean;
  primaryImage: string;
  otherImages: string[];
  variants: VariantInput[];
  decision: ScentDecision | null;
  approveScent: boolean;
  bnName: string | null;
  aliases: string[];
  notDuplicate: boolean;
};

export type DraftDetail = {
  draft: {
    id: string;
    name: string;
    hint: string | null;
    note: string | null;
    categoryId: string | null;
    status: DraftStatus;
    research: Research | null;
    edits: Partial<CreateBody> | null;
    error: string | null;
    model: string | null;
    costUsd: number;
    productId: string | null;
    reviewId: string | null;
    createdBy: string | null;
    history: { at: string; by: string; what: string }[];
    createdAt: string;
    updatedAt: string;
  };
  duplicates: Duplicate[];
  priceGuide: PriceGuideRow[];
  categories: StudioCategory[];
  product: { id: string; name: string; slug: string; published: boolean } | null;
  vocab: Vocab;
};

export type PageImportName = {
  name: string;
  hint: string | null;
  kind: string | null;
  weHave: { id: string; name: string; slug: string; score: number } | null;
  maybe: { id: string; name: string; slug: string; score: number } | null;
  inStudio: boolean;
};
export type PageImport = { url: string; note: string; costUsd: number; names: PageImportName[] };

export type QueueBody = { items: { name: string; hint?: string | null; note?: string | null }[]; categoryId?: string | null; source?: string | null };
export type QueueResult = { added: { id: string; name: string; lookAlikes: string[] }[]; skipped: { name: string; why: string }[] };
export type CreateResult = { productId: string; slug: string; reviewId: string | null; scentApproved: boolean; published: boolean };
