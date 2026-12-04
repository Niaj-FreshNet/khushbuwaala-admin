'use client';

import { useParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useGetAdminBlogQuery } from '@/redux/store/api/blog/blogApi';
import { apiErrorMessage } from '@/lib/apiError';
import BlogEditor from '../../_components/BlogEditor';

export default function EditBlogPage() {
  const { id } = useParams<{ id: string }>();
  // Read once: a background refetch must not reset what is being typed.
  const { data, isLoading, error } = useGetAdminBlogQuery(id, { refetchOnMountOrArgChange: true, refetchOnFocus: false });
  if (isLoading) return <div className="flex items-center gap-2 p-6 text-sm text-gray-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading the article…</div>;
  if (error || !data?.data) return <div className="p-6 text-sm text-rose-600">{apiErrorMessage(error, 'Article not found')}</div>;
  return <BlogEditor key={data.data.id} blog={data.data} />;
}
