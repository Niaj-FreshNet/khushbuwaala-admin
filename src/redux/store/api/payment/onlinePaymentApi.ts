import { baseApi } from '../baseApi';
import type { ApiEnvelope } from '@/types/api.types';

// "Check payment": asks DGePay now whether a website order's online payment went through, and
// records the answer (paid → the order is marked paid). The backend also does this by itself
// every 10 minutes for payments of the last two days.
export type OnlinePaymentCheck = {
  outcome: 'paid' | 'failed' | 'unclear' | 'error' | 'not_found';
  invoice?: string | null;
  alreadyPaid?: boolean;
  detail?: string;
};

export const onlinePaymentApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    checkOnlinePayment: builder.mutation<ApiEnvelope<OnlinePaymentCheck>, string>({
      query: (orderId) => ({ url: `/checkout/dgepay/verify/${orderId}`, method: 'POST' }),
      invalidatesTags: ['Order'],
    }),
  }),
});

export const { useCheckOnlinePaymentMutation } = onlinePaymentApi;
