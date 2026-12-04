// Scent review (backend /api/scent-reviews): research proposals the owner checks and approves one by one.

export type ReviewStatus = 'PENDING' | 'NEEDS_WORK' | 'APPROVED' | 'REJECTED';
export type Confidence = 'HIGH' | 'MEDIUM' | 'LOW';
export type Kind = 'INSPIRED' | 'ARABIAN' | 'LOCAL' | 'NATURAL' | 'BRAND' | 'GIFT' | 'OTHER';
export type Gender = 'MALE' | 'FEMALE' | 'UNISEX';

export type ScentDecision = {
  identity: { kind: Kind; inspiredBy: string | null; maker: string | null };
  family: string;
  accords: { key: string; strength: number }[];
  notes: { top: string[]; middle: string[]; base: string[] };
  character: { sweetness: number; freshness: number; intensity: number };
  seasons: string[];
  time: string;
  occasions: string[];
  gender: Gender;
  performance: { longevity: string; projection: string; sillage: string } | null;
  ownOilMatches: boolean;
};

export type Flag = { level: 'WRONG' | 'UNSURE' | 'CHECK'; text: string };
export type Source = { label: string; url?: string; what?: string };

/** What research proposes: a decision plus how it was found. */
export type Proposal = Partial<ScentDecision> & {
  summary?: string;
  sources?: Source[];
  flags?: Flag[];
  questions?: string[];
  candidates?: { label: string; url?: string; why?: string }[];
  performanceNote?: string;
};

export type ReviewRow = {
  id: string;
  productId: string;
  name: string;
  slug: string | null;
  image: string | null;
  category: string | null;
  published: boolean;
  salesCount: number;
  status: ReviewStatus;
  confidence: Confidence;
  kind: Kind | null;
  inspiredBy: string | null;
  wrongCount: number;
  unsureCount: number;
  questionCount: number;
  hasDraft: boolean;
  hasNote: boolean;
  approvedAt: string | null;
  updatedAt: string;
};

export type ReviewList = { rows: ReviewRow[]; counts: Record<ReviewStatus, number>; total: number };

export type VocabEntry = { en: string; bn: string };
export type Vocab = {
  families: Record<string, VocabEntry>;
  accords: Record<string, VocabEntry & { family: string; search: string[] }>;
  occasions: Record<string, VocabEntry>;
  seasons: Record<string, string>;
  times: Record<string, string>;
  scales: { sweetness: string[]; freshness: string[]; intensity: string[] };
};

export type LiveProduct = {
  id: string;
  name: string;
  slug: string;
  primaryImage: string | null;
  published: boolean;
  salesCount: number;
  gender: string | null;
  brand: string | null;
  description: string;
  tags: string[];
  accords: string[];
  perfumeNotes: { top: string[]; middle: string[]; base: string[] } | null;
  bestFor: string[];
  longevity: string | null;
  projection: string | null;
  sillage: string | null;
  performance: string | null;
  scentProfile: Record<string, unknown> | null;
  supplier: string | null;
  category: { categoryName: string } | null;
};

export type ReviewDetail = {
  review: {
    id: string;
    productId: string;
    status: ReviewStatus;
    confidence: Confidence;
    batch: string | null;
    proposal: Proposal;
    draft: Partial<ScentDecision> | null;
    ownerNote: string | null;
    approvedBy: string | null;
    approvedAt: string | null;
    history: { at: string; by: string; what: string }[];
    updatedAt: string;
  };
  product: LiveProduct | null;
  vocab: Vocab;
};
