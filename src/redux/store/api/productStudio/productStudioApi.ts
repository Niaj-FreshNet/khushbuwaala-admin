import { baseApi } from '../baseApi';
import type { ApiEnvelope } from '@/types/api.types';
import type { CreateBody, CreateResult, DraftDetail, DraftList, DraftStatus, PageImport, PriceGuideRow, QueueBody, QueueResult } from '@/types/productStudio.types';

const data = <T,>(res: ApiEnvelope<T>) => res.data;

export const productStudioApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    getStudioDrafts: b.query<DraftList, DraftStatus | void>({
      query: (status) => ({ url: '/product-studio', params: status ? { status } : undefined }),
      transformResponse: data,
      providesTags: ['ProductStudio'],
    }),
    getStudioDraft: b.query<DraftDetail, string>({
      query: (id) => `/product-studio/${id}`,
      transformResponse: data,
      providesTags: (_r, _e, id) => [{ type: 'ProductStudio', id }],
    }),
    getStudioPriceGuide: b.query<PriceGuideRow[], string>({
      query: (categoryId) => ({ url: '/product-studio/price-guide', params: { categoryId } }),
      transformResponse: data,
    }),
    queueStudioNames: b.mutation<QueueResult, QueueBody>({
      query: (body) => ({ url: '/product-studio/queue', method: 'POST', body }),
      transformResponse: data,
      invalidatesTags: ['ProductStudio'],
    }),
    importStudioPage: b.mutation<PageImport, { url: string }>({
      query: (body) => ({ url: '/product-studio/import-page', method: 'POST', body }),
      transformResponse: data,
      invalidatesTags: ['ProductStudio'],
    }),
    updateStudioDraft: b.mutation<unknown, { id: string; edits?: Partial<CreateBody> | null; note?: string; hint?: string; action?: 'discard' | 'restore' | 'research' }>({
      query: ({ id, ...body }) => ({ url: `/product-studio/${id}`, method: 'PATCH', body }),
      invalidatesTags: (_r, _e, a) => ['ProductStudio', { type: 'ProductStudio', id: a.id }],
    }),
    createStudioProduct: b.mutation<CreateResult, { id: string; body: CreateBody }>({
      query: ({ id, body }) => ({ url: `/product-studio/${id}/create`, method: 'POST', body }),
      transformResponse: data,
      invalidatesTags: (_r, _e, a) => ['ProductStudio', { type: 'ProductStudio', id: a.id }, 'Product', 'ScentReview'],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetStudioDraftsQuery,
  useGetStudioDraftQuery,
  useLazyGetStudioPriceGuideQuery,
  useQueueStudioNamesMutation,
  useImportStudioPageMutation,
  useUpdateStudioDraftMutation,
  useCreateStudioProductMutation,
} = productStudioApi;
