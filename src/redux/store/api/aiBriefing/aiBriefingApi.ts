import { baseApi } from '../baseApi';
import type { ApiEnvelope } from '@/types/api.types';
import type {
  AiAction,
  AiActionLogEntry,
  AiActionSettings,
  AiActionSettingsView,
  AiAlert,
  AiBriefing,
  AiBriefingListItem,
  AiChatList,
  AiChatSent,
  AiChatView,
  AiExecuteResult,
  AiPulseView,
  AiTask,
  AiTaskStatus,
  Competitor,
  CompetitorInput,
  GrowthKind,
  GrowthSettings,
  GrowthView,
  InboxDraft,
  InboxPlatform,
  InboxSettings,
  InboxThread,
  InboxUsage,
  InboxView,
  RadarListItem,
  RadarReport,
  WeeklyListItem,
  WeeklyMoveStatus,
  WeeklyReport,
} from '@/types/aiBriefing.types';

// An executed action can add an expense, change a discount or the finance figures.
const CHANGED = ['AiAction', 'Expenses', 'Discount', 'Finance'] as const;

export const aiBriefingApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getAiBriefings: builder.query<AiBriefingListItem[], number | void>({
      query: (limit) => `/ai/briefings?limit=${limit ?? 14}`,
      transformResponse: (res: ApiEnvelope<AiBriefingListItem[]>) => res.data,
      providesTags: ['AiBriefing'],
    }),
    getAiBriefing: builder.query<AiBriefing, string>({
      query: (day) => `/ai/briefings/${day}`,
      transformResponse: (res: ApiEnvelope<AiBriefing>) => res.data,
      providesTags: ['AiBriefing'],
    }),
    updateAiTask: builder.mutation<AiTask, { id: string; status: AiTaskStatus; note?: string }>({
      query: ({ id, ...body }) => ({ url: `/ai/tasks/${id}`, method: 'PATCH', body }),
      transformResponse: (res: ApiEnvelope<AiTask>) => res.data,
      invalidatesTags: ['AiBriefing'],
    }),
    editAiPagePost: builder.mutation<AiBriefing, { id: string; caption: string }>({
      query: ({ id, caption }) => ({ url: `/ai/briefings/${id}/page-post`, method: 'PATCH', body: { caption } }),
      transformResponse: (res: ApiEnvelope<AiBriefing>) => res.data,
      invalidatesTags: ['AiBriefing'],
    }),
    skipAiPagePost: builder.mutation<AiBriefing, string>({
      query: (id) => ({ url: `/ai/briefings/${id}/page-post/skip`, method: 'POST' }),
      transformResponse: (res: ApiEnvelope<AiBriefing>) => res.data,
      invalidatesTags: ['AiBriefing'],
    }),
    publishAiPagePost: builder.mutation<AiBriefing, string>({
      query: (id) => ({ url: `/ai/briefings/${id}/page-post/publish`, method: 'POST' }),
      transformResponse: (res: ApiEnvelope<AiBriefing>) => res.data,
      invalidatesTags: ['AiBriefing'],
    }),
    getAiActions: builder.query<AiAction[], 'open' | 'history'>({
      query: (scope) => `/ai/actions?scope=${scope}&limit=${scope === 'open' ? 50 : 30}`,
      transformResponse: (res: ApiEnvelope<AiAction[]>) => res.data,
      providesTags: ['AiAction'],
    }),
    getAiActionLog: builder.query<AiActionLogEntry[], number | void>({
      query: (limit) => `/ai/actions/log?limit=${limit ?? 50}`,
      transformResponse: (res: ApiEnvelope<AiActionLogEntry[]>) => res.data,
      providesTags: ['AiAction'],
    }),
    getAiActionSettings: builder.query<AiActionSettingsView, void>({
      query: () => '/ai/actions/settings',
      transformResponse: (res: ApiEnvelope<AiActionSettingsView>) => res.data,
      providesTags: ['AiAction'],
    }),
    saveAiActionSettings: builder.mutation<AiActionSettingsView, Partial<AiActionSettings>>({
      query: (body) => ({ url: '/ai/actions/settings', method: 'PATCH', body }),
      transformResponse: (res: ApiEnvelope<AiActionSettingsView>) => res.data,
      invalidatesTags: ['AiAction'],
    }),
    refreshAiAction: builder.mutation<AiAction, string>({
      query: (id) => ({ url: `/ai/actions/${id}/refresh`, method: 'POST' }),
      transformResponse: (res: ApiEnvelope<AiAction>) => res.data,
      invalidatesTags: ['AiAction'],
    }),
    executeAiAction: builder.mutation<AiExecuteResult, string>({
      query: (id) => ({ url: `/ai/actions/${id}/execute`, method: 'POST' }),
      transformResponse: (res: ApiEnvelope<AiExecuteResult>) => res.data,
      // a refused or failed execution is logged and the card shows why, so refetch either way
      invalidatesTags: [...CHANGED],
    }),
    rejectAiAction: builder.mutation<AiAction, { id: string; note?: string }>({
      query: ({ id, note }) => ({ url: `/ai/actions/${id}/reject`, method: 'POST', body: { note } }),
      transformResponse: (res: ApiEnvelope<AiAction>) => res.data,
      invalidatesTags: ['AiAction'],
    }),
    getAiPulse: builder.query<AiPulseView, void>({
      query: () => '/ai/pulse',
      transformResponse: (res: ApiEnvelope<AiPulseView>) => res.data,
      providesTags: ['AiPulse'],
    }),
    ackAiAlert: builder.mutation<AiAlert, string>({
      query: (id) => ({ url: `/ai/alerts/${id}/ack`, method: 'POST' }),
      transformResponse: (res: ApiEnvelope<AiAlert>) => res.data,
      invalidatesTags: ['AiPulse'],
    }),
    // Growth lists. They are worked out from orders and stock, so booking or cancelling an order refreshes them too.
    getAiGrowth: builder.query<GrowthView, void>({
      query: () => '/ai/growth',
      transformResponse: (res: ApiEnvelope<GrowthView>) => res.data,
      providesTags: ['AiGrowth', 'Order'],
    }),
    addGrowthFollowUp: builder.mutation<unknown, { kind: GrowthKind; ref: string; outcome: string; note?: string }>({
      query: (body) => ({ url: '/ai/growth/follow-ups', method: 'POST', body }),
      invalidatesTags: ['AiGrowth'],
    }),
    saveGrowthSettings: builder.mutation<GrowthSettings, Partial<GrowthSettings>>({
      query: (body) => ({ url: '/ai/growth/settings', method: 'PATCH', body }),
      transformResponse: (res: ApiEnvelope<GrowthSettings>) => res.data,
      invalidatesTags: ['AiGrowth'],
    }),
    getAiChats: builder.query<AiChatList, void>({
      query: () => '/ai/chats',
      transformResponse: (res: ApiEnvelope<AiChatList>) => res.data,
      providesTags: ['AiChat'],
    }),
    getAiChat: builder.query<AiChatView, string>({
      query: (id) => `/ai/chats/${id}`,
      transformResponse: (res: ApiEnvelope<AiChatView>) => res.data,
      providesTags: ['AiChat', 'AiAction'],
    }),
    // An answer may propose action cards, so the actions list refreshes too.
    sendAiChat: builder.mutation<AiChatSent, { chatId?: string; text: string }>({
      query: (body) => ({ url: '/ai/chats/messages', method: 'POST', body }),
      transformResponse: (res: ApiEnvelope<AiChatSent>) => res.data,
      invalidatesTags: ['AiChat', 'AiAction'],
    }),
    // AI inbox (stage 5). Reading the queue asks Meta; `fresh` skips the server's 45-second copy.
    getAiInbox: builder.query<InboxView, { fresh?: boolean } | void>({
      query: (arg) => `/ai/inbox${arg && arg.fresh ? '?fresh=1' : ''}`,
      transformResponse: (res: ApiEnvelope<InboxView>) => res.data,
      providesTags: ['AiInbox'],
    }),
    getAiInboxThread: builder.query<InboxThread, { id: string; platform: InboxPlatform }>({
      query: ({ id, platform }) => `/ai/inbox/${encodeURIComponent(id)}?platform=${platform}`,
      transformResponse: (res: ApiEnvelope<InboxThread>) => res.data,
      providesTags: ['AiInbox'],
    }),
    // A new draft is put into the open chat without asking Meta again.
    draftAiInboxReply: builder.mutation<{ draft: InboxDraft; usage: InboxUsage }, { id: string; platform: InboxPlatform }>({
      query: ({ id, platform }) => ({ url: `/ai/inbox/${encodeURIComponent(id)}/draft`, method: 'POST', body: { platform } }),
      transformResponse: (res: ApiEnvelope<{ draft: InboxDraft; usage: InboxUsage }>) => res.data,
      async onQueryStarted({ id, platform }, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(
            aiBriefingApi.util.updateQueryData('getAiInboxThread', { id, platform }, (t) => {
              t.draft = data.draft;
            }),
          );
          dispatch(
            aiBriefingApi.util.updateQueryData('getAiInbox', undefined, (v) => {
              v.usage = data.usage;
            }),
          );
        } catch {
          // the page shows the error
        }
      },
    }),
    sendAiInboxReply: builder.mutation<unknown, { id: string; platform: InboxPlatform; text: string; draftId?: string }>({
      query: ({ id, ...body }) => ({ url: `/ai/inbox/${encodeURIComponent(id)}/reply`, method: 'POST', body }),
      invalidatesTags: ['AiInbox'],
    }),
    saveAiInboxSettings: builder.mutation<InboxSettings, Partial<InboxSettings>>({
      query: (body) => ({ url: '/ai/inbox/settings', method: 'PATCH', body }),
      transformResponse: (res: ApiEnvelope<InboxSettings>) => res.data,
      invalidatesTags: ['AiInbox'],
    }),
    // Weekly boardroom (stage 6, Super Admin). `weekEnd` is a Friday, or "latest". Its moves' cards are action cards.
    getAiWeeklyList: builder.query<WeeklyListItem[], number | void>({
      query: (limit) => `/ai/weekly?limit=${limit ?? 12}`,
      transformResponse: (res: ApiEnvelope<WeeklyListItem[]>) => res.data,
      providesTags: ['AiWeekly'],
    }),
    getAiWeekly: builder.query<WeeklyReport, string>({
      query: (weekEnd) => `/ai/weekly/${weekEnd}`,
      transformResponse: (res: ApiEnvelope<WeeklyReport>) => res.data,
      providesTags: ['AiWeekly', 'AiAction'],
    }),
    updateAiWeeklyMove: builder.mutation<WeeklyReport, { id: string; index: number; status: WeeklyMoveStatus; note?: string }>({
      query: ({ id, index, ...body }) => ({ url: `/ai/weekly/${id}/moves/${index}`, method: 'PATCH', body }),
      transformResponse: (res: ApiEnvelope<WeeklyReport>) => res.data,
      invalidatesTags: ['AiWeekly'],
    }),
    // Competitor radar (stage 7). Reading: admins. The shop list and ticking off moves: the Super Admin.
    getAiCompetitors: builder.query<Competitor[], void>({
      query: () => '/ai/competitors',
      transformResponse: (res: ApiEnvelope<Competitor[]>) => res.data,
      providesTags: ['AiRadar'],
    }),
    addAiCompetitor: builder.mutation<Competitor, CompetitorInput>({
      query: (body) => ({ url: '/ai/competitors', method: 'POST', body }),
      transformResponse: (res: ApiEnvelope<Competitor>) => res.data,
      invalidatesTags: ['AiRadar'],
    }),
    updateAiCompetitor: builder.mutation<Competitor, { id: string } & CompetitorInput>({
      query: ({ id, ...body }) => ({ url: `/ai/competitors/${id}`, method: 'PATCH', body }),
      transformResponse: (res: ApiEnvelope<Competitor>) => res.data,
      invalidatesTags: ['AiRadar'],
    }),
    removeAiCompetitor: builder.mutation<{ id: string; deleted: boolean }, string>({
      query: (id) => ({ url: `/ai/competitors/${id}`, method: 'DELETE' }),
      transformResponse: (res: ApiEnvelope<{ id: string; deleted: boolean }>) => res.data,
      invalidatesTags: ['AiRadar'],
    }),
    getAiRadarList: builder.query<RadarListItem[], number | void>({
      query: (limit) => `/ai/radar?limit=${limit ?? 14}`,
      transformResponse: (res: ApiEnvelope<RadarListItem[]>) => res.data,
      providesTags: ['AiRadar'],
    }),
    // `day` is a date (YYYY-MM-DD) or "latest"
    getAiRadar: builder.query<RadarReport, string>({
      query: (day) => `/ai/radar/${day}`,
      transformResponse: (res: ApiEnvelope<RadarReport>) => res.data,
      providesTags: ['AiRadar'],
    }),
    updateAiRadarMove: builder.mutation<RadarReport, { id: string; index: number; status: WeeklyMoveStatus; note?: string }>({
      query: ({ id, index, ...body }) => ({ url: `/ai/radar/${id}/moves/${index}`, method: 'PATCH', body }),
      transformResponse: (res: ApiEnvelope<RadarReport>) => res.data,
      invalidatesTags: ['AiRadar'],
    }),
    revertAiAction: builder.mutation<AiAction, string>({
      query: (id) => ({ url: `/ai/actions/${id}/revert`, method: 'POST' }),
      transformResponse: (res: ApiEnvelope<AiAction>) => res.data,
      invalidatesTags: [...CHANGED],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetAiBriefingsQuery,
  useGetAiBriefingQuery,
  useUpdateAiTaskMutation,
  useEditAiPagePostMutation,
  useSkipAiPagePostMutation,
  usePublishAiPagePostMutation,
  useGetAiActionsQuery,
  useGetAiActionLogQuery,
  useGetAiActionSettingsQuery,
  useSaveAiActionSettingsMutation,
  useRefreshAiActionMutation,
  useExecuteAiActionMutation,
  useRejectAiActionMutation,
  useRevertAiActionMutation,
  useGetAiPulseQuery,
  useAckAiAlertMutation,
  useGetAiGrowthQuery,
  useAddGrowthFollowUpMutation,
  useSaveGrowthSettingsMutation,
  useGetAiChatsQuery,
  useGetAiChatQuery,
  useSendAiChatMutation,
  useGetAiInboxQuery,
  useLazyGetAiInboxQuery,
  useGetAiInboxThreadQuery,
  useDraftAiInboxReplyMutation,
  useSendAiInboxReplyMutation,
  useSaveAiInboxSettingsMutation,
  useGetAiWeeklyListQuery,
  useGetAiWeeklyQuery,
  useUpdateAiWeeklyMoveMutation,
  useGetAiCompetitorsQuery,
  useAddAiCompetitorMutation,
  useUpdateAiCompetitorMutation,
  useRemoveAiCompetitorMutation,
  useGetAiRadarListQuery,
  useGetAiRadarQuery,
  useUpdateAiRadarMoveMutation,
} = aiBriefingApi;
