import { baseApi } from '../baseApi';
import type { ApiEnvelope } from '@/types/api.types';
import type {
  AudienceFilter, AudiencePreview, Campaign, CampaignInput, Channel, MessageLog, MessageTemplate, MessagingSettings, OptOut,
  OrderMessages, OutboxSummary, Rendered, TemplateFields,
} from '@/types/messages.types';

type Page<T> = { meta: { page: number; limit: number; total: number; totalPage: number }; data: T[] };
export type OutboxQuery = { status?: string; channel?: string; event?: string; q?: string; page?: number; limit?: number; campaignId?: string; orderId?: string };

const data = <T,>(res: ApiEnvelope<T>) => res.data;

export const messagesApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    getMessageSettings: b.query<{ settings: MessagingSettings; summary: OutboxSummary }, void>({
      query: () => '/messages/settings',
      transformResponse: data,
      providesTags: ['Messages'],
    }),
    saveMessageSettings: b.mutation<MessagingSettings, Partial<MessagingSettings>>({
      query: (body) => ({ url: '/messages/settings', method: 'PATCH', body }),
      transformResponse: data,
      invalidatesTags: ['Messages'],
    }),
    getMessageTemplates: b.query<MessageTemplate[], void>({
      query: () => '/messages/templates',
      transformResponse: data,
      providesTags: ['Messages'],
    }),
    saveMessageTemplate: b.mutation<MessageTemplate, { key: string; body: Partial<TemplateFields> }>({
      query: ({ key, body }) => ({ url: `/messages/templates/${key}`, method: 'PUT', body }),
      transformResponse: data,
      invalidatesTags: ['Messages'],
    }),
    resetMessageTemplate: b.mutation<MessageTemplate, string>({
      query: (key) => ({ url: `/messages/templates/${key}`, method: 'DELETE' }),
      transformResponse: data,
      invalidatesTags: ['Messages'],
    }),
    previewMessageTemplate: b.mutation<Rendered, { key: string; draft?: Partial<TemplateFields>; settings?: Partial<MessagingSettings> }>({
      query: ({ key, ...body }) => ({ url: `/messages/templates/${key}/preview`, method: 'POST', body }),
      transformResponse: data,
    }),
    sendTestMessage: b.mutation<{ sent: boolean; channel: Channel; to: string; text?: string }, { key: string; to: string }>({
      query: ({ key, to }) => ({ url: `/messages/templates/${key}/test`, method: 'POST', body: { to } }),
      transformResponse: data,
      invalidatesTags: ['Messages'],
    }),
    getOutbox: b.query<Page<MessageLog>, OutboxQuery>({
      query: (params) => ({ url: '/messages/outbox', params }),
      transformResponse: data,
      providesTags: ['Messages'],
    }),
    getOutboxMessage: b.query<MessageLog, string>({
      query: (id) => `/messages/outbox/${id}`,
      transformResponse: data,
    }),
    markOutboxMessage: b.mutation<MessageLog, { id: string; action: 'done' | 'skip' | 'retry' }>({
      query: ({ id, action }) => ({ url: `/messages/outbox/${id}/${action}`, method: 'POST' }),
      transformResponse: data,
      invalidatesTags: ['Messages'],
    }),
    runOutbox: b.mutation<{ sent: number; busy: boolean }, void>({
      query: () => ({ url: '/messages/outbox/run', method: 'POST' }),
      transformResponse: data,
      invalidatesTags: ['Messages'],
    }),
    getOrderMessages: b.query<OrderMessages, string>({
      query: (orderId) => `/messages/orders/${orderId}`,
      transformResponse: data,
      providesTags: ['Messages'],
    }),
    sendOrderMessage: b.mutation<MessageLog, { orderId: string; channel: Channel; templateKey?: string; text?: string; subject?: string }>({
      query: ({ orderId, ...body }) => ({ url: `/messages/orders/${orderId}/send`, method: 'POST', body }),
      transformResponse: data,
      invalidatesTags: ['Messages'],
    }),
    getCampaigns: b.query<Campaign[], void>({
      query: () => '/messages/campaigns',
      transformResponse: data,
      providesTags: ['Messages'],
    }),
    previewAudience: b.mutation<AudiencePreview, { channel: Channel; audience: AudienceFilter }>({
      query: (body) => ({ url: '/messages/campaigns/audience', method: 'POST', body }),
      transformResponse: data,
    }),
    previewCampaign: b.mutation<Rendered, Partial<CampaignInput>>({
      query: (body) => ({ url: '/messages/campaigns/preview', method: 'POST', body }),
      transformResponse: data,
    }),
    saveCampaign: b.mutation<Campaign, { id?: string; body: Partial<CampaignInput> }>({
      query: ({ id, body }) => (id ? { url: `/messages/campaigns/${id}`, method: 'PATCH', body } : { url: '/messages/campaigns', method: 'POST', body }),
      transformResponse: data,
      invalidatesTags: ['Messages'],
    }),
    startCampaign: b.mutation<Campaign, { id: string; scheduledAt?: string | null }>({
      query: ({ id, scheduledAt }) => ({ url: `/messages/campaigns/${id}/start`, method: 'POST', body: { scheduledAt } }),
      transformResponse: data,
      invalidatesTags: ['Messages'],
    }),
    cancelCampaign: b.mutation<Campaign, string>({
      query: (id) => ({ url: `/messages/campaigns/${id}/cancel`, method: 'POST' }),
      transformResponse: data,
      invalidatesTags: ['Messages'],
    }),
    getOptOuts: b.query<OptOut[], void>({
      query: () => '/messages/opt-outs',
      transformResponse: data,
      providesTags: ['Messages'],
    }),
    addOptOut: b.mutation<OptOut, string>({
      query: (contact) => ({ url: '/messages/opt-outs', method: 'POST', body: { contact } }),
      transformResponse: data,
      invalidatesTags: ['Messages'],
    }),
    removeOptOut: b.mutation<{ removed: boolean }, string>({
      query: (id) => ({ url: `/messages/opt-outs/${id}`, method: 'DELETE' }),
      transformResponse: data,
      invalidatesTags: ['Messages'],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetMessageSettingsQuery, useSaveMessageSettingsMutation, useGetMessageTemplatesQuery, useSaveMessageTemplateMutation,
  useResetMessageTemplateMutation, usePreviewMessageTemplateMutation, useSendTestMessageMutation, useGetOutboxQuery, useLazyGetOutboxMessageQuery,
  useMarkOutboxMessageMutation, useRunOutboxMutation, useGetOrderMessagesQuery, useSendOrderMessageMutation, useGetCampaignsQuery,
  usePreviewAudienceMutation, usePreviewCampaignMutation, useSaveCampaignMutation, useStartCampaignMutation, useCancelCampaignMutation,
  useGetOptOutsQuery, useAddOptOutMutation, useRemoveOptOutMutation,
} = messagesApi;
