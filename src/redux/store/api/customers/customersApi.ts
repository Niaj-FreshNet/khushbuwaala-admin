import { baseApi } from '../baseApi';
import type { ApiEnvelope } from '@/types/api.types';
import type {
  CustomerDetail, CustomerFollowUp, CustomerListQuery, CustomerListResponse, CustomerLookup, CustomerNote, FollowUpRow,
} from '@/types/customer.types';

const data = <T,>(res: ApiEnvelope<T>) => res.data;

export const customersApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    getCustomers: b.query<CustomerListResponse, CustomerListQuery>({
      query: (params) => ({ url: '/customers', params }),
      providesTags: ['Customer'],
    }),
    getCustomer: b.query<CustomerDetail, string>({
      query: (id) => `/customers/${id}`,
      transformResponse: data,
      providesTags: (_r, _e, id) => [{ type: 'Customer', id }],
    }),
    updateCustomer: b.mutation<{ id: string }, { id: string; vip?: boolean; tags?: string[]; birthday?: string | null }>({
      query: ({ id, ...body }) => ({ url: `/customers/${id}`, method: 'PATCH', body }),
      transformResponse: data,
      invalidatesTags: ['Customer'],
    }),
    addCustomerNote: b.mutation<CustomerNote, { id: string; text: string }>({
      query: ({ id, text }) => ({ url: `/customers/${id}/notes`, method: 'POST', body: { text } }),
      transformResponse: data,
      invalidatesTags: ['Customer'],
    }),
    deleteCustomerNote: b.mutation<{ id: string }, string>({
      query: (noteId) => ({ url: `/customers/notes/${noteId}`, method: 'DELETE' }),
      transformResponse: data,
      invalidatesTags: ['Customer'],
    }),
    addFollowUp: b.mutation<CustomerFollowUp, { id: string; dueDate: string; reason: string }>({
      query: ({ id, ...body }) => ({ url: `/customers/${id}/follow-ups`, method: 'POST', body }),
      transformResponse: data,
      invalidatesTags: ['Customer', 'CustomerFollowUp'],
    }),
    updateFollowUp: b.mutation<CustomerFollowUp, { id: string; status: 'DONE' | 'CANCELED' | 'OPEN'; outcome?: string }>({
      query: ({ id, ...body }) => ({ url: `/customers/follow-ups/${id}`, method: 'PATCH', body }),
      transformResponse: data,
      invalidatesTags: ['Customer', 'CustomerFollowUp'],
    }),
    getFollowUps: b.query<{ dueCount: number; data: FollowUpRow[] }, 'due' | 'upcoming' | 'done'>({
      query: (scope) => ({ url: '/customers/follow-ups', params: { scope } }),
      transformResponse: data,
      providesTags: ['CustomerFollowUp'],
    }),
    setCustomerOffers: b.mutation<{ offers: boolean }, { id: string; allow: boolean }>({
      query: ({ id, allow }) => ({ url: `/customers/${id}/offers`, method: 'PUT', body: { allow } }),
      transformResponse: data,
      invalidatesTags: ['Customer', 'Messages'],
    }),
    mergeCustomers: b.mutation<{ id: string }, { id: string; fromId: string }>({
      query: ({ id, fromId }) => ({ url: `/customers/${id}/merge`, method: 'POST', body: { fromId } }),
      transformResponse: data,
      invalidatesTags: ['Customer', 'CustomerFollowUp', 'Order', 'Sales'],
    }),
    lookupCustomer: b.query<CustomerLookup | null, string>({
      query: (phone) => `/customers/lookup/${encodeURIComponent(phone)}`,
      transformResponse: data,
      providesTags: ['Customer'],
    }),
  }),
});

export const {
  useGetCustomersQuery, useLazyGetCustomersQuery, useGetCustomerQuery, useUpdateCustomerMutation, useAddCustomerNoteMutation,
  useDeleteCustomerNoteMutation, useAddFollowUpMutation, useUpdateFollowUpMutation, useGetFollowUpsQuery,
  useSetCustomerOffersMutation, useMergeCustomersMutation, useLazyLookupCustomerQuery,
} = customersApi;
