import { baseApi } from '../baseApi';
import type { ApiEnvelope } from '@/types/api.types';
import type { AiBriefing, AiBriefingListItem, AiTask, AiTaskStatus } from '@/types/aiBriefing.types';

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
} = aiBriefingApi;
