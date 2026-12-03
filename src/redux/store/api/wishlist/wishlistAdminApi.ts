import { baseApi } from '../baseApi';
import type { ApiEnvelope } from '@/types/api.types';

// Admin: every signed-in customer's wishlist (backend GET /wishlist/admin/all). Guests keep their
// wishlist on their own phone, so the shop cannot see those.
export type AdminWishlistCustomer = {
  customer: { id: string; name: string; email: string; phone: string | null; imageUrl: string | null };
  lastAdded: string;
  items: {
    id: string;
    addedAt: string;
    product: { id: string; name: string; slug: string; primaryImage: string; available: boolean; fromPrice: number | null };
  }[];
};

export type AdminWishlists = { customers: AdminWishlistCustomer[]; totals: { customers: number; items: number } };

export const wishlistAdminApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getAllWishlists: builder.query<ApiEnvelope<AdminWishlists>, { searchTerm?: string } | void>({
      query: (params) => ({ url: '/wishlist/admin/all', params: params ?? undefined }),
      providesTags: ['Wishlist'],
    }),
  }),
});

export const { useGetAllWishlistsQuery } = wishlistAdminApi;
