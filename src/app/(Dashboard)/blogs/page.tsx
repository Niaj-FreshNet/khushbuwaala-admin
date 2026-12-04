"use client";

import { useUrlParam } from "@/lib/useUrlParam";
import { useState, useMemo, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, Plus, Edit, Trash, Loader2, FileText, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { BLOG_CATEGORIES, useGetAdminBlogsQuery, useUpdateBlogMutation, useDeleteBlogMutation, type BlogData } from "@/redux/store/api/blog/blogApi";
import { useConfirm } from "@/components/admin/ConfirmProvider";
import { MobileCard, MobileCardList } from "@/components/admin/MobileCards";
import Thumb from "@/components/admin/Thumb";
import { apiErrorMessage } from "@/lib/apiError";

const categoryLabel = (id?: string | null) => BLOG_CATEGORIES.find((c) => c.id === id)?.label ?? "No category";

const BlogList = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pageParam = Number(searchParams.get("page")) || 1;

  const [currentPage, setCurrentPage] = useState(pageParam);
  const [searchTerm, setSearchTerm] = useUrlParam<string>("q", "");
  const [togglingId, setTogglingId] = useState<string | null>(null);

  useEffect(() => {
    setCurrentPage(pageParam);
  }, [pageParam]);

  const { data, isLoading, isFetching } = useGetAdminBlogsQuery({ page: currentPage, limit: 10 });
  const [updateBlog] = useUpdateBlogMutation();
  const [deleteBlog] = useDeleteBlogMutation();

  const allBlogs: BlogData[] = useMemo(() => data?.data?.data ?? [], [data]);
  const meta = data?.data?.meta;
  const filteredBlogs = useMemo(
    () => allBlogs.filter((blog) => blog.title.toLowerCase().includes(searchTerm.toLowerCase())),
    [allBlogs, searchTerm],
  );

  const handleEdit = (blog: BlogData) => router.push(`/blogs/${blog.id}/edit`);

  const confirmDialog = useConfirm();
  const handleDelete = async (id: string) => {
    if (!(await confirmDialog({ title: "Delete this article?", description: "It is removed from the website for good.", danger: true }))) return;
    try {
      await deleteBlog(id).unwrap();
      toast.success("Article deleted");
    } catch (err) {
      toast.error(apiErrorMessage(err, "Could not delete the article"));
    }
  };

  // Only the publish flag is sent; everything else stays as saved.
  const handlePublishToggle = async (checked: boolean, blog: BlogData) => {
    setTogglingId(blog.id);
    try {
      await updateBlog({ id: blog.id, data: { isPublish: checked } }).unwrap();
      toast.success(checked ? "Published on the website" : "Moved back to draft");
    } catch (err) {
      toast.error(apiErrorMessage(err, "Could not change the status"));
    } finally {
      setTogglingId(null);
    }
  };

  const handlePageChange = (newPage: number) => {
    setCurrentPage(newPage);
    router.push(`/blogs?page=${newPage}`);
  };

  return (
    <div className="w-full min-h-[calc(100vh-60px)] bg-gray-50/50 px-2 sm:px-4 py-2 flex flex-col text-xs">
      {/* Top Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white px-3 py-2 rounded-xl border border-gray-200/85 shadow-2xs shrink-0 mb-2">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-emerald-50 rounded-lg text-emerald-700 border border-emerald-100">
            <FileText className="w-4 h-4" />
          </div>
          <div>
            <h1 className="text-xs sm:text-sm font-bold text-gray-900 leading-tight">Blog articles</h1>
            <p className="text-[10px] text-gray-500">Write, edit and publish the shop&apos;s articles</p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="relative w-full sm:w-60">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
            <Input
              placeholder="Search by title..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-8 border-gray-300 text-xs h-10 sm:h-7 bg-white focus-visible:ring-emerald-600"
            />
          </div>

          <Button
            size="sm"
            className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1 text-xs h-10 sm:h-7 px-3 shadow-2xs shrink-0"
            onClick={() => router.push('/blogs/add')}
          >
            <Plus className="w-3.5 h-3.5" /> Add New Blog
          </Button>
        </div>
      </div>

      {/* Responsive Blog Table Card */}
      <div className="rounded-xl border border-gray-200/85 bg-white overflow-hidden shadow-2xs">
        {/* Phones: one card per article */}
        <MobileCardList className="p-2" isLoading={isLoading} isEmpty={!isLoading && filteredBlogs.length === 0} emptyText="No articles found.">
          {filteredBlogs.map((blog) => (
            <MobileCard
              key={blog.id}
              leading={
                <Thumb src={blog.imageUrl || '/images/placeholder.webp'} alt="" size={56} className="h-12 w-14 rounded-md border border-gray-200 object-cover" />
              }
              title={blog.title}
              subtitle={`${categoryLabel(blog.category)}${blog.hasBn ? " · Bangla too" : ""} · ${new Date(blog.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`}
              onOpen={() => handleEdit(blog)}
              actions={
                <>
                  <label className="flex h-9 items-center gap-2 text-xs font-semibold text-gray-700">
                    {togglingId === blog.id ? (
                      <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                    ) : (
                      <Switch checked={blog.isPublish} onCheckedChange={(checked) => handlePublishToggle(checked, blog)} className="data-[state=checked]:bg-emerald-600" />
                    )}
                    {blog.isPublish ? 'Published' : 'Draft'}
                  </label>
                  <a href={`https://khushbuwaala.com/blog/${blog.slug || blog.id}`} target="_blank" rel="noopener noreferrer" className="ml-auto inline-flex h-9 w-9 items-center justify-center rounded-md border border-gray-200 text-gray-600" title="Open on website">
                    <ExternalLink className="w-4 h-4" />
                  </a>
                  <Button variant="outline" size="sm" className="h-9 text-xs" onClick={() => handleEdit(blog)}>
                    <Edit className="w-4 h-4 mr-1" /> Edit
                  </Button>
                  <Button variant="outline" size="sm" className="h-9 text-xs text-rose-600 border-rose-200" onClick={() => handleDelete(blog.id)} title="Delete">
                    <Trash className="w-4 h-4" />
                  </Button>
                </>
              }
            />
          ))}
        </MobileCardList>

        <div className="hidden md:block overflow-x-auto w-full">
          <Table>
            <TableHeader className="bg-gray-50/80">
              <TableRow>
                <TableHead className="w-16 sm:w-20 text-[11px] font-bold text-gray-700">Image</TableHead>
                <TableHead className="min-w-[160px] sm:min-w-[200px] text-[11px] font-bold text-gray-700">Title</TableHead>
                <TableHead className="hidden md:table-cell min-w-[220px] text-[11px] font-bold text-gray-700">Excerpt</TableHead>
                <TableHead className="w-20 text-center text-[11px] font-bold text-gray-700">Status</TableHead>
                <TableHead className="hidden sm:table-cell w-24 text-[11px] font-bold text-gray-700">Date</TableHead>
                <TableHead className="w-20 text-right text-[11px] font-bold text-gray-700">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading || isFetching ? (
                <>
                  {[...Array(5)].map((_, i) => (
                    <TableRow key={i}>
                      <TableCell className="py-2.5">
                        <Skeleton className="h-9 w-11 rounded-md" />
                      </TableCell>
                      <TableCell className="py-2.5">
                        <Skeleton className="h-4 w-32 sm:w-48" />
                      </TableCell>
                      <TableCell className="hidden md:table-cell py-2.5">
                        <Skeleton className="h-3 w-56" />
                      </TableCell>
                      <TableCell className="text-center py-2.5">
                        <Skeleton className="h-5 w-8 mx-auto rounded-full" />
                      </TableCell>
                      <TableCell className="hidden sm:table-cell py-2.5">
                        <Skeleton className="h-3 w-16" />
                      </TableCell>
                      <TableCell className="text-right py-2.5">
                        <div className="flex items-center justify-end gap-1">
                          <Skeleton className="h-7 w-7 rounded-md" />
                          <Skeleton className="h-7 w-7 rounded-md" />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </>
              ) : filteredBlogs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-32 text-center text-gray-500 text-xs">
                    No articles found.
                  </TableCell>
                </TableRow>
              ) : (
                filteredBlogs.map((blog) => {
                  const plainExcerpt =
                    blog.content?.replace(/<[^>]*>?/gm, '').trim().slice(0, 80) || '';

                  return (
                    <TableRow key={blog.id} className="hover:bg-gray-50/50 transition-colors">
                      <TableCell className="py-2">
                        <div className="h-9 w-11 relative rounded-md overflow-hidden bg-gray-100 border border-gray-200 shrink-0">
                          <Thumb src={blog.imageUrl || '/images/placeholder.webp'} alt={blog.title} size={56} className="h-full w-full object-cover" />
                        </div>
                      </TableCell>
                      <TableCell className="py-2">
                        <div className="flex items-center gap-1.5">
                          <a
                            href={`https://khushbuwaala.com/blog/${blog.slug || blog.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-semibold text-gray-900 text-xs hover:text-emerald-700 hover:underline line-clamp-1 inline-flex items-center gap-1"
                            title="Open blog in new tab"
                          >
                            {blog.title}
                            <ExternalLink className="w-3 h-3 text-gray-400 shrink-0" />
                          </a>
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell py-2">
                        <p className="text-[11px] text-gray-500 line-clamp-1 leading-relaxed">
                          {categoryLabel(blog.category)}{blog.hasBn ? " · Bangla too" : ""} · {plainExcerpt || "No text yet"}
                        </p>
                      </TableCell>
                      <TableCell className="text-center py-2">
                        <div className="flex items-center justify-center">
                          {togglingId === blog.id ? (
                            <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                          ) : (
                            <Switch
                              checked={blog.isPublish}
                              onCheckedChange={(checked) => handlePublishToggle(checked, blog)}
                              className="data-[state=checked]:bg-emerald-600 scale-90"
                            />
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell text-[11px] text-gray-500 py-2 whitespace-nowrap">
                        {new Date(blog.createdAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </TableCell>
                      <TableCell className="text-right py-2">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-gray-500 hover:text-emerald-700 hover:bg-emerald-50"
                            onClick={() => handleEdit(blog)}
                            title="Edit Article"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-gray-500 hover:text-rose-600 hover:bg-rose-50"
                            onClick={() => handleDelete(blog.id)}
                            title="Delete Article"
                          >
                            <Trash className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Pagination Controls */}
      {meta && meta.total > 0 && (
        <div className="flex flex-col sm:flex-row justify-between items-center gap-2 pt-2 px-1">
          <p className="text-[11px] text-gray-500">
            Showing <span className="font-semibold text-gray-700">{filteredBlogs.length}</span> of{' '}
            <span className="font-semibold text-gray-700">{meta.total}</span> blogs (Page {meta.page} of{' '}
            {meta.totalPage})
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage <= 1 || isFetching}
              onClick={() => handlePageChange(currentPage - 1)}
              className="text-xs h-9 sm:h-7 border-gray-300"
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage >= meta.totalPage || isFetching}
              onClick={() => handlePageChange(currentPage + 1)}
              className="text-xs h-9 sm:h-7 border-gray-300"
            >
              Next
            </Button>
          </div>
        </div>
      )}

    </div>
  );
};

export default BlogList;