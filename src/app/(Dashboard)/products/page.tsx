'use client';

import { useUrlParam } from '@/lib/useUrlParam';
import { useState, useMemo, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import {
  useGetAllProductsAdminQuery,
  useDeleteProductMutation,
  useUpdateProductMutation,
  useQuickUpdateCellMutation,
  useBulkStockVisibilityMutation,
} from '@/redux/store/api/product/productApi';
import { IProductResponse } from '@/types/product.types';
import { MobileCard, MobileCardList, MobileField } from '@/components/admin/MobileCards';
import {
  Search, Plus, Trash2, Calendar, Tag, Layers,
  Star, PackageOpen, Edit, Loader2, CheckCircle2,
  XCircle, DollarSign,
  TableProperties, Sparkles, CheckSquare, Square
} from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Skeleton } from '@/components/ui/skeleton';
import Image from 'next/image';
import debounce from 'lodash/debounce';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import CostingModal from '../finance/_components/CostingModal';
import { useAuth } from '@/redux/store/hooks/useAuth';
import { apiErrorMessage } from '@/lib/apiError';

const ProductList = () => {
  // page, page size and search are kept in the address (refresh or share: same list)
  const [currentPage, setCurrentPage] = useUrlParam<number>('page', 1);
  const [pageSize, setPageSize] = useUrlParam<number>('limit', 20);
  const [query, setQuery] = useUrlParam<string>('q', '');
  const [searchTerm, setSearchTerm] = useState(query);
  const [isSearching, setIsSearching] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // 1. Finance Modal State & Auth Check
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  const [costingModalConfig, setCostingModalConfig] = useState<{
    isOpen: boolean;
    productId: string;
    variantSku: string;
    productName: string;
    variantSize: number;
    variantUnit: string;
  } | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const { data, isLoading, isFetching } = useGetAllProductsAdminQuery(
    { searchTerm: query, page: currentPage, limit: pageSize },
    { refetchOnMountOrArgChange: true }
  );

  const [deleteProduct] = useDeleteProductMutation();
  const [updateProduct] = useUpdateProductMutation();
  const [quickUpdateCell] = useQuickUpdateCellMutation();
  const [bulkStockVisibility, { isLoading: isBulkSaving }] = useBulkStockVisibilityMutation();

  // ticked products stay ticked while turning pages or searching
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const allProducts: IProductResponse[] = useMemo(
    () => data?.data || [],
    [data]
  );
  const meta = data?.meta;

  // ⚡ Keyboard Shortcut: Press '/' to focus search bar
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // one debounced function for the life of the page (setters are stable)
  const debouncedSearch = useMemo(
    () => debounce((value: string) => {
      // ⚡ Clean and normalize search query
      const sanitized = value.replace(/\s+/g, ' ').trim();
      setQuery(sanitized);
      setCurrentPage(1);
      setIsSearching(false);
    }, 350),
    [setQuery, setCurrentPage]
  );

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSearchTerm(value);
    setIsSearching(true);
    debouncedSearch(value);
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      setIsDeleting(true);
      await deleteProduct(deleteId).unwrap();
      toast.success('Product deleted successfully!');
      setSelectedIds((prev) => prev.filter((id) => id !== deleteId));
      setDeleteId(null);
    } catch {
      toast.error('Failed to delete product');
    } finally {
      setIsDeleting(false);
    }
  };

  const handlePublishedChange = async (checked: boolean, productId: string) => {
    try {
      await updateProduct({
        id: productId,
        payload: { published: checked },
      }).unwrap();
    } catch {
      toast.error('Failed to update product status');
    }
  };

  // Off (normal): customers always see the product as available. On: at stock 0 it is a pre-order.
  const handleShowStockChange = async (checked: boolean, productId: string) => {
    try {
      await quickUpdateCell({ entity: 'PRODUCT', id: productId, field: 'showStockPublicly', value: checked }).unwrap();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not change "Show stock to customers"'));
    }
  };

  const toggleSelected = (id: string) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const pageIds = allProducts.map((p) => p.id);
  const isPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
  const togglePage = () =>
    setSelectedIds((prev) => (isPageSelected ? prev.filter((id) => !pageIds.includes(id)) : [...new Set([...prev, ...pageIds])]));

  const handleBulkShowStock = async (show: boolean) => {
    try {
      const res = await bulkStockVisibility({ productIds: selectedIds, showStockPublicly: show }).unwrap();
      toast.success(`"Show stock to customers" is now ${show ? 'on' : 'off'} for ${res.data.updated} product${res.data.updated === 1 ? '' : 's'}.`);
      setSelectedIds([]);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not change the selected products'));
    }
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const showSearchLoader = isSearching || isFetching;

  return (
    <div className={cn('w-full min-h-screen bg-gray-50/40 px-2 sm:px-4 py-2 space-y-2', selectedIds.length > 0 && 'pb-32 sm:pb-20')}>

      {/* 2. Costing Modal Renderer */}
      {costingModalConfig && (
        <CostingModal
          {...costingModalConfig}
          onClose={() => setCostingModalConfig({ ...costingModalConfig, isOpen: false })}
        />
      )}

      {/* Top Header & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white px-3.5 py-2.5 rounded-xl border border-gray-200 shadow-2xs">
        <div>
          <h1 className="text-base font-bold tracking-tight text-gray-900 leading-tight">Product Management</h1>
          <p className="text-xs text-gray-500 mt-0.5">Catalog, pricing, variants, and stock metrics overview</p>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full sm:w-auto">
          {/* Existing Search Bar */}
          <div className="relative w-full sm:w-72">
            {showSearchLoader ? (
              <Loader2 className="absolute left-3 top-1/2 -translate-y-1/2 text-green-700 w-4 h-4 animate-spin" />
            ) : (
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
            )}
            <Input
              ref={searchInputRef}
              placeholder="Search product name... (Press '/' to focus)"
              value={searchTerm}
              onChange={handleSearch}
              className={cn(
                "pl-9 pr-8 h-8 text-xs bg-white transition-colors shadow-2xs",
                searchTerm.trim() ? "border-gray-200 text-gray-900 font-semibold bg-orange-50/20" : "border-gray-300 text-gray-700"
              )}
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setQuery('');
                  setIsSearching(false);
                  setCurrentPage(1);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-700 hover:text-gray-900 text-[10px] font-bold bg-gray-100 hover:bg-gray-200 rounded-full w-4 h-4 flex items-center justify-center"
                title="Clear search"
              >
                ✕
              </button>
            )}
          </div>
          {/* Dedicated Price List Sheet Button */}
          <Button
            variant="outline"
            className="border-emerald-300 bg-emerald-50/70 hover:bg-emerald-100 text-emerald-800 h-8 text-xs px-3 font-bold shrink-0 shadow-2xs gap-1.5"
            onClick={() => router.push('/price-list')}
          >
            <TableProperties className="w-3.5 h-3.5 text-emerald-600" />
            <span>Price Sheet</span>
          </Button>
          <Button
            variant="outline"
            className="border-emerald-300 bg-white hover:bg-emerald-50 text-emerald-800 h-8 text-xs px-3 font-bold shrink-0 shadow-2xs gap-1.5"
            onClick={() => router.push('/products/studio')}
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
            <span>Add with AI</span>
          </Button>
          <Button
            className="bg-green-600 hover:bg-green-800 text-white h-8 text-xs px-3.5 font-semibold shrink-0 shadow-2xs"
            onClick={() => router.push('/products/add')}
          >
            <Plus className="w-4 h-4 mr-1" /> Add Product
          </Button>
        </div>
      </div>

      {/* Table Container */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-2xs overflow-hidden">
        {/* PHONE: cards */}
        <MobileCardList
          className="bg-gray-50/60 p-2"
          isLoading={isLoading || showSearchLoader}
          isEmpty={!(isLoading || showSearchLoader) && allProducts.length === 0}
          emptyText="No products found. Try another search."
        >
          {allProducts.map((product) => {
            const variants = [...(product.variants || [])].sort((a, b) => (Number(a.size) || 0) - (Number(b.size) || 0));
            const live = variants.filter((v) => v.published !== false).length;
            const prices = variants.map((v) => v.price || 0);
            const min = prices.length ? Math.min(...prices) : 0;
            const max = prices.length ? Math.max(...prices) : 0;
            return (
              <MobileCard
                key={product.id}
                selected={selectedIds.includes(product.id)}
                onOpen={() => router.push(`/products/${product.id}`)}
                leading={
                  <div className="flex flex-col items-center gap-1">
                    <div className="relative h-12 w-12 overflow-hidden rounded-lg border border-gray-200 bg-gray-100">
                      <Image src={product.primaryImage || '/placeholder.png'} alt={product.name || 'Product'} fill sizes="48px" className="object-cover" />
                    </div>
                    <button
                      type="button"
                      aria-label={selectedIds.includes(product.id) ? `Unselect ${product.name}` : `Select ${product.name}`}
                      onClick={() => toggleSelected(product.id)}
                      className="flex h-10 w-10 items-center justify-center rounded-md text-gray-400"
                    >
                      {selectedIds.includes(product.id) ? <CheckSquare className="h-5 w-5 text-[#FB923C]" /> : <Square className="h-5 w-5" />}
                    </button>
                  </div>
                }
                title={product.name || 'N/A'}
                subtitle={product.category?.categoryName || 'No category'}
                badge={
                  <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-bold', product.published ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-200 text-gray-700')}>
                    {product.published ? 'LIVE' : 'HIDDEN'}
                  </span>
                }
                actions={
                  <>
                    <label className="flex h-10 w-full items-center justify-between gap-2 rounded-md border border-gray-200 px-3 text-xs font-semibold text-gray-700">
                      Show stock to customers
                      <Switch
                        checked={product.showStockPublicly ?? false}
                        onCheckedChange={(checked) => handleShowStockChange(checked, product.id)}
                        aria-label={`Show stock of ${product.name} to customers`}
                        className="data-[state=checked]:bg-[#4CD964]"
                      />
                    </label>
                    <label className="flex h-10 flex-1 items-center justify-between gap-2 rounded-md border border-gray-200 px-3 text-xs font-semibold text-gray-700">
                      Show in shop
                      <Switch
                        checked={product.published}
                        onCheckedChange={(checked) => handlePublishedChange(checked, product.id)}
                        className="data-[state=checked]:bg-[#4CD964]"
                      />
                    </label>
                    <Button variant="outline" size="sm" className="h-10 text-xs" onClick={() => router.push(`/products/${product.id}`)}>
                      <Edit className="mr-1 h-4 w-4" /> Edit
                    </Button>
                    <Button variant="outline" size="icon" className="h-10 w-10 text-rose-600" aria-label="Delete product" onClick={() => setDeleteId(product.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </>
                }
              >
                <MobileField label="Price">{prices.length ? (min === max ? `৳${min}` : `৳${min} – ৳${max}`) : 'N/A'}</MobileField>
                <MobileField label="Stock">
                  <span className={cn(product.totalStock < 0 && 'text-rose-600 font-bold')}>
                    {product.totalStock ?? 'N/A'} {product.category?.unit || ''}
                  </span>
                </MobileField>
                <MobileField label="Sizes live">{live} of {variants.length}</MobileField>
                <MobileField label="Sold">{product.salesCount ?? 0}</MobileField>
              </MobileCard>
            );
          })}
        </MobileCardList>

        {/* DESKTOP: table */}
        <div className="hidden md:block overflow-x-auto w-full">
          <Table>
            <TableHeader className="bg-gray-50/75 border-b border-gray-200 text-gray-700">
              <TableRow>
                <TableHead className="w-9 py-3">
                  <button type="button" onClick={togglePage} aria-label={isPageSelected ? 'Unselect all products on this page' : 'Select all products on this page'} className="inline-flex items-center text-gray-400 hover:text-gray-900">
                    {isPageSelected ? <CheckSquare className="h-4 w-4 text-[#FB923C]" /> : <Square className="h-4 w-4" />}
                  </button>
                </TableHead>
                <TableHead className="font-bold py-3 text-xs sm:text-sm">Product Details</TableHead>
                <TableHead className="font-bold py-3 text-xs sm:text-sm">Category</TableHead>
                <TableHead className="font-bold py-3 text-xs sm:text-sm">Price Range</TableHead>
                <TableHead className="font-bold py-3 text-xs sm:text-sm">Variants & Stock</TableHead>
                <TableHead className="font-bold py-3 text-xs sm:text-sm whitespace-nowrap" title="Off: customers always see it as available. On: at stock 0 it becomes a pre-order.">Show stock</TableHead>
                <TableHead className="font-bold py-3 text-xs sm:text-sm hidden md:table-cell">Accords</TableHead>
                <TableHead className="font-bold py-3 text-xs sm:text-sm hidden lg:table-cell">Sales / Rating</TableHead>
                <TableHead className="font-bold py-3 text-xs sm:text-sm hidden 2xl:table-cell">Created Date</TableHead>
                <TableHead className="font-bold py-3 text-xs sm:text-sm">Status</TableHead>
                <TableHead className="text-right font-bold pr-4 py-3 text-xs sm:text-sm w-[1%] whitespace-nowrap">Actions</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody className="divide-y divide-gray-100 text-xs sm:text-sm">
              {isLoading || showSearchLoader ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={11} className="py-3">
                      <Skeleton className="w-full h-8 my-0.5 rounded-md" />
                    </TableCell>
                  </TableRow>
                ))
              ) : allProducts.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={11}
                    className="text-center py-10 text-gray-500"
                  >
                    <p className="font-semibold text-sm">No products found.</p>
                    <p className="text-xs text-gray-400 mt-1">Try adjusting your search query.</p>
                  </TableCell>
                </TableRow>
              ) : (
                allProducts.map((product) => {
                  // ⚡ Sort variants by size in ascending order (smallest to largest)
                  const variants = [...(product.variants || [])].sort((a, b) =>
                    (Number(a.size) || 0) - (Number(b.size) || 0)
                  );

                  const publishedVariantsCount = variants.filter((v) => v.published === true || v.published === undefined).length;
                  const prices = variants.map((v) => v.price || 0);
                  const min = prices.length ? Math.min(...prices) : 0;
                  const max = prices.length ? Math.max(...prices) : 0;
                  const accords = product.accords || [];

                  return (
                    <TableRow key={product.id} className="hover:bg-gray-50/85 transition-colors">
                      <TableCell className="align-top py-3">
                        <button type="button" onClick={() => toggleSelected(product.id)} aria-label={selectedIds.includes(product.id) ? `Unselect ${product.name}` : `Select ${product.name}`} className="inline-flex items-center text-gray-400 hover:text-gray-900">
                          {selectedIds.includes(product.id) ? <CheckSquare className="h-4 w-4 text-[#FB923C]" /> : <Square className="h-4 w-4" />}
                        </button>
                      </TableCell>

                      {/* Image & Name */}
                      <TableCell className="align-top py-3 max-w-[220px]">
                        <div className="flex items-center gap-3">
                          <div className="relative w-10 h-10 sm:w-11 sm:h-11 rounded-lg border border-gray-200 bg-gray-100 shrink-0 overflow-hidden shadow-2xs">
                            <Image
                              src={product.primaryImage || '/placeholder.png'}
                              alt={product.name || 'Product Image'}
                              fill
                              sizes="44px"
                              className="object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <Link target="_blank" href={`https://khushbuwaala.com/products/${product.slug}`} title={product.name}>
                              <span className="font-bold text-xs sm:text-sm text-blue-600 hover:underline block truncate">
                                {product.name || 'N/A'}
                              </span>
                            </Link>
                            <span className="text-[11px] text-gray-500 truncate block font-mono">/{product.slug || ''}</span>
                          </div>
                        </div>
                      </TableCell>

                      {/* Category */}
                      <TableCell className="align-top py-3 text-xs whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 bg-gray-100 px-2 py-0.5 rounded-md text-xs font-semibold text-gray-800">
                          <Tag className="w-3 h-3 text-gray-500" />
                          {product.category?.categoryName || 'N/A'}
                        </span>
                      </TableCell>

                      {/* Price Range */}
                      <TableCell className="align-top py-3 font-bold text-gray-900 text-xs sm:text-sm whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <span>
                            {prices.length
                              ? min === max
                                ? `${min}৳`
                                : `${min}৳ - ${max}৳`
                              : 'N/A'}
                          </span>
                        </div>
                      </TableCell>

                      {/* Variants & Stock */}
                      <TableCell className="align-top py-3 whitespace-nowrap">
                        <div className="space-y-1">
                          <Popover>
                            <PopoverTrigger asChild>
                              <button type="button" className="inline-flex items-center text-xs font-bold text-[#FB923C] cursor-pointer hover:underline text-left">
                                <Layers className="w-3.5 h-3.5 inline mr-1 shrink-0" />
                                <span className="bg-orange-50 px-1.5 py-0.5 rounded border border-orange-200">
                                  <strong className="text-emerald-700">{publishedVariantsCount}</strong> / {variants.length} Published
                                </span>
                              </button>
                            </PopoverTrigger>
                            <PopoverContent className="w-80 p-3 text-xs space-y-2 shadow-xl rounded-xl border border-gray-200 bg-white z-50" align="start">
                              <div className="flex items-center justify-between border-b pb-1.5">
                                <p className="font-bold text-gray-900 text-xs">Variant Status & Pricing</p>
                                <span className="text-[10px] text-gray-500 font-medium">🟢 Active | ⚫ Draft</span>
                              </div>
                              <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                                {variants.length > 0 ? (
                                  variants.map((variant, index: number) => {
                                    const isPublished = variant.published !== false;
                                    return (
                                      <div
                                        key={variant.id || index}
                                        className={cn(
                                          "flex items-start justify-between text-xs p-2 rounded-lg border transition-colors",
                                          isPublished ? "bg-emerald-50/40 border-emerald-100" : "bg-gray-50 border-gray-200 opacity-70"
                                        )}
                                      >
                                        <div className="space-y-0.5">
                                          <div className="flex items-center gap-1.5">
                                            {isPublished ? (
                                              <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                                            ) : (
                                              <XCircle className="w-3 h-3 text-gray-400 shrink-0" />
                                            )}
                                            <span className="font-bold text-gray-900">
                                              {variant.size} {variant.unit}
                                            </span>


                                            {/* 3. The Super Admin Costing Button */}
                                            {isSuperAdmin && (
                                              <button
                                                onClick={(e) => {
                                                  e.preventDefault();
                                                  e.stopPropagation();
                                                  setCostingModalConfig({
                                                    isOpen: true,
                                                    productId: product.id,
                                                    variantSku: variant.sku,
                                                    productName: product.name,
                                                    variantSize: variant.size,
                                                    variantUnit: variant.unit
                                                  });
                                                }}
                                                className="flex items-center gap-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 px-2 py-0.5 rounded text-[10px] font-bold transition-colors shadow-xs cursor-pointer"
                                                title="Manage Costings & WAC"
                                              >
                                                <DollarSign className="w-3 h-3" /> Costs
                                              </button>
                                            )}
                                          </div>
                                          <span className="block text-[10px] font-mono text-gray-500 pl-4">{variant.sku}</span>
                                        </div>

                                        <div className="flex flex-col items-end gap-1.5">
                                          <div className="text-right">
                                            <span className="font-black text-emerald-700 block">{variant.price} ৳</span>
                                            <span className={cn("text-[9px] font-semibold uppercase px-1 rounded", isPublished ? "text-emerald-700 bg-emerald-100" : "text-gray-500 bg-gray-200")}>
                                              {isPublished ? "Live" : "Hidden"}
                                            </span>
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  })
                                ) : (
                                  <p className="text-gray-500 text-center py-2">No variants available</p>
                                )}
                              </div>
                            </PopoverContent>
                          </Popover>

                          <div className={cn("text-xs font-semibold flex items-center gap-1", product.totalStock < 0 ? "text-rose-600" : "text-gray-700")}>
                            <PackageOpen className="w-3.5 h-3.5 shrink-0" />
                            <span>Stock: {product.totalStock ?? 'N/A'} {product.category?.unit || ''}</span>
                          </div>
                        </div>
                      </TableCell>

                      {/* Show stock to customers */}
                      <TableCell className="align-top py-3">
                        <Switch
                          checked={product.showStockPublicly ?? false}
                          onCheckedChange={(checked) => handleShowStockChange(checked, product.id)}
                          aria-label={`Show stock of ${product.name} to customers`}
                          className="data-[state=checked]:bg-[#4CD964]"
                        />
                      </TableCell>

                      {/* Accords / Tags */}
                      <TableCell className="align-top py-3 max-w-[200px] hidden md:table-cell">
                        {accords.length > 0 ? (
                          <div className="flex flex-wrap gap-1 max-h-14 overflow-hidden">
                            {accords.map((accord: string, aIdx: number) => (
                              <Badge key={aIdx} variant="outline" className="text-[10px] px-1.5 py-0.5 bg-gray-50 text-gray-600 border-gray-200">
                                {accord}
                              </Badge>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400 italic">No tags</span>
                        )}
                      </TableCell>

                      {/* Sales & Rating */}
                      <TableCell className="align-top py-3 text-xs whitespace-nowrap hidden lg:table-cell">
                        <div className="font-bold text-gray-900">Sold: {product.salesCount ?? 0}</div>
                        <div className="text-xs text-amber-600 font-semibold flex items-center gap-1 mt-0.5">
                          <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                          <span>{product.averageRating || 0} ({product.reviewCount || 0})</span>
                        </div>
                      </TableCell>

                      {/* Created Date */}
                      <TableCell className="align-top py-3 text-xs text-gray-600 whitespace-nowrap font-medium hidden 2xl:table-cell">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                          <span>{formatDate(product.createdAt)}</span>
                        </div>
                      </TableCell>

                      {/* Status Switch */}
                      <TableCell className="align-top py-3">
                        <Switch
                          checked={product.published}
                          onCheckedChange={(checked) =>
                            handlePublishedChange(checked, product.id)
                          }
                          className="data-[state=checked]:bg-[#4CD964]"
                        />
                      </TableCell>

                      {/* Actions */}
                      <TableCell className="text-right pr-3 align-top py-3 whitespace-nowrap">
                        <div className="inline-flex justify-end items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-blue-600 hover:bg-blue-50"
                            onClick={() =>
                              router.push(`/products/${product.id}`)
                            }
                            title="View Product"
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-rose-600 hover:bg-rose-50"
                            onClick={() => setDeleteId(product.id)}
                            title="Delete Product"
                          >
                            <Trash2 className="w-4 h-4" />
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

        {/* Pagination Footer */}
        {meta && (
          <div className="flex flex-col sm:flex-row justify-between items-center gap-2.5 px-3.5 py-3 bg-gray-50/50 border-t border-gray-200">
            <div className="flex items-center gap-3">
              <p className="text-xs text-gray-600 font-semibold">
                Page <span className="font-bold text-gray-900">{meta.page}</span> of <span className="font-bold text-gray-900">{meta.totalPage || 1}</span> (Total <span className="font-bold text-gray-900">{meta.total}</span> products)
              </p>

              <div className="flex items-center gap-1.5">
                <span className="text-xs text-gray-600 font-semibold">Rows:</span>
                <select
                  value={pageSize.toString()}
                  onChange={(val) => {
                    setPageSize(Number(val.target.value));
                    setCurrentPage(1);
                  }}
                  className="h-7 w-[65px] bg-white text-xs font-semibold border border-gray-300 rounded-md px-1.5 focus:outline-none focus:ring-1 focus:ring-[#FB923C]"
                >
                  <option value="10">10</option>
                  <option value="20">20</option>
                  <option value="50">50</option>
                  <option value="100">100</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((prev) => prev - 1)}
                className="bg-white border-gray-300 text-gray-700 h-8 text-xs px-3 font-semibold shadow-2xs"
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage >= (meta.totalPage || 1)}
                onClick={() => setCurrentPage((prev) => prev + 1)}
                className="bg-white border-gray-300 text-gray-700 h-8 text-xs px-3 font-semibold shadow-2xs"
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Ticked products: change all of them at once */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-30 flex flex-wrap items-center gap-2 border-t border-gray-200 bg-white px-3 py-2.5 shadow-lg md:bottom-4 md:left-auto md:right-4 md:rounded-xl md:border">
          <span className="w-full text-xs font-semibold text-gray-700 md:mr-2 md:w-auto">{selectedIds.length} selected · Show stock to customers</span>
          <Button type="button" variant="outline" className="h-10 text-xs" disabled={isBulkSaving} onClick={() => handleBulkShowStock(true)}>
            Turn on
          </Button>
          <Button type="button" variant="outline" className="h-10 text-xs" disabled={isBulkSaving} onClick={() => handleBulkShowStock(false)}>
            Turn off
          </Button>
          <Button type="button" variant="ghost" className="h-10 text-xs text-gray-600" disabled={isBulkSaving} onClick={() => setSelectedIds([])}>
            Clear
          </Button>
        </div>
      )}

      {/* Delete Confirmation Alert */}
      <AlertDialog open={!!deleteId} onOpenChange={() => !isDeleting && setDeleteId(null)}>
        <AlertDialogContent className="rounded-xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this product and its variants. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={isDeleting}
              onClick={(e) => {
                e.preventDefault();
                handleDelete();
              }}
              className="bg-rose-600 hover:bg-rose-700 text-white flex items-center gap-2"
            >
              {isDeleting && <Loader2 className="w-4 h-4 animate-spin" />}
              {isDeleting ? 'Deleting...' : 'Delete Product'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default ProductList;