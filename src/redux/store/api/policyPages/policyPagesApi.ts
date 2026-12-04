import { baseApi } from '../baseApi';
import type { ApiEnvelope } from '@/types/api.types';
import type { PolicyPageAdmin, PolicyPageSummary, RestorePolicyArgs, SavePolicyArgs } from '@/types/policyPages.types';

// Policy pages: Admins may read, only the Super Admin may save or restore (the API checks the role).
export const policyPagesApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getPolicyPages: builder.query<PolicyPageSummary[], void>({
      query: () => '/storefront/policy-pages-admin',
      transformResponse: (res: ApiEnvelope<PolicyPageSummary[]>) => res.data,
      providesTags: ['PolicyPage'],
    }),
    getPolicyPage: builder.query<PolicyPageAdmin, string>({
      query: (slug) => `/storefront/policy-pages-admin/${encodeURIComponent(slug)}`,
      transformResponse: (res: ApiEnvelope<PolicyPageAdmin>) => res.data,
      providesTags: (_r, _e, slug) => [{ type: 'PolicyPage', id: slug }],
    }),
    savePolicyPage: builder.mutation<PolicyPageAdmin, SavePolicyArgs>({
      query: ({ slug, lang, content, remove, baseSavedAt }) => ({
        url: `/storefront/policy-pages-admin/${encodeURIComponent(slug)}/${lang}`,
        method: 'PUT',
        body: remove ? { remove: true, baseSavedAt } : { ...content, baseSavedAt },
      }),
      transformResponse: (res: ApiEnvelope<PolicyPageAdmin>) => res.data,
      invalidatesTags: (_r, _e, { slug }) => ['PolicyPage', { type: 'PolicyPage', id: slug }],
    }),
    restorePolicyPage: builder.mutation<PolicyPageAdmin, RestorePolicyArgs>({
      query: ({ slug, lang, savedAt, baseSavedAt }) => ({
        url: `/storefront/policy-pages-admin/${encodeURIComponent(slug)}/${lang}/restore`,
        method: 'POST',
        body: { savedAt, baseSavedAt },
      }),
      transformResponse: (res: ApiEnvelope<PolicyPageAdmin>) => res.data,
      invalidatesTags: (_r, _e, { slug }) => ['PolicyPage', { type: 'PolicyPage', id: slug }],
    }),
  }),
  overrideExisting: false,
});

export const { useGetPolicyPagesQuery, useGetPolicyPageQuery, useSavePolicyPageMutation, useRestorePolicyPageMutation } = policyPagesApi;
