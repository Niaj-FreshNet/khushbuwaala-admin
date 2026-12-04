import { baseApi } from '../baseApi';
import type { ApiEnvelope } from '@/types/api.types';
import type { ReviewDetail, ReviewList, ReviewStatus, ScentDecision } from '@/types/scentReview.types';

const data = <T,>(res: ApiEnvelope<T>) => res.data;

export const scentReviewApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    getScentReviews: b.query<ReviewList, void>({
      query: () => '/scent-reviews',
      transformResponse: data,
      providesTags: ['ScentReview'],
    }),
    getScentReview: b.query<ReviewDetail, string>({
      query: (id) => `/scent-reviews/${id}`,
      transformResponse: data,
      providesTags: (_r, _e, id) => [{ type: 'ScentReview', id }],
    }),
    updateScentReview: b.mutation<unknown, { id: string; status?: ReviewStatus; ownerNote?: string; draft?: Partial<ScentDecision> | null }>({
      query: ({ id, ...body }) => ({ url: `/scent-reviews/${id}`, method: 'PATCH', body }),
      invalidatesTags: (_r, _e, a) => ['ScentReview', { type: 'ScentReview', id: a.id }],
    }),
    approveScentReview: b.mutation<unknown, { id: string; decision: ScentDecision }>({
      query: ({ id, decision }) => ({ url: `/scent-reviews/${id}/approve`, method: 'POST', body: { decision } }),
      invalidatesTags: (_r, _e, a) => ['ScentReview', { type: 'ScentReview', id: a.id }, 'Product'],
    }),
    undoScentReview: b.mutation<unknown, string>({
      query: (id) => ({ url: `/scent-reviews/${id}/undo`, method: 'POST' }),
      invalidatesTags: (_r, _e, id) => ['ScentReview', { type: 'ScentReview', id }, 'Product'],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetScentReviewsQuery, useGetScentReviewQuery, useUpdateScentReviewMutation, useApproveScentReviewMutation, useUndoScentReviewMutation,
} = scentReviewApi;
