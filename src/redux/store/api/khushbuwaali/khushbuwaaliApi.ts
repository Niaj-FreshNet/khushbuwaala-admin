import { baseApi } from '../baseApi';
import type { ApiEnvelope } from '@/types/api.types';

// Khushbuwaali, the shop's scent guide (AI consultant), and Khushbuwaali at Home (home visits).
// Backend: /api/consultant/admin/* and /api/home-visits/admin*.

const data = <T,>(res: ApiEnvelope<T>) => res.data;

export type GuideSettings = {
  live: boolean;
  name: string;
  /** the name on Bangla pages */
  nameBn: string;
  previewKey: string;
  guestNudgeAfter: number;
  guestDailyMessages: number;
  userDailyMessages: number;
  dailyUsd: number;
  facts: string;
};

export type GuideOverview = {
  settings: GuideSettings;
  model: string;
  ready: boolean;
  usage: { spentUsd: number; answers: number; capUsd: number };
  /** products the guide can suggest, how many are approved, gift sets, and published products it must leave out */
  catalogue: { total: number; verified: number; gifts: number; missing: string[] };
  /** real customers only (no preview): from the first visit to the order */
  last30: {
    visitors: number;
    chats: number;
    quiz: number;
    talked: number;
    opened: number;
    carts: number;
    orders: number;
    orderValue: number;
    boughtPick: number;
    answers: number;
    helpful: number;
    notHelpful: number;
    costUsd: number;
  };
  flagged: { id: string; chatId: string; text: string; feedback: string | null; at: string }[];
  topPicks: { slug: string; name: string; n: number }[];
};

export type GuideChatRow = {
  id: string;
  signedIn: boolean;
  preview: boolean;
  lang: string;
  quiz: boolean;
  picks: string[];
  messages: number;
  costUsd: number;
  page: string | null;
  firstQuestion: string | null;
  /** how many suggested products went into the cart from this chat */
  inCart: number;
  /** how many orders followed this chat */
  orders: number;
  updatedAt: string;
};

export type GuideMessage = {
  id: string;
  role: 'USER' | 'ASSISTANT' | 'NUDGE';
  text: string;
  picks: string[];
  blogs: string[];
  model: string | null;
  costUsd: number | null;
  rating: number | null;
  feedback: string | null;
  at: string;
};

export type HomeSettings = {
  live: boolean;
  name: string;
  nameBn: string;
  regularFee: number;
  fee: number;
  feeNote: string;
  feeNoteBn: string;
  slots: string[];
  daysAhead: number;
  minNoticeHours: number;
  maxPerSlot: number;
  maxTryItems: number;
  offDays: number[];
  areas: string[];
};

export type VisitStatus = 'REQUESTED' | 'CONFIRMED' | 'ON_THE_WAY' | 'DONE' | 'CANCELED' | 'NO_SHOW';

export type HomeVisit = {
  id: string;
  ref: number;
  status: VisitStatus;
  name: string;
  phone: string;
  area: string;
  address: string;
  date: string;
  slot: string;
  tryItems: { productId: string; slug: string; name: string }[];
  surprise: boolean;
  note: string | null;
  lang: string;
  source: string;
  feeRegular: number;
  feeCharged: number;
  feeNote: string | null;
  staffName: string | null;
  orderInvoice: string | null;
  saleAmount: number | null;
  result: 'SOLD' | 'NOT_SOLD' | null;
  adminNote: string | null;
  history: { at: string; by: string; what: string }[];
  createdAt: string;
};

export type HomeVisitList = {
  today: string;
  visits: HomeVisit[];
  counts: Partial<Record<VisitStatus, number>>;
  results: { done: number; sold: number; sales: number; fees: number };
  settings: HomeSettings;
};

export const khushbuwaaliApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    getGuideOverview: b.query<GuideOverview, void>({
      query: () => '/consultant/admin/overview',
      transformResponse: data,
      providesTags: ['Khushbuwaali'],
    }),
    getGuideChats: b.query<{ total: number; page: number; chats: GuideChatRow[] }, { page: number; preview: boolean }>({
      query: ({ page, preview }) => `/consultant/admin/chats?page=${page}&preview=${preview}`,
      transformResponse: data,
      providesTags: ['Khushbuwaali'],
    }),
    getGuideChat: b.query<{ chat: { id: string; quiz: unknown; picks: string[]; lang: string; signedIn: boolean; preview: boolean; costUsd: number; createdAt: string }; messages: GuideMessage[] }, string>({
      query: (id) => `/consultant/admin/chats/${id}`,
      transformResponse: data,
    }),
    saveGuideSettings: b.mutation<GuideSettings, Partial<Omit<GuideSettings, 'previewKey'>>>({
      query: (body) => ({ url: '/consultant/admin/settings', method: 'PATCH', body }),
      transformResponse: data,
      invalidatesTags: ['Khushbuwaali'],
    }),
    newGuidePreviewKey: b.mutation<GuideSettings, void>({
      query: () => ({ url: '/consultant/admin/preview-key', method: 'POST' }),
      transformResponse: data,
      invalidatesTags: ['Khushbuwaali'],
    }),
    getHomeVisits: b.query<HomeVisitList, 'upcoming' | 'past' | 'all'>({
      query: (view) => `/home-visits/admin?view=${view}`,
      transformResponse: data,
      providesTags: ['HomeVisit'],
    }),
    updateHomeVisit: b.mutation<HomeVisit, { id: string } & Partial<{ status: VisitStatus; staffName: string; date: string; slot: string; adminNote: string; feeCharged: number; orderInvoice: string; result: 'SOLD' | 'NOT_SOLD' }>>({
      query: ({ id, ...body }) => ({ url: `/home-visits/admin/${id}`, method: 'PATCH', body }),
      transformResponse: data,
      invalidatesTags: ['HomeVisit'],
    }),
    saveHomeSettings: b.mutation<HomeSettings, Partial<HomeSettings>>({
      query: (body) => ({ url: '/home-visits/admin/settings', method: 'PATCH', body }),
      transformResponse: data,
      invalidatesTags: ['HomeVisit', 'Khushbuwaali'],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetGuideOverviewQuery,
  useGetGuideChatsQuery,
  useGetGuideChatQuery,
  useSaveGuideSettingsMutation,
  useNewGuidePreviewKeyMutation,
  useGetHomeVisitsQuery,
  useUpdateHomeVisitMutation,
  useSaveHomeSettingsMutation,
} = khushbuwaaliApi;
