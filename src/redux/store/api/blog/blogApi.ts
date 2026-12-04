import { baseApi } from '../baseApi';

export type BlogFaq = { question: string; answer: string };

export const BLOG_CATEGORIES = [
    { id: 'GUIDE', label: 'Buying guide' },
    { id: 'ATTAR', label: 'Attar & oud' },
    { id: 'OCCASION', label: 'Occasions' },
    { id: 'INSPIRED', label: 'Inspired by' },
    { id: 'CARE', label: 'Care & how-to' },
] as const;

export interface BlogData {
    id: string;
    title: string;
    content: string;
    imageUrl: string | null;
    isPublish: boolean;
    createdAt: string;
    updatedAt: string;
    publishedAt?: string | null;
    userId: string;
    metaTitle?: string | null;
    metaDescription?: string | null;
    keywords?: string | null;
    slug: string;
    imageAltText?: string | null;
    others?: string | null;
    category?: string | null;
    productSlugs?: string[];
    hasBn?: boolean;
}

/** One post as the admin editor gets it (GET /blog/admin/:id). */
export interface AdminBlog extends BlogData {
    faqs: BlogFaq[];
    bn: {
        title: string | null;
        content: string | null;
        metaTitle: string | null;
        metaDescription: string | null;
        faqs: BlogFaq[];
        updatedAt?: string | null;
        updatedBy?: string | null;
    } | null;
    products: { id: string; name: string; slug: string; primaryImage: string; published: boolean }[];
    url: string;
    previewUrl: string;
}

export interface BanglaBlogDraft {
    title: string;
    content: string;
    metaTitle: string | null;
    metaDescription: string | null;
    faqs: BlogFaq[];
    note: string | null;
}

// GET /blog/get-all-blogs/admin: { success, data: { meta, data: [...] } }
interface BlogResponse {
    success?: boolean;
    data: {
        data: BlogData[];
        meta: { page: number; limit: number; total: number; totalPage: number };
    };
}

export const blogApi = baseApi.injectEndpoints({
    endpoints: (builder) => ({
        addBlog: builder.mutation<{ data: BlogData }, Record<string, unknown>>({
            query: (payload) => ({ url: '/blog/create-blog', method: 'POST', body: payload }),
            invalidatesTags: ['Blog'],
        }),
        getAdminBlogs: builder.query<BlogResponse, { page?: number; limit?: number }>({
            query: ({ page = 1, limit = 10 }) => ({ url: `/blog/get-all-blogs/admin?page=${page}&limit=${limit}`, method: 'GET' }),
            providesTags: ['Blog'],
        }),
        getAdminBlog: builder.query<{ data: AdminBlog }, string>({
            query: (id) => ({ url: `/blog/admin/${id}`, method: 'GET' }),
            providesTags: ['Blog'],
        }),
        updateBlog: builder.mutation<{ data: BlogData }, { id: string; data: Record<string, unknown> }>({
            query: ({ id, data }) => ({ url: `/blog/update-blog/${id}`, method: 'PATCH', body: data }),
            invalidatesTags: ['Blog'],
        }),
        deleteBlog: builder.mutation<void, string>({
            query: (id) => ({ url: `/blog/delete-blog/${id}`, method: 'DELETE' }),
            invalidatesTags: ['Blog'],
        }),
        draftBlogBangla: builder.mutation<{ data: { draft: BanglaBlogDraft; costUsd: number; left: number } }, { id: string; note?: string }>({
            query: ({ id, note }) => ({ url: `/blog/admin/${id}/bangla-draft`, method: 'POST', body: note ? { note } : {} }),
        }),
    }),
    overrideExisting: false,
});

export const {
    useAddBlogMutation,
    useGetAdminBlogsQuery,
    useGetAdminBlogQuery,
    useUpdateBlogMutation,
    useDeleteBlogMutation,
    useDraftBlogBanglaMutation,
} = blogApi;

export default blogApi;
