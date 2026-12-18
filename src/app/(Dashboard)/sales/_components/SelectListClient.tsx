'use client';

import CustomerBadge from '@/components/admin/customers/CustomerBadge';
import PreOrderBadge from "@/components/admin/PreOrderBadge";
import ExchangeBadge from "@/components/admin/ExchangeBadge";
import { hasExchange } from "@/lib/exchange";
import { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { toast } from 'sonner';
import {
  Eye,
  CheckSquare,
  Square,
  Trash2,
  Loader2,
  TrendingUp,
  Truck,
  ArrowUpRight,
  Download,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { MoreVertical, Phone, Pencil } from 'lucide-react';
import { MobileCard, MobileCardList, MobileField } from '@/components/admin/MobileCards';
import {
  useGetAllSalesQuery,
  useUpdateSalesMutation,
  useGetSaleByIdQuery,
  useDeleteSaleMutation,
} from '@/redux/store/api/sales/salesApi';
import { useSendOrderToSteadfastMutation } from '@/redux/store/api/steadfast/steadfastApi';
import { useBackfillHistoricalCostsMutation } from '@/redux/store/api/finance/financeApi';
import { useAuth } from '@/redux/store/hooks/useAuth';
import { Skeleton } from '@/components/ui/skeleton';
import SaleDetailsModal from './SaleDetailsModal';
import SalesInvoice from './SalesInvoice';
import { OrderMessageButton } from "@/components/admin/OrderMessage";
import { EMPTY_SUMMARY, profitOfOrder, profitOfRows, summaryOfRows } from "@/lib/orderSummary";
import { cn } from '@/lib/utils';
import OrderFilterBar from "@/components/admin/orders/OrderFilterBar";
import { NoOrders, OrderResultBar, OrderTotals } from "@/components/admin/orders/OrderResults";
import { useOrderFilters, useTickedRows } from "@/lib/useOrderFilters";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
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
import OrderProfitEditorModal from './OrderProfitEditorModal';
import EditSaleModal from './EditSaleModal';
import { useConfirm } from '@/components/admin/ConfirmProvider';
import { apiErrorMessage, apiErrorStatus } from "@/lib/apiError";
import { paymentMethodLabel } from '@/lib/paymentMethods';
import { useCourierReturnPrompt } from '@/components/admin/courierReturn';
import { orderDisplayLines } from '@/types/order.types';
import type { Order } from '@/types/order.types';

// A sale is an Order made in the admin (types/order.types.ts)
type Sale = Order;

type SortField = 'orderTime' | 'amount' | 'status';

const STATUS_OPTIONS = ['PENDING', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'COMPLETED', 'CANCELED', 'RETURNED'] as const;
const SaleListClient = () => {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  // Every filter is kept in the page address (refresh, bookmark or share a link: same view).
  // /sales?q=<invoice> (links from the dashboard) opens the list searched for that sale.
  const filters = useOrderFilters("MANUAL");
  const { values } = filters;
  const listKey = JSON.stringify(filters.query);
  // what was shown before stays on screen (dimmed) while a new filter loads; reopening a filter re-reads it
  const { data, currentData, isLoading, isFetching, isError, refetch } = useGetAllSalesQuery(filters.query, { refetchOnMountOrArgChange: true });
  const isUpdating = isFetching && !currentData;
  const [selectedSaleIds, setSelectedSaleIds] = useTickedRows(listKey, data?.data);

  const [selectedSaleId, setSelectedSaleId] = useState<string | null>(null);
  const [isModalVisible, setIsModalVisible] = useState(false);

  const [invoiceSaleId, setInvoiceSaleId] = useState<string | null>(null);
  const [isInvoiceVisible, setIsInvoiceVisible] = useState(false);
  const [loadingInvoiceId, setLoadingInvoiceId] = useState<string | null>(null);

  const [saleToDelete, setSaleToDelete] = useState<{ id: string; invoice: string } | null>(null);
  const [isBulkDeleteModalOpen, setIsBulkDeleteModalOpen] = useState(false);

  const [editingSaleId, setEditingSaleId] = useState<string | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const [sendingSaleId, setSendingSaleId] = useState<string | null>(null);
  const [sendToSteadfast] = useSendOrderToSteadfastMutation();

  const [profitEditorSale, setProfitEditorSale] = useState<Sale | null>(null);
  const [isProfitEditorVisible, setIsProfitEditorVisible] = useState(false);

  const [backfillCosts, { isLoading: isBackfilling }] = useBackfillHistoricalCostsMutation();

  const [updateSale] = useUpdateSalesMutation();
  const [deleteSale] = useDeleteSaleMutation();

  const { data: invoiceData } = useGetSaleByIdQuery(invoiceSaleId || '', {
    skip: !invoiceSaleId,
  });

  useEffect(() => {
    if (invoiceData && isInvoiceVisible) {
      setLoadingInvoiceId(null);
    }
  }, [invoiceData, isInvoiceVisible]);

  const handleBackfill = async () => {
    try {
      let payload: { orderIds?: string[] } | undefined = undefined;

      if (selectedSaleIds.length > 0) {
        // 1. Sync manually selected rows
        payload = { orderIds: selectedSaleIds };
      } else if (sales.length > 0) {
        // 2. Sync all sales currently visible in the filtered results
        payload = { orderIds: sales.map((s) => s.id) };
      }

      const res = await backfillCosts(payload).unwrap();
      toast.success(res?.message || 'Profits synced successfully!');
      refetch();
    } catch (e) {
      toast.error(apiErrorMessage(e, 'Failed to sync profits'));
    }
  };

  const handleOpenInvoice = (saleId: string) => {
    setLoadingInvoiceId(saleId);
    setInvoiceSaleId(null);
    setIsInvoiceVisible(false);

    setTimeout(() => {
      setInvoiceSaleId(saleId);
      setIsInvoiceVisible(true);
    }, 50);
  };

  // the rows arrive filtered, sorted and cut into pages by the backend
  const sales: Sale[] = useMemo(() => data?.data || [], [data]);
  const meta = data?.meta;

  // Ticked rows: the cards show their totals instead of the whole list's.
  const tickedRows = useMemo(() => {
    const ids = new Set(selectedSaleIds);
    return sales.filter((r) => ids.has(r.id));
  }, [selectedSaleIds, sales]);
  const ticking = tickedRows.length > 0;
  const shownSummary = ticking ? summaryOfRows(tickedRows) : data?.summary ?? EMPTY_SUMMARY;
  const shownProfit = ticking ? profitOfRows(tickedRows) : data?.summary?.totalProfit ?? 0;

  const toggleSort = (field: SortField) =>
    filters.set(field === values.sort ? { dir: values.dir === "asc" ? "desc" : "asc" } : { sort: field, dir: "desc" });

  const renderSortIcon = (field: SortField) => {
    if (values.sort !== field) return <ArrowUpDown className="w-3.5 h-3.5 ml-1 inline text-gray-400" />;
    return values.dir === "asc" ? <ArrowUp className="w-3.5 h-3.5 ml-1 inline text-[#FB923C]" /> : <ArrowDown className="w-3.5 h-3.5 ml-1 inline text-[#FB923C]" />;
  };

  // A sale that went out with Steadfast and comes back: ask what the customer paid (D-025), like orders do
  const askReturnCharge = useCourierReturnPrompt();
  const handleUpdateStatus = async (sale: Sale, nextStatus: string) => {
    const extra = await askReturnCharge(sale, nextStatus);
    if (extra === null) return; // closed the question: change nothing
    try {
      const res = await updateSale({ id: sale.id, status: nextStatus, ...(extra || {}) }).unwrap();
      if (!res?.success) toast.error('Failed to update sale status');
    } catch {
      toast.error('Error updating sale status');
    }
  };

  const handleDeleteSaleConfirm = async () => {
    if (!saleToDelete) return;
    try {
      const res = await deleteSale(saleToDelete.id).unwrap();
      if (res?.success) {
        toast.success(`Sale #${saleToDelete.invoice} deleted successfully`);
        refetch();
      } else {
        toast.error("Failed to delete order");
      }
    } catch (e) {
      toast.error(apiErrorMessage(e, "Error deleting order"));
    } finally {
      setSaleToDelete(null);
    }
  };

  const handleBulkDeleteConfirm = async () => {
    try {
      let successCount = 0;
      for (const id of selectedSaleIds) {
        try {
          await deleteSale(id).unwrap();
          successCount++;
        } catch {
          // continue
        }
      }
      toast.success(`Successfully deleted ${successCount} sale(s)`);
      setSelectedSaleIds([]);
      refetch();
    } catch {
      toast.error('Error performing bulk deletion');
    } finally {
      setIsBulkDeleteModalOpen(false);
    }
  };

  const confirmRebook = useConfirm();
  const handleSendToSteadfast = async (saleId: string, invoice: string, force = false): Promise<void> => {
    try {
      setSendingSaleId(saleId);
      const res = await sendToSteadfast({ orderId: saleId, force }).unwrap();
      if (res?.success) {
        toast.success(`Sale #${invoice} successfully submitted to Steadfast!`);
        refetch();
      } else {
        toast.error('Failed to send order to Steadfast');
      }
    } catch (err) {
      if (apiErrorStatus(err) === 409 && !force) {
        setSendingSaleId(null);
        const again = await confirmRebook({ title: `#${invoice} is already with Steadfast`, description: `${apiErrorMessage(err, '')} Booking again creates a new parcel and a new delivery charge.`, confirmText: 'Book again', danger: true });
        if (again) return handleSendToSteadfast(saleId, invoice, true);
        return;
      }
      toast.error(apiErrorMessage(err, 'Error submitting order to Steadfast'));
    } finally {
      setSendingSaleId(null);
    }
  };

  const handleSelectAll = () => {
    if (selectedSaleIds.length === sales.length) {
      setSelectedSaleIds([]);
    } else {
      setSelectedSaleIds(sales.map((s) => s.id));
    }
  };

  const toggleSelectSale = (id: string) => {
    setSelectedSaleIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handlePrint = () => window.print();

  const statusBadgeClass = (s: string) => {
    return s === "COMPLETED"
      ? "bg-green-600 hover:bg-green-700 text-white shadow-sm font-bold"
      : s === "CANCELED"
        ? "bg-black hover:bg-gray-700 text-white shadow-sm font-bold"
        : s === "DELIVERED"
          ? "bg-blue-600 hover:bg-blue-700 text-white shadow-sm font-bold"
          : s === "SHIPPED"
            ? "bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm font-bold"
            : s === "RETURNED"
              ? "bg-red-600 hover:bg-red-700 text-white shadow-sm font-bold"
              : s === "PROCESSING"
                ? "bg-amber-500 hover:bg-amber-600 text-white shadow-sm font-bold"
                : "bg-orange-500 hover:bg-orange-600 text-white shadow-sm font-bold";
  };

  function generateSlug(str: string) {
    return str
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, "")
      .replace(/[\s_-]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

  return (
    <div className="w-full min-h-screen bg-gray-50/40 px-2 py-2 sm:px-3 space-y-2">
      <OrderFilterBar state={filters} counts={data?.counts} />

      <OrderResultBar
        state={filters}
        noun="sale"
        total={meta?.total}
        isUpdating={isUpdating}
        isFetching={isFetching}
        onRefresh={refetch}
        menu={
          <>
            <DropdownMenuItem className="py-2 text-xs" onClick={handlePrint}>Print this page</DropdownMenuItem>
            {isSuperAdmin && (
              <DropdownMenuItem className="py-2 text-xs" onClick={handleBackfill} disabled={isBackfilling}>
                Sync old profits {selectedSaleIds.length > 0 ? `(${selectedSaleIds.length} ticked)` : "(this page)"}
              </DropdownMenuItem>
            )}
          </>
        }
      />

      <OrderTotals
        summary={shownSummary}
        profit={isSuperAdmin ? shownProfit : undefined}
        ticked={tickedRows.length}
        dim={isUpdating}
        onUntick={() => setSelectedSaleIds([])}
        actions={
          isSuperAdmin && (
            <Button variant="destructive" size="sm" onClick={() => setIsBulkDeleteModalOpen(true)} className="h-8 bg-rose-600 px-2.5 text-xs text-white hover:bg-rose-700">
              <Trash2 className="h-3.5 w-3.5" /> Delete ({selectedSaleIds.length})
            </Button>
          )
        }
      />

      {/* TABLE CONTAINER */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        {isError ? (
          <div className="px-4 py-10 text-center">
            <p className="text-sm font-semibold text-gray-900">The sales could not be loaded</p>
            <button type="button" onClick={() => refetch()} className="mt-2 h-9 rounded-md border border-gray-300 bg-white px-3 text-xs font-semibold text-gray-700 hover:bg-gray-50">Try again</button>
          </div>
        ) : !isLoading && sales.length === 0 ? (
          <NoOrders state={filters} noun="sale" />
        ) : (
        <>
        {/* PHONE: cards */}
        <MobileCardList
          className={cn("bg-gray-50/60 p-2 transition-opacity duration-200", isUpdating && "pointer-events-none opacity-50")}
          isLoading={isLoading}
        >
          {sales.map((sale) => {
            const isSelected = selectedSaleIds.includes(sale.id);
            const saleItems = orderDisplayLines(sale);
            const orderItemCosts = sale.orderItemCosts || [];
            const profit = profitOfOrder(sale);
            const phone = sale.phone;
            const when = sale.orderTime ? new Date(sale.orderTime) : null;
            const source = sale.orderSource === 'SHOWROOM' ? 'Showroom' : String(sale.platform || sale.orderSource || '').replace(/_/g, ' ').toLowerCase();
            const itemsText = saleItems.length === 0
              ? 'No items'
              : saleItems.slice(0, 2).map((it) => `${it.quantity ?? 1}× ${it.product?.name || it.name || 'Product'}${it.variant?.size ?? it.size ? ` ${it.variant?.size ?? it.size}${it.variant?.unit ?? it.unit ?? ''}` : ''}`).join(', ') + (saleItems.length > 2 ? ` +${saleItems.length - 2} more` : '');
            return (
              <MobileCard
                key={sale.id}
                selected={isSelected}
                onOpen={() => { setSelectedSaleId(sale.id); setIsModalVisible(true); }}
                leading={
                  <button
                    type="button"
                    aria-label={isSelected ? 'Unselect sale' : 'Select sale'}
                    onClick={() => toggleSelectSale(sale.id)}
                    className="flex h-8 w-8 items-center justify-center rounded-md text-gray-400"
                  >
                    {isSelected ? <CheckSquare className="h-5 w-5 text-[#FB923C]" /> : <Square className="h-5 w-5" />}
                  </button>
                }
                title={<span>#{sale.invoice} · {sale.name || 'Walk-in'} <CustomerBadge badge={sale.customerProfile} className="ml-1" /></span>}
                subtitle={`${when ? `${when.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}, ${when.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true })}` : 'No date'}${sale.shipping?.district ? ` · ${sale.shipping.district}` : ''} · ${source}`}
                badge={
                  <Badge className={`${statusBadgeClass(sale.status)} text-[10px] px-2 py-0.5`}>{sale.status}</Badge>
                }
                actions={
                  <>
                    <OrderMessageButton order={sale} compact />
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="sm" className="h-10 flex-1 text-xs">Status</Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start">
                        {STATUS_OPTIONS.map((st) => (
                          <DropdownMenuItem key={st} onClick={() => handleUpdateStatus(sale, st)} className="py-2.5 text-sm">
                            <span className={`mr-2 inline-block rounded px-1.5 py-0.5 text-[10px] font-bold text-white ${statusBadgeClass(st)}`}>{st}</span>
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-10 flex-1 text-xs"
                      onClick={() => { setEditingSaleId(sale.id); setIsEditModalOpen(true); }}
                    >
                      <Pencil className="mr-1 h-4 w-4" /> Edit
                    </Button>
                    {phone && (
                      <a href={`tel:${phone}`} aria-label="Call customer" className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-green-200 bg-green-50 text-green-700">
                        <Phone className="h-4 w-4" />
                      </a>
                    )}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="icon" className="h-10 w-10" aria-label="More actions">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-52">
                        <DropdownMenuItem className="py-2.5" onClick={() => { setSelectedSaleId(sale.id); setIsModalVisible(true); }}>
                          <Eye className="mr-2 h-4 w-4" /> View details
                        </DropdownMenuItem>
                        <DropdownMenuItem className="py-2.5" disabled={loadingInvoiceId === sale.id} onClick={() => handleOpenInvoice(sale.id)}>
                          <Download className="mr-2 h-4 w-4" /> Invoice PDF
                        </DropdownMenuItem>
                        {!sale.consignmentId && sale.orderSource !== 'SHOWROOM' && (
                          <DropdownMenuItem className="py-2.5" disabled={sendingSaleId === sale.id} onClick={() => handleSendToSteadfast(sale.id, sale.invoice)}>
                            <Truck className="mr-2 h-4 w-4" /> Send to Steadfast
                          </DropdownMenuItem>
                        )}
                        {isSuperAdmin && (
                          <DropdownMenuItem className="py-2.5" onClick={() => { setProfitEditorSale(sale); setIsProfitEditorVisible(true); }}>
                            <TrendingUp className="mr-2 h-4 w-4" /> Profit details
                          </DropdownMenuItem>
                        )}
                        {isSuperAdmin && (
                          <DropdownMenuItem className="py-2.5 text-rose-600" onClick={() => setSaleToDelete({ id: sale.id, invoice: sale.invoice })}>
                            <Trash2 className="mr-2 h-4 w-4" /> Delete sale
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </>
                }
              >
                <MobileField label="Items" full>
                  <PreOrderBadge show={saleItems.some((it) => it.isPreOrder)} className="mr-1" />
                  <span className={cn(['CANCELED', 'RETURNED'].includes(String(sale.status)) && 'line-through text-gray-400')}>{itemsText}</span>
                </MobileField>
                {hasExchange(sale) ? (
                  <MobileField label="Exchange" full>
                    <ExchangeBadge order={sale} detail />
                  </MobileField>
                ) : null}
                <MobileField label="Amount">
                  <span className="font-bold">৳{Number(sale.amount || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}</span>{' '}
                  <span className={cn('ml-1 rounded px-1 text-[10px] font-bold text-white', sale.isPaid ? 'bg-emerald-600' : 'bg-rose-600')}>{sale.isPaid ? 'PAID' : 'DUE'}</span>
                </MobileField>
                {isSuperAdmin ? (
                  <MobileField label="Net profit">
                    <span className={cn('font-bold', profit >= 0 ? 'text-emerald-700' : 'text-rose-600')}>
                      {orderItemCosts.length ? `৳${profit.toLocaleString('en-US', { maximumFractionDigits: 2 })}` : '—'}
                    </span>
                  </MobileField>
                ) : (
                  <MobileField label="Sold by">{sale.salesman?.name || '—'}</MobileField>
                )}
                {sale.consignmentId ? (
                  <MobileField label="Courier">
                    {sale.trackingLink ? (
                      <a href={sale.trackingLink} target="_blank" rel="noreferrer" className="font-mono text-emerald-700 underline">
                        #{sale.consignmentId}
                      </a>
                    ) : (
                      <span className="font-mono">#{sale.consignmentId}</span>
                    )}
                  </MobileField>
                ) : null}
                {sale.additionalNotes ? (
                  <MobileField label="Notes" full>
                    <span className="whitespace-pre-wrap text-amber-900">{sale.additionalNotes}</span>
                  </MobileField>
                ) : null}
              </MobileCard>
            );
          })}
        </MobileCardList>

        {/* DESKTOP: table */}
        <div className={cn("hidden md:block overflow-x-auto w-full transition-opacity duration-200", isUpdating && "pointer-events-none opacity-50")}>
          <Table>
            <TableHeader className="bg-gray-50/75 border-b border-gray-200 text-gray-700">
              <TableRow>
                <TableHead className="w-9 text-center py-2.5">
                  <button onClick={handleSelectAll} className="inline-flex items-center text-gray-500 hover:text-gray-900">
                    {selectedSaleIds.length > 0 && selectedSaleIds.length === sales.length ? (
                      <CheckSquare className="w-4 h-4 text-[#FB923C]" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                  </button>
                </TableHead>
                <TableHead className="font-bold py-2.5 text-xs">Invoice</TableHead>
                <TableHead className="font-bold py-2.5 text-xs">Order Source</TableHead>
                <TableHead onClick={() => toggleSort('orderTime')} className="cursor-pointer select-none font-bold py-2.5 text-xs">
                  <div className="flex items-center">Sale Time {renderSortIcon('orderTime')}</div>
                </TableHead>
                <TableHead className="font-bold py-2.5 text-xs">Customer & Contact</TableHead>
                <TableHead className="font-bold py-2.5 text-xs">Ordered Products</TableHead>
                <TableHead onClick={() => toggleSort('amount')} className="cursor-pointer select-none font-bold py-2.5 text-xs">
                  <div className="flex items-center">Amount {renderSortIcon('amount')}</div>
                </TableHead>

                {/* 🔒 Super Admin Net Profit Column Header */}
                {isSuperAdmin && (
                  <TableHead className="font-bold py-2.5 text-xs text-emerald-700">Net Profit</TableHead>
                )}

                <TableHead onClick={() => toggleSort('status')} className="cursor-pointer select-none font-bold py-2.5 text-xs">
                  <div className="flex items-center">Status {renderSortIcon('status')}</div>
                </TableHead>
                <TableHead className="font-bold py-2.5 text-xs">Payment</TableHead>
                <TableHead className="text-right font-bold pr-3 py-2.5 text-xs w-[1%] whitespace-nowrap">Action</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody className="divide-y divide-gray-100 text-sm">
              {isLoading ? (
                [...Array(6)].map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={isSuperAdmin ? 12 : 11} className="py-3">
                      <Skeleton className="w-full h-8 my-0.5 rounded-md" />
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                sales.map((sale) => {
                  const isSelected = selectedSaleIds.includes(sale.id);
                  const isThisRowLoading = loadingInvoiceId === sale.id;
                  const saleItems = orderDisplayLines(sale);
                  const isShowroom = sale.orderSource === 'SHOWROOM';

                  // Profit calculation for Super Admin
                  const orderItemCosts = sale.orderItemCosts || [];
                  const totalOrderProfit = profitOfOrder(sale);

                  return (
                    <TableRow key={sale.id} className={cn('hover:bg-gray-50/85 transition-colors', isSelected && 'bg-orange-50/40')}>
                      <TableCell className="text-center align-middle py-3">
                        <button onClick={() => toggleSelectSale(sale.id)} className="inline-flex items-center text-gray-400 hover:text-gray-900">
                          {isSelected ? <CheckSquare className="w-4 h-4 text-[#FB923C]" /> : <Square className="w-4 h-4" />}
                        </button>
                      </TableCell>

                      <TableCell className="font-bold align-middle py-3 text-xs">
                        <div className="flex flex-col gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSaleId(sale.id);
                              setIsEditModalOpen(true);
                            }}
                            className="text-blue-600 hover:underline font-bold text-left cursor-pointer"
                          >
                            #{sale.invoice}
                            <ExchangeBadge order={sale} />
                            <PreOrderBadge show={saleItems.some((it) => it.isPreOrder)} className="ml-1" />
                          </button>

                          {sale.consignmentId && (
                            <Link
                              target="_blank"
                              href={sale.trackingLink || '#'}
                              className="text-xs text-emerald-700 border border-emerald-200 px-1 rounded font-mono inline-flex items-center gap-0.5 w-fit"
                              title={sale.trackingCode ?? undefined}
                            >
                              {sale.consignmentId}
                              <ArrowUpRight className="w-3 h-3" />
                            </Link>
                          )}
                          {sale.additionalNotes ? (
                            <span
                              className="mt-0.5 max-w-[220px] truncate rounded border border-amber-200 bg-amber-50 px-1.5 text-[11px] font-medium text-amber-900"
                              title={sale.additionalNotes}
                            >
                              Note: {sale.additionalNotes}
                            </span>
                          ) : null}
                        </div>
                      </TableCell>

                      <TableCell className="align-middle py-3">
                        <div className="flex flex-col items-start gap-1">
                          {sale.orderSource === 'SHOWROOM' && (
                            <Badge
                              variant="secondary"
                              className="text-[9px] font-semibold uppercase text-gray-700 border-gray-200"
                            >
                              {sale.orderSource || 'N/A'}
                            </Badge>
                          )}

                          {sale.orderSource === 'MANUAL' && sale.platform && (
                            <Badge
                              variant="secondary"
                              className="text-[9px] font-semibold uppercase text-gray-700 border-gray-200"
                            >
                              {sale.platform.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (char) => char.toUpperCase())}
                            </Badge>
                          )}
                        </div>
                      </TableCell>

                      <TableCell className="text-gray-600 text-xs whitespace-nowrap align-top py-3 font-medium">
                        {sale.orderTime ? (
                          <>
                            <div className="font-semibold text-gray-900">
                              {new Date(sale.orderTime).toLocaleDateString("en-GB", {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              })}
                            </div>
                            <div className="text-[11px] text-gray-500">
                              {new Date(sale.orderTime).toLocaleTimeString("en-GB", {
                                hour: "numeric",
                                minute: "2-digit",
                                hour12: true,
                              })}
                            </div>
                          </>
                        ) : (
                          "N/A"
                        )}
                      </TableCell>

                      <TableCell className="text-gray-900 align-middle py-3 max-w-[170px]">
                        <div className="font-bold text-[13px] truncate text-gray-900" title={sale.name ?? undefined}>
                          {sale.name || 'Walk-in Customer'}
                        </div>
                        <CustomerBadge badge={sale.customerProfile} className="mt-0.5" />
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-xs text-gray-700 font-semibold truncate">
                            {sale.phone || 'No phone'}
                          </span>
                          {sale.phone && (
                            <a
                              href={`tel:${sale.phone}`}
                              className="inline-flex items-center justify-center p-1 rounded-md bg-green-50 text-green-700 hover:bg-green-100 transition-colors flex-shrink-0"
                              title="Call Customer"
                            >
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                              </svg>
                            </a>
                          )}
                        </div>
                        {sale.shipping?.district && (
                          <div className="mt-0.5 truncate text-[11px] text-gray-500" title={sale.shipping?.address ?? undefined}>{sale.shipping.district}</div>
                        )}
                      </TableCell>

                      <TableCell className="align-top py-3 max-w-[260px]">
                        {saleItems.length > 0 ? (
                          <div className="space-y-1">
                            {saleItems.map((item, idx: number) => {
                              const productName = item.name || item.product?.name || "Product";
                              const itemSize = item.size ? `(${item.size}` : "";
                              const itemUnit = item.unit ? `${item.unit})` : "";
                              const itemQty = item.quantity ?? item.qty ?? 1;
                              const itemPrice = item.price || item.amount || 0;
                              const slug = generateSlug(productName);

                              const saleStatus = String(sale.status || "").toUpperCase();
                              const isCanceledOrReturned = saleStatus === "CANCELED" || saleStatus === "RETURNED";

                              return (
                                <div key={idx} className={cn("text-[11px] bg-gray-50 border border-gray-200/80 rounded px-1.5 py-1 flex items-center justify-between gap-1 shadow-2xs", isCanceledOrReturned && "line-through opacity-70 text-gray-400")}>
                                  <div className="truncate font-semibold flex items-center gap-1 min-w-0">
                                    <span className="text-blue-600 font-bold shrink-0">{itemQty}x</span>
                                    <span className="truncate" title={`${productName} ${itemSize} ${itemUnit}`}>
                                      {productName} <span className="text-[10px]">{itemSize}</span> <span className="text-[10px]">{itemUnit}</span>
                                    </span>
                                    <PreOrderBadge show={item.isPreOrder} />
                                    {slug && !isCanceledOrReturned && (
                                      <Link
                                        href={`https://khushbuwaala.com/products/${slug}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-blue-600 hover:text-blue-800 shrink-0 inline-flex items-center"
                                        title="View Product Details"
                                      >
                                        <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                          <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                        </svg>
                                      </Link>
                                    )}
                                  </div>
                                  {itemPrice > 0 && (
                                    <div className="font-bold whitespace-nowrap text-[11px]">
                                      {itemPrice * itemQty}৳
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <span className="text-[11px] text-gray-400 italic">No items listed</span>
                        )}
                      </TableCell>

                      <TableCell className="font-bold text-gray-900 tabular-nums align-middle py-3">
                        <div>৳{Number(sale.amount || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}</div>
                        <div className="text-[10px] text-gray-500 capitalize font-medium">
                          {sale.method ? paymentMethodLabel(sale.method) : 'Cash'}
                        </div>
                      </TableCell>

                      {isSuperAdmin && (
                        <TableCell className="align-middle py-3 whitespace-nowrap text-xs">
                          <div
                            onClick={() => {
                              setProfitEditorSale(sale);
                              setIsProfitEditorVisible(true);
                            }}
                            className={cn(
                              'p-1.5 rounded-md border inline-flex items-center gap-1.5 cursor-pointer hover:shadow-xs transition-all',
                              orderItemCosts.length > 0
                                ? totalOrderProfit >= 0
                                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                                  : 'bg-rose-50 border-rose-300 text-rose-700 hover:bg-rose-100'
                                : 'bg-gray-50 border-gray-200 text-gray-500 hover:bg-gray-100'
                            )}
                            title="Click to view full financial calculation and edit fields"
                          >
                            <TrendingUp className="w-3.5 h-3.5" />
                            <span className="font-black text-xs">
                              {orderItemCosts.length > 0 ? `৳${totalOrderProfit.toLocaleString('en-US', { maximumFractionDigits: 2 })}` : 'Sync / Edit'}
                            </span>
                          </div>
                        </TableCell>
                      )}

                      <TableCell className="align-middle py-3">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Badge className={`${statusBadgeClass(sale.status)} cursor-pointer transition-transform active:scale-95 text-[10px] px-2 py-0.5`}>
                              {sale.status}
                            </Badge>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="start">
                            {STATUS_OPTIONS.map((s) => (
                              <DropdownMenuItem
                                key={s}
                                onClick={() => handleUpdateStatus(sale, s)}
                                className="text-xs font-medium cursor-pointer py-1"
                              >
                                <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold text-white mr-1.5 ${statusBadgeClass(s)}`}>
                                  {s}
                                </span>
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>

                      <TableCell className="align-middle py-3">
                        <Badge
                          className={cn(
                            'px-2 py-0.5 text-[10px] font-semibold tracking-wide',
                            sale.isPaid ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                          )}
                        >
                          {sale.isPaid ? 'PAID' : 'DUE'}
                        </Badge>
                      </TableCell>

                      <TableCell className="text-right pr-3 align-middle py-3 whitespace-nowrap">
                        <div className="inline-flex justify-end items-center gap-1">
                          <OrderMessageButton order={sale} compact />
                          {/* Steadfast Courier Integration — ONLY shown for non-showroom / platform orders */}
                          {!isShowroom && !sale.consignmentId ? (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-green-600 hover:bg-green-50"
                              disabled={sendingSaleId === sale.id}
                              onClick={() => handleSendToSteadfast(sale.id, sale.invoice)}
                              title="Send to Steadfast Courier"
                            >
                              {sendingSaleId === sale.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-green-600" />
                              ) : (
                                <Truck className="w-3.5 h-3.5" />
                              )}
                            </Button>
                          ) : null}

                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-blue-600 hover:bg-blue-50"
                            disabled={isThisRowLoading}
                            onClick={() => handleOpenInvoice(sale.id)}
                            title="Download Invoice PDF"
                          >
                            {isThisRowLoading ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                            ) : (
                              <Download className="w-3.5 h-3.5" />
                            )}
                          </Button>

                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-gray-700 hover:text-gray-900 hover:bg-gray-100"
                            onClick={() => { setSelectedSaleId(sale.id); setIsModalVisible(true); }}
                            title="View Details"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </Button>

                          {isSuperAdmin && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-rose-600 hover:bg-rose-50"
                              onClick={() => setSaleToDelete({ id: sale.id, invoice: sale.invoice })}
                              title="Delete Sale"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
        </>
        )}

        {/* PAGINATION FOOTER */}
        {meta && meta.total > 0 && (
          <div className="flex flex-col sm:flex-row justify-between items-center gap-2 px-3 py-2.5 bg-gray-50/50 border-t border-gray-200">
            <div className="flex items-center gap-2">
              <p className="text-xs text-gray-600 font-semibold">
                Page <span className="font-bold text-gray-900">{meta.page}</span> of <span className="font-bold text-gray-900">{meta.totalPage || 1}</span> (Total <span className="font-bold text-gray-900">{meta.total}</span> sales)
              </p>

              <div className="flex items-center gap-1">
                <span className="text-xs text-gray-600 font-semibold">Rows:</span>
                <Select value={values.limit.toString()} onValueChange={(val) => filters.set({ limit: Number(val) })}>
                  <SelectTrigger className="h-9 sm:h-7 w-[76px] bg-white text-xs font-semibold">
                    <SelectValue placeholder={values.limit.toString()} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="20">20</SelectItem>
                    <SelectItem value="50">50</SelectItem>
                    <SelectItem value="100">100</SelectItem>
                    <SelectItem value="500">500</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={meta.page <= 1}
                onClick={() => filters.update({ page: meta.page - 1 })}
                className="bg-white border-gray-300 text-gray-700 h-9 md:h-7 text-xs px-3 font-semibold"
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={meta.page >= (meta.totalPage || 1)}
                onClick={() => filters.update({ page: meta.page + 1 })}
                className="bg-white border-gray-300 text-gray-700 h-9 md:h-7 text-xs px-3 font-semibold"
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Delete Confirmation Alerts */}
      <AlertDialog open={!!saleToDelete} onOpenChange={(open) => { if (!open) setSaleToDelete(null); }}>
        <AlertDialogContent className="rounded-xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete sale <span className="font-semibold text-gray-900">#{saleToDelete?.invoice}</span> and unlink associated cart items. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => { e.preventDefault(); handleDeleteSaleConfirm(); }}
              className="bg-rose-600 hover:bg-rose-700 text-white"
            >
              Delete Sale
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={isBulkDeleteModalOpen} onOpenChange={setIsBulkDeleteModalOpen}>
        <AlertDialogContent className="rounded-xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {selectedSaleIds.length} Selected Sales?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete <span className="font-semibold text-gray-900">{selectedSaleIds.length} sales</span> at once. This action is irreversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => { e.preventDefault(); handleBulkDeleteConfirm(); }}
              className="bg-rose-600 hover:bg-rose-700 text-white"
            >
              Delete All Selected
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Modals */}
      <SaleDetailsModal
        saleId={selectedSaleId || ''}
        visible={isModalVisible}
        onClose={() => setIsModalVisible(false)}
      />

      <EditSaleModal
        saleId={editingSaleId}
        visible={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setEditingSaleId(null);
        }}
        onSuccess={() => refetch()}
      />

      {profitEditorSale && (
        <OrderProfitEditorModal
          sale={profitEditorSale}
          visible={isProfitEditorVisible}
          onClose={() => {
            setIsProfitEditorVisible(false);
            setProfitEditorSale(null);
          }}
          onSuccess={() => {
            refetch();
          }}
        />
      )}

      {invoiceData?.data && (
        <SalesInvoice
          sale={invoiceData.data}
          visible={isInvoiceVisible}
          onClose={() => {
            setIsInvoiceVisible(false);
            setInvoiceSaleId(null);
            setLoadingInvoiceId(null);
          }}
        />
      )}
    </div>
  );
};

export default SaleListClient;