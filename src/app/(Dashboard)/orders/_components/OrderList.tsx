// File: components/OrderList.tsx
"use client";

import CustomerBadge from '@/components/admin/customers/CustomerBadge';
import { exchangeCreditOf } from "@/lib/exchange";
import PreOrderBadge from "@/components/admin/PreOrderBadge";
import ExchangeBadge from "@/components/admin/ExchangeBadge";
import { hasExchange } from "@/lib/exchange";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { IOrderData } from "@/redux/store/api/order/ordersApi";
import { orderDisplayLines } from "@/types/order.types";
import type { Order } from "@/types/order.types";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import {
  Eye,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Download,
  Loader2,
  Trash2,
  CheckSquare,
  Square,
  TrendingUp,
  MapPin,
  FileText,
  Truck,
  ArrowUpRight,
  MoreVertical,
  Phone,
  Pencil,
} from "lucide-react";
import { MobileCard, MobileCardList, MobileField } from "@/components/admin/MobileCards";
import { EMPTY_SUMMARY, profitOfOrder, profitOfRows, summaryOfRows } from "@/lib/orderSummary";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import OrderDetailsModal from "./OrderDetailsModal";
import OrderInvoice from "./OrderInvoice";
import {
  useGetAllOrdersQuery,
  useUpdateOrderStatusMutation,
  useGetOrderByIdQuery,
  useUpdatePaymentStatusMutation,
  useDeleteOrderMutation,
} from "@/redux/store/api/order/ordersApi";
import { useSendOrderToSteadfastMutation } from "@/redux/store/api/steadfast/steadfastApi";
import { useAuth } from "@/redux/store/hooks/useAuth";
import { useBackfillHistoricalCostsMutation } from "@/redux/store/api/finance/financeApi";
import EditOrderModal from "./EditOrderModal";
import OrderFilterBar from "@/components/admin/orders/OrderFilterBar";
import { NoOrders, OrderResultBar, OrderTotals } from "@/components/admin/orders/OrderResults";
import { useOrderFilters, useTickedRows } from "@/lib/useOrderFilters";
import { OrderMessageButton } from "@/components/admin/OrderMessage";
import SaleDetailsModal from "../../sales/_components/SaleDetailsModal";
import EditSaleModal from "../../sales/_components/EditSaleModal";
import OrderProfitEditorModal from "../../sales/_components/OrderProfitEditorModal";
import { useCourierReturnPrompt } from "@/components/admin/courierReturn";
import { useConfirm } from "@/components/admin/ConfirmProvider";
import { apiErrorMessage, apiErrorStatus } from "@/lib/apiError";
import { isCashOnDelivery, paymentMethodLabel } from "@/lib/paymentMethods";

type SortField = "orderTime" | "amount" | "status";

const STATUS_OPTIONS = ["PENDING", "PROCESSING", "SHIPPED", "DELIVERED", "COMPLETED", "CANCELED", "RETURNED"] as const;
// Money shown per order (bill, what the courier pays us, profit). One place for both layouts.
function getOrderRowMoney(order: Order) {
  const orderItems = orderDisplayLines(order);
  const shipping = Number(order.shippingCost || 0);
  const itemsSubtotal = orderItems.reduce((acc, it) => acc + (Number(it.price || 0) * Number(it.quantity || it.qty || 1)), 0);
  // A coupon on the whole order is not in the line prices. Take it off the bill only when that
  // is what makes the lines add up to the order total (so a discount already inside the line
  // prices is never taken off twice).
  const orderDiscount = Math.max(0, Number(order.discountAmount || 0));
  // Exchange: items brought back from an earlier order come off the bill (their profit is reversed in the cost rows)
  const exchangeCredit = exchangeCreditOf(order);
  const discountIsOutsideLines =
    orderDiscount > 0 && Math.abs(itemsSubtotal - orderDiscount - exchangeCredit + shipping - Number(order.amount || 0)) <= 1;
  const productBill = itemsSubtotal > 0
    ? Math.max(0, itemsSubtotal - (discountIsOutsideLines ? orderDiscount : 0) - exchangeCredit)
    : Math.max(0, Number(order.amount || 0) - shipping);

  const districtLower = String(order.shipping?.district || "").toLowerCase();
  const isDhaka = districtLower.includes("dhaka");
  const courierDeliveryCharge = shipping > 0 ? shipping : (isDhaka ? 55 : 115);
  const isShippingIncludedInCod = shipping > 0;
  const effectiveDeliveryDeduction = isShippingIncludedInCod ? 0 : courierDeliveryCharge;

  const isCod = isCashOnDelivery(order.method);
  const codCharge = isCod ? Math.round(productBill * 0.01) : 0;
  const codOrTotalAmount = Number(order.amount || 0);
  const orderStatus = String(order.status || "").toUpperCase();
  const isCanceledOrReturned = orderStatus === "CANCELED" || orderStatus === "RETURNED";

  let netReceivable = Math.max(0, productBill - effectiveDeliveryDeduction - codCharge);
  const rcvColorByStatus: Record<string, string> = {
    COMPLETED: "text-green-600", DELIVERED: "text-blue-600", SHIPPED: "text-indigo-600",
    PROCESSING: "text-amber-500", CANCELED: "text-black", RETURNED: "text-red-600",
  };
  if (orderStatus === "CANCELED") netReceivable = 0;
  if (orderStatus === "RETURNED") netReceivable = -courierDeliveryCharge;
  const rcvColorClass = rcvColorByStatus[orderStatus] ?? "text-orange-500";

  const orderItemCosts = order.orderItemCosts || [];
  const totalOrderProfit = profitOfOrder(order);

  return {
    orderItems, shipping, productBill, courierDeliveryCharge, isShippingIncludedInCod, isCod, codCharge,
    codOrTotalAmount, isCanceledOrReturned, netReceivable, rcvColorClass, orderItemCosts, totalOrderProfit,
  };
}

/** Website orders only (as before), or everything: website orders and manual sales together. */
export type OrderScope = "WEBSITE" | "ALL";
const isManual = (o: { orderSource?: string | null }) => String(o.orderSource || "WEBSITE").toUpperCase() !== "WEBSITE";
const SOURCE_LABEL: Record<string, string> = { SHOWROOM: "Showroom", MANUAL: "Manual", WHOLESALE: "Wholesale" };

export const OrderList = ({ scope = "WEBSITE" }: { scope?: OrderScope }) => {
  const { user } = useAuth();
  // manual sales open the sale dialogs (they hold the salesman, platform and sale lines)
  const [saleDetailsId, setSaleDetailsId] = useState<string | null>(null);
  const [editingSaleId, setEditingSaleId] = useState<string | null>(null);
  const isSuperAdmin = user?.role === "SUPER_ADMIN";

  // Every filter is kept in the page address (refresh, bookmark or share a link: same view).
  const filters = useOrderFilters(scope);
  const { values } = filters;
  const listKey = JSON.stringify(filters.query);
  // what was shown before stays on screen (dimmed) while a new filter loads; reopening a filter re-reads it
  const { data, currentData, isLoading, isFetching, isError, refetch } = useGetAllOrdersQuery(filters.query, { refetchOnMountOrArgChange: true });
  const isUpdating = isFetching && !currentData;
  const [selectedOrderIds, setSelectedOrderIds] = useTickedRows(listKey, data?.data);

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [isModalVisible, setIsModalVisible] = useState(false);

  const [invoiceOrderId, setInvoiceOrderId] = useState<string | null>(null);
  const [isInvoiceVisible, setIsInvoiceVisible] = useState(false);

  const [loadingInvoiceId, setLoadingInvoiceId] = useState<string | null>(null);

  const [orderToDelete, setOrderToDelete] = useState<{ id: string; invoice: string } | null>(null);
  const [isBulkDeleteModalOpen, setIsBulkDeleteModalOpen] = useState(false);

  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  // ✅ Profit Editor Modal State
  const [profitEditorOrder, setProfitEditorOrder] = useState<Order | null>(null);
  const [isProfitEditorVisible, setIsProfitEditorVisible] = useState(false);

  // ✅ Enhanced Backfill Hook (Supports manual selection & filtered list sync)
  const [backfillCosts, { isLoading: isBackfilling }] = useBackfillHistoricalCostsMutation();

  const handleBackfill = async () => {
    try {
      const payload: { orderIds?: string[] } = {};

      if (selectedOrderIds.length > 0) {
        payload.orderIds = selectedOrderIds;
      } else if (orders.length > 0) {
        payload.orderIds = orders.map((o) => o.id);
      }

      const res = await backfillCosts(payload).unwrap();
      toast.success(res?.message || "Profits synced successfully!");
      refetch();
    } catch (e) {
      toast.error(apiErrorMessage(e, "Failed to sync profits"));
    }
  };

  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);
  const [updatingPaymentId, setUpdatingPaymentId] = useState<string | null>(null);

  const [updateOrderStatus] = useUpdateOrderStatusMutation();
  const [updatePaymentStatus] = useUpdatePaymentStatusMutation();
  const [deleteOrder, { isLoading: isDeleting }] = useDeleteOrderMutation();

  const [sendToSteadfast] = useSendOrderToSteadfastMutation();
  const [sendingOrderId, setSendingOrderId] = useState<string | null>(null);

  const { data: invoiceData } = useGetOrderByIdQuery(invoiceOrderId || "", { skip: !invoiceOrderId });
  const invoiceOrder: IOrderData | undefined = invoiceData?.data;

  useEffect(() => {
    if (invoiceOrder && isInvoiceVisible) {
      setLoadingInvoiceId(null);
    }
  }, [invoiceOrder, isInvoiceVisible]);

  const handleOpenInvoice = (orderId: string) => {
    setLoadingInvoiceId(orderId);
    setInvoiceOrderId(null);
    setIsInvoiceVisible(false);

    setTimeout(() => {
      setInvoiceOrderId(orderId);
      setIsInvoiceVisible(true);
    }, 50);
  };

  // the rows arrive filtered, sorted and cut into pages by the backend
  const orders: Order[] = useMemo(() => data?.data || [], [data]);
  const meta = data?.meta;

  // Ticked rows: the cards show their totals instead of the whole list's.
  const tickedRows = useMemo(() => {
    const ids = new Set(selectedOrderIds);
    return orders.filter((r) => ids.has(r.id));
  }, [selectedOrderIds, orders]);
  const ticking = tickedRows.length > 0;
  const shownSummary = ticking ? summaryOfRows(tickedRows) : data?.summary ?? EMPTY_SUMMARY;
  const shownProfit = ticking ? profitOfRows(tickedRows) : data?.summary?.totalProfit ?? 0;

  const toggleSort = (field: SortField) =>
    filters.set(field === values.sort ? { dir: values.dir === "asc" ? "desc" : "asc" } : { sort: field, dir: "desc" });

  const renderSortIcon = (field: SortField) => {
    if (values.sort !== field) return <ArrowUpDown className="w-3.5 h-3.5 ml-1 inline text-gray-400" />;
    return values.dir === "asc" ? <ArrowUp className="w-3.5 h-3.5 ml-1 inline text-[#FB923C]" /> : <ArrowDown className="w-3.5 h-3.5 ml-1 inline text-[#FB923C]" />;
  };

  const askReturnCharge = useCourierReturnPrompt();
  const handleUpdateStatus = async (id: string, nextStatus: string, order?: Order) => {
    const extra = await askReturnCharge(order, nextStatus);
    if (extra === null) return; // closed the question: change nothing
    try {
      setUpdatingStatusId(id);
      const res = await updateOrderStatus({ id, status: nextStatus, ...(extra || {}) }).unwrap();
      if (!res?.success) toast.error("Failed to update order");
    } catch {
      toast.error("Error updating order");
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleUpdatePayment = async (id: string, isPaid: boolean) => {
    try {
      setUpdatingPaymentId(id);
      const res = await updatePaymentStatus({ id, isPaid }).unwrap();
      if (!res?.success) toast.error("Failed to update payment");
    } catch {
      toast.error("Error updating payment");
    } finally {
      setUpdatingPaymentId(null);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!orderToDelete) return;
    try {
      const res = await deleteOrder(orderToDelete.id).unwrap();
      if (res?.success) {
        toast.success(`Order #${orderToDelete.invoice} deleted successfully`);
      } else {
        toast.error("Failed to delete order");
      }
    } catch (e) {
      toast.error(apiErrorMessage(e, "Error deleting order"));
    } finally {
      setOrderToDelete(null);
    }
  };

  const handleBulkDeleteConfirm = async () => {
    try {
      let successCount = 0;
      for (const id of selectedOrderIds) {
        try {
          await deleteOrder(id).unwrap();
          successCount++;
        } catch {
          // continue
        }
      }
      toast.success(`Successfully deleted ${successCount} order(s)`);
      setSelectedOrderIds([]);
    } catch {
      toast.error("Error performing bulk deletion");
    } finally {
      setIsBulkDeleteModalOpen(false);
    }
  };

  const confirmRebook = useConfirm();
  const handleSendToSteadfast = async (orderId: string, invoice: string, force = false): Promise<void> => {
    try {
      setSendingOrderId(orderId);
      const res = await sendToSteadfast({ orderId, force }).unwrap();
      if (res?.success) {
        toast.success(`Order #${invoice} successfully sent to Steadfast!`);
      } else {
        toast.error("Failed to send order to Steadfast");
      }
    } catch (err) {
      // Already booked: a second booking means a second parcel and a second delivery charge
      if (apiErrorStatus(err) === 409 && !force) {
        setSendingOrderId(null);
        const again = await confirmRebook({ title: `#${invoice} is already with Steadfast`, description: `${apiErrorMessage(err, '')} Booking again creates a new parcel and a new delivery charge.`, confirmText: 'Book again', danger: true });
        if (again) return handleSendToSteadfast(orderId, invoice, true);
        return;
      }
      toast.error(apiErrorMessage(err, "Error submitting order to Steadfast"));
    } finally {
      setSendingOrderId(null);
    }
  };

  const handleSelectAll = () => {
    if (selectedOrderIds.length === orders.length) {
      setSelectedOrderIds([]);
    } else {
      setSelectedOrderIds(orders.map((o) => o.id));
    }
  };

  const toggleSelectOrder = (id: string) => {
    setSelectedOrderIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handlePrint = () => window.print();

  const methodLabel = paymentMethodLabel;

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

  const openDetails = (order: { id: string; orderSource?: string | null }) => {
    if (isManual(order)) setSaleDetailsId(order.id);
    else {
      setSelectedOrderId(order.id);
      setIsModalVisible(true);
    }
  };
  const openEdit = (order: { id: string; orderSource?: string | null }) => {
    if (isManual(order)) setEditingSaleId(order.id);
    else {
      setEditingOrderId(order.id);
      setIsEditModalOpen(true);
    }
  };

  return (
    <div className="w-full min-h-screen bg-gray-50/40 px-2 py-2 sm:px-3 space-y-2">
      <OrderFilterBar state={filters} counts={data?.counts} />

      <OrderResultBar
        state={filters}
        noun="order"
        total={meta?.total}
        isUpdating={isUpdating}
        isFetching={isFetching}
        onRefresh={refetch}
        menu={
          <>
            <DropdownMenuItem className="py-2 text-xs" onClick={handlePrint}>Print this page</DropdownMenuItem>
            {isSuperAdmin && (
              <DropdownMenuItem className="py-2 text-xs" onClick={handleBackfill} disabled={isBackfilling}>
                Sync old profits {selectedOrderIds.length > 0 ? `(${selectedOrderIds.length} ticked)` : "(this page)"}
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
        onUntick={() => setSelectedOrderIds([])}
        actions={
          isSuperAdmin && (
            <Button variant="destructive" size="sm" onClick={() => setIsBulkDeleteModalOpen(true)} className="h-8 bg-rose-600 px-2.5 text-xs text-white hover:bg-rose-700">
              <Trash2 className="h-3.5 w-3.5" /> Delete ({selectedOrderIds.length})
            </Button>
          )
        }
      />

      {/* TABLE CONTAINER */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        {isError ? (
          <div className="px-4 py-10 text-center">
            <p className="text-sm font-semibold text-gray-900">The orders could not be loaded</p>
            <button type="button" onClick={() => refetch()} className="mt-2 h-9 rounded-md border border-gray-300 bg-white px-3 text-xs font-semibold text-gray-700 hover:bg-gray-50">Try again</button>
          </div>
        ) : !isLoading && orders.length === 0 ? (
          <NoOrders state={filters} noun="order" />
        ) : (
        <>
        {/* PHONE: cards */}
        <MobileCardList
          className={cn("bg-gray-50/60 p-2 transition-opacity duration-200", isUpdating && "pointer-events-none opacity-50")}
          isLoading={isLoading}
        >
          {orders.map((order) => {
            const m = getOrderRowMoney(order);
            const isSelected = selectedOrderIds.includes(order.id);
            const phone = order.shipping?.phone || order.customer?.phone;
            const items = m.orderItems;
            const when = order.orderTime ? new Date(order.orderTime) : null;
            const itemsText = items.length === 0
              ? "No items"
              : items.slice(0, 2).map((it) => `${it.quantity ?? it.qty ?? 1}× ${it.name || it.product?.name || "Product"}${it.size ? ` ${it.size}${it.unit || ""}` : ""}`).join(", ") + (items.length > 2 ? ` +${items.length - 2} more` : "");
            return (
              <MobileCard
                key={order.id}
                selected={isSelected}
                onOpen={() => { openDetails(order); }}
                leading={
                  <button
                    type="button"
                    aria-label={isSelected ? "Unselect order" : "Select order"}
                    onClick={() => toggleSelectOrder(order.id)}
                    className="flex h-8 w-8 items-center justify-center rounded-md text-gray-400"
                  >
                    {isSelected ? <CheckSquare className="h-5 w-5 text-[#FB923C]" /> : <Square className="h-5 w-5" />}
                  </button>
                }
                title={
                  <span>
                    #{order.invoice} · {order.shipping?.name || order.customer?.name || order.name || "Guest"}
                    <CustomerBadge badge={order.customerProfile} className="ml-1.5" />
                    {isManual(order) ? (
                      <span className="ml-1.5 rounded bg-violet-100 px-1 py-0.5 align-middle text-[10px] font-bold uppercase text-violet-800">
                        {SOURCE_LABEL[String(order.orderSource)] || "Manual"}
                      </span>
                    ) : null}
                  </span>
                }
                subtitle={when ? `${when.toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}, ${when.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true })} · ${order.shipping?.district || "No district"}` : "No date"}
                badge={
                  <Badge className={`${statusBadgeClass(order.status)} text-[10px] px-2 py-0.5`}>
                    {updatingStatusId === order.id ? <Loader2 className="h-3 w-3 animate-spin" /> : order.status}
                  </Badge>
                }
                actions={
                  <>
                    <OrderMessageButton order={order} compact />
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="sm" className="h-10 flex-1 text-xs" disabled={updatingStatusId === order.id}>
                          Status
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start">
                        {STATUS_OPTIONS.map((st) => (
                          <DropdownMenuItem key={st} onClick={() => handleUpdateStatus(order.id, st, order)} className="py-2.5 text-sm">
                            <span className={`mr-2 inline-block rounded px-1.5 py-0.5 text-[10px] font-bold text-white ${statusBadgeClass(st)}`}>{st}</span>
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                    <Button
                      size="sm"
                      disabled={updatingPaymentId === order.id}
                      onClick={() => handleUpdatePayment(order.id, !order.isPaid)}
                      className={cn("h-10 flex-1 text-xs font-bold text-white", order.isPaid ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700")}
                    >
                      {updatingPaymentId === order.id ? <Loader2 className="h-4 w-4 animate-spin" /> : order.isPaid ? "PAID" : "DUE"}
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
                        <DropdownMenuItem className="py-2.5" onClick={() => { openDetails(order); }}>
                          <Eye className="mr-2 h-4 w-4" /> View details
                        </DropdownMenuItem>
                        <DropdownMenuItem className="py-2.5" onClick={() => { openEdit(order); }}>
                          <Pencil className="mr-2 h-4 w-4" /> Edit order
                        </DropdownMenuItem>
                        <DropdownMenuItem className="py-2.5" disabled={loadingInvoiceId === order.id} onClick={() => handleOpenInvoice(order.id)}>
                          <Download className="mr-2 h-4 w-4" /> Invoice PDF
                        </DropdownMenuItem>
                        {!order.consignmentId && order.orderSource !== "SHOWROOM" && (
                          <DropdownMenuItem className="py-2.5" disabled={sendingOrderId === order.id} onClick={() => handleSendToSteadfast(order.id, order.invoice)}>
                            <Truck className="mr-2 h-4 w-4" /> Send to Steadfast
                          </DropdownMenuItem>
                        )}
                        {isSuperAdmin && (
                          <DropdownMenuItem className="py-2.5" onClick={() => { setProfitEditorOrder(order); setIsProfitEditorVisible(true); }}>
                            <TrendingUp className="mr-2 h-4 w-4" /> Profit details
                          </DropdownMenuItem>
                        )}
                        {isSuperAdmin && (
                          <DropdownMenuItem className="py-2.5 text-rose-600" onClick={() => setOrderToDelete({ id: order.id, invoice: order.invoice })}>
                            <Trash2 className="mr-2 h-4 w-4" /> Delete order
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </>
                }
              >
                <MobileField label="Items" full>
                  <PreOrderBadge show={items.some((it) => it.isPreOrder)} className="mr-1" />
                  <span className={cn(m.isCanceledOrReturned && "line-through text-gray-400")}>{itemsText}</span>
                </MobileField>
                {hasExchange(order) ? (
                  <MobileField label="Exchange" full>
                    <ExchangeBadge order={order} detail />
                  </MobileField>
                ) : null}
                <MobileField label="Total (COD)">৳{m.codOrTotalAmount.toLocaleString('en-US', { maximumFractionDigits: 2 })} · {methodLabel(order.method)}</MobileField>
                <MobileField label="You receive"><span className={cn("font-bold", m.rcvColorClass)}>৳{m.netReceivable.toLocaleString('en-US', { maximumFractionDigits: 2 })}</span></MobileField>
                {isSuperAdmin && (
                  <MobileField label="Net profit">
                    <span className={cn("font-bold", m.totalOrderProfit >= 0 ? "text-emerald-700" : "text-rose-600")}>
                      {m.orderItemCosts.length ? `৳${m.totalOrderProfit.toLocaleString('en-US', { maximumFractionDigits: 2 })}` : "—"}
                    </span>
                  </MobileField>
                )}
                {order.consignmentId && <MobileField label="Courier">#{order.consignmentId}</MobileField>}
                {order.shipping?.address && <MobileField label="Address" full>{order.shipping.address}</MobileField>}
                {order.additionalNotes ? (
                  <MobileField label="Notes" full>
                    <span className="whitespace-pre-wrap text-amber-900">{order.additionalNotes}</span>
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
                    {selectedOrderIds.length > 0 && selectedOrderIds.length === orders.length ? (
                      <CheckSquare className="w-4 h-4 text-[#FB923C]" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                  </button>
                </TableHead>
                <TableHead className="font-bold py-2.5 text-xs">Invoice</TableHead>
                <TableHead onClick={() => toggleSort("orderTime")} className="cursor-pointer select-none font-bold py-2.5 text-xs">
                  <div className="flex items-center">Order Time {renderSortIcon("orderTime")}</div>
                </TableHead>
                <TableHead className="font-bold py-2.5 text-xs">Customer & Contact</TableHead>
                <TableHead className="font-bold py-2.5 text-xs">Shipping Details</TableHead>
                <TableHead className="font-bold py-2.5 text-xs">Ordered Products</TableHead>

                <TableHead onClick={() => toggleSort("amount")} className="cursor-pointer select-none font-bold py-2.5 text-xs">
                  <div className="flex items-center">COD {renderSortIcon("amount")}</div>
                </TableHead>

                <TableHead className="font-bold py-2.5 text-xs">Bill / Cash</TableHead>

                {/* 🔒 Super Admin Net Profit Column Header */}
                {isSuperAdmin && (
                  <TableHead className="font-bold py-2.5 text-xs text-emerald-700">Net Profit</TableHead>
                )}

                <TableHead onClick={() => toggleSort("status")} className="cursor-pointer select-none font-bold py-2.5 text-xs">
                  <div className="flex items-center">Status {renderSortIcon("status")}</div>
                </TableHead>
                <TableHead className="font-bold py-2.5 text-xs">Payment</TableHead>
                <TableHead className="text-right font-bold pr-3 py-2.5 text-xs w-[1%] whitespace-nowrap">Action</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody className="divide-y divide-gray-100">
              {isLoading ? (
                [...Array(6)].map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={isSuperAdmin ? 12 : 11} className="py-3">
                      <Skeleton className="w-full h-6 my-0.5 rounded-md" />
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                orders.map((order) => {
                  const isSelected = selectedOrderIds.includes(order.id);
                  const isThisRowLoading = loadingInvoiceId === order.id;
                  const {
                    orderItems, shipping, productBill, courierDeliveryCharge, isShippingIncludedInCod, isCod, codCharge,
                    codOrTotalAmount, isCanceledOrReturned, netReceivable, rcvColorClass, orderItemCosts, totalOrderProfit,
                  } = getOrderRowMoney(order);
                  const rcvDisplayClass = `font-black text-xs ${rcvColorClass}`;

                  return (
                    <TableRow key={order.id} className={`hover:bg-gray-50/85 transition-colors ${isSelected ? "bg-orange-50/40" : ""}`}>
                      <TableCell className="text-center align-top py-3">
                        <button onClick={() => toggleSelectOrder(order.id)} className="inline-flex items-center text-gray-400 hover:text-gray-900">
                          {isSelected ? <CheckSquare className="w-4 h-4 text-[#FB923C]" /> : <Square className="w-4 h-4" />}
                        </button>
                      </TableCell>

                      <TableCell className="font-bold align-top py-3 text-xs">
                        <div className="flex flex-col gap-0.5">
                          <div>
                            <button
                              type="button"
                              onClick={() => openEdit(order)}
                              className="text-blue-600 hover:underline font-bold text-left cursor-pointer"
                            >
                              #{order.invoice}
                              <ExchangeBadge order={order} />
                              <PreOrderBadge show={orderItems.some((it) => it.isPreOrder)} className="ml-1" />
                              {isManual(order) ? (
                                <span className="ml-1 rounded bg-violet-100 px-1 py-0.5 align-middle text-[10px] font-bold uppercase text-violet-800">
                                  {SOURCE_LABEL[String(order.orderSource)] || "Manual"}
                                </span>
                              ) : null}
                            </button>
                          </div>
                          <div>
                            {order.consignmentId ? (
                              // no tracking link saved: show the number without a broken "null" link
                              order.trackingLink ? (
                                <Link target="_blank" href={order.trackingLink} className="text-xs text-emerald-700 border border-emerald-200 px-1 py-0.2 rounded font-mono truncate max-w-30" title={order.trackingCode ?? undefined}>
                                  {order.consignmentId}
                                  <ArrowUpRight className="w-3 h-3 inline-block ml-0.5" />
                                </Link>
                              ) : (
                                <span className="text-xs text-emerald-700 border border-emerald-200 px-1 py-0.2 rounded font-mono" title={order.trackingCode ?? undefined}>{order.consignmentId}</span>
                              )
                            ) : null}
                          </div>
                        </div>
                      </TableCell>

                      <TableCell className="text-gray-600 text-xs whitespace-nowrap align-top py-3 font-medium">
                        {order.orderTime ? (
                          <>
                            <div className="font-semibold text-gray-900">
                              {new Date(order.orderTime).toLocaleDateString("en-GB", {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              })}
                            </div>
                            <div className="text-[11px] text-gray-500">
                              {new Date(order.orderTime).toLocaleTimeString("en-GB", {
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

                      <TableCell className="text-gray-900 align-top py-3 max-w-[170px]">
                        <div className="font-bold text-[13px] truncate text-gray-900" title={order.shipping?.name || order.customer?.name || "Guest"}>
                          {order.shipping?.name || order.customer?.name || "Guest"}
                        </div>
                        <CustomerBadge badge={order.customerProfile} className="mt-0.5" />

                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-xs text-gray-700 font-semibold truncate">
                            {order.shipping?.phone || order.customer?.phone || "No phone"}
                          </span>
                          {(order.shipping?.phone || order.customer?.phone) && (
                            <a
                              href={`tel:${order.shipping?.phone || order.customer?.phone}`}
                              className="inline-flex items-center justify-center p-1 rounded-md bg-green-50 text-green-700 hover:bg-green-100 transition-colors flex-shrink-0"
                              title="Call Customer"
                            >
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                              </svg>
                            </a>
                          )}
                        </div>

                        {order.customer?.email && !order.customer.email.toLowerCase().includes("guest") && (
                          <div className="text-[10px] text-gray-500 truncate mt-0.5" title={order.customer.email}>{order.customer.email}</div>
                        )}
                      </TableCell>

                      <TableCell className="align-top py-3 max-w-[230px]">
                        <div className="flex items-start justify-between gap-1">
                          <span className="block max-w-[170px] line-clamp-2 overflow-hidden text-ellipsis whitespace-normal break-words text-xs font-medium text-gray-900" title={order.shipping?.address || "No address provided"}>
                            {order.shipping?.address || "No address"}
                          </span>
                          {order.shipping?.address && (
                            <a
                              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${order.shipping.address}, ${order.shipping.district || ""}`)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center justify-center p-1 rounded-md bg-blue-50 text-blue-600 hover:bg-blue-100 transition-colors flex-shrink-0 mt-0.5"
                              title="Search Address on Google Maps"
                            >
                              <MapPin className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>

                        <div className="text-[11px] text-gray-600 font-semibold mt-1 flex items-center gap-1">
                          <span className="text-gray-900">{order.shipping?.district || "N/A"}</span>
                        </div>

                        {order.additionalNotes && (
                          <div className="text-[10px] bg-amber-50 text-amber-900 border border-amber-200 rounded px-1.5 py-0.2 mt-0.5 flex items-center gap-1 truncate font-medium" title={order.additionalNotes}>
                            <FileText className="w-3 h-3 text-amber-600 shrink-0" />
                            <span className="truncate">Note: {order.additionalNotes}</span>
                          </div>
                        )}
                      </TableCell>

                      <TableCell className="align-top py-3 max-w-[260px]">
                        {orderItems.length > 0 ? (
                          <div className="space-y-1">
                            {orderItems.map((item, idx: number) => {
                              const productName = item.name || item.product?.name || "Product";
                              const itemSize = item.size ? `(${item.size}` : "";
                              const itemUnit = item.unit ? `${item.unit})` : "";
                              const itemQty = item.quantity ?? item.qty ?? 1;
                              const itemPrice = item.price || item.amount || 0;
                              const slug = generateSlug(productName);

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

                      <TableCell className="font-bold text-gray-900 whitespace-nowrap align-top py-3 text-xs">
                        <div>{codOrTotalAmount} BDT</div>
                        <div className="text-[10px] text-gray-600 uppercase font-semibold mt-0.5">
                          {methodLabel(order.method)}
                        </div>
                        <div className="text-[10px] text-gray-500">
                          {shipping > 0 ? null : "Free Shipping"}
                        </div>
                      </TableCell>

                      <TableCell className="align-top py-3 whitespace-nowrap text-xs">
                        <div className="space-y-0.5 bg-gray-50/80 p-2 rounded-lg border border-gray-200/70">
                          <div className="flex items-center justify-between gap-1">
                            <div className={cn("font-bold text-[11px]", isCanceledOrReturned ? "line-through text-gray-400" : "text-gray-900")}>
                              Bill: ৳{productBill}
                            </div>
                            <div className={`border-t border-gray-200 ${rcvDisplayClass}`}>
                              ৳{netReceivable}
                            </div>
                          </div>
                          <div className="text-[10px] text-gray-500">
                            {isShippingIncludedInCod ? (
                              <span className="text-gray-500">Delivery: ৳{courierDeliveryCharge}</span>
                            ) : (
                              <span className="text-rose-600">Delivery: -৳{courierDeliveryCharge}</span>
                            )}
                          </div>
                          {isCod && codCharge > 0 && !isCanceledOrReturned && (
                            <div className="text-[10px] text-rose-600">
                              COD (1%): -৳{codCharge}
                            </div>
                          )}
                        </div>
                      </TableCell>

                      {/* 🔒 Super Admin Net Profit Cell */}
                      {isSuperAdmin && (
                        <TableCell className="align-top py-3 whitespace-nowrap text-xs">
                          <div
                            onClick={() => {
                              setProfitEditorOrder(order);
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
                              {orderItemCosts.length > 0 ? `৳${totalOrderProfit.toLocaleString('en-US', { maximumFractionDigits: 2 })}` : 'Edit'}
                            </span>
                          </div>
                        </TableCell>
                      )}

                      <TableCell className="align-top py-3">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Badge className={`${statusBadgeClass(order.status)} cursor-pointer transition-transform active:scale-95 text-[10px] px-2 py-0.5`}>
                              {updatingStatusId === order.id ? (
                                <span className="inline-flex items-center gap-1">
                                  <Loader2 className="w-3 h-3 animate-spin" /> Saving
                                </span>
                              ) : (
                                order.status
                              )}
                            </Badge>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="start">
                            {STATUS_OPTIONS.map((s) => (
                              <DropdownMenuItem
                                key={s}
                                disabled={updatingStatusId === order.id}
                                onClick={() => handleUpdateStatus(order.id, s, order)}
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

                      <TableCell className="align-top py-3">
                        <Badge
                          onClick={() => {
                            if (updatingPaymentId === order.id) return;
                            handleUpdatePayment(order.id, !order.isPaid);
                          }}
                          className={`${order.isPaid ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700"} text-white cursor-pointer transition-transform active:scale-95 text-[10px] px-2 py-0.5 font-bold`}
                        >
                          {updatingPaymentId === order.id ? (
                            <span className="inline-flex items-center gap-1">
                              <Loader2 className="w-3 h-3 animate-spin" />
                            </span>
                          ) : order.isPaid ? (
                            "PAID"
                          ) : (
                            "DUE"
                          )}
                        </Badge>
                      </TableCell>

                      <TableCell className="text-right pr-2 align-top py-3 whitespace-nowrap">
                        <div className="inline-flex justify-end items-center gap-1">
                          <OrderMessageButton order={order} compact />
                          {!order.consignmentId && order.orderSource !== "SHOWROOM" ? (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-green-600 hover:bg-green-50"
                              disabled={sendingOrderId === order.id}
                              onClick={() => handleSendToSteadfast(order.id, order.invoice)}
                              title="Send to Steadfast Courier"
                            >
                              {sendingOrderId === order.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-green-600" />
                              ) : (
                                <Truck className="w-3.5 h-3.5" />
                              )}
                            </Button>
                          ) : (
                            <span className="w-7 h-7 inline-block" />
                          )}

                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-blue-600 hover:bg-blue-50"
                            disabled={isThisRowLoading}
                            onClick={() => handleOpenInvoice(order.id)}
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
                            onClick={() => { openDetails(order); }}
                            title="View Details"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </Button>

                          {isSuperAdmin && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-rose-600 hover:bg-rose-50"
                              onClick={() => setOrderToDelete({ id: order.id, invoice: order.invoice })}
                              title="Delete Order"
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
                Page <span className="font-bold text-gray-900">{meta.page}</span> of <span className="font-bold text-gray-900">{meta.totalPage || 1}</span> (Total <span className="font-bold text-gray-900">{meta.total}</span> orders)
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
      <AlertDialog open={!!orderToDelete} onOpenChange={(open) => { if (!open && !isDeleting) setOrderToDelete(null); }}>
        <AlertDialogContent className="rounded-xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete order <span className="font-semibold text-gray-900">#{orderToDelete?.invoice}</span> and unlink associated cart items. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => { e.preventDefault(); handleDeleteConfirm(); }}
              disabled={isDeleting}
              className="bg-rose-600 hover:bg-rose-700 text-white"
            >
              {isDeleting ? <span className="flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Deleting...</span> : "Delete Order"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={isBulkDeleteModalOpen} onOpenChange={setIsBulkDeleteModalOpen}>
        <AlertDialogContent className="rounded-xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {selectedOrderIds.length} Selected Orders?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete <span className="font-semibold text-gray-900">{selectedOrderIds.length} orders</span> at once. This action is irreversible.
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
      <OrderDetailsModal orderId={selectedOrderId || ""} visible={isModalVisible} onClose={() => setIsModalVisible(false)} />

      <SaleDetailsModal saleId={saleDetailsId || ""} visible={!!saleDetailsId} onClose={() => setSaleDetailsId(null)} />
      <EditSaleModal
        saleId={editingSaleId}
        visible={!!editingSaleId}
        onClose={() => setEditingSaleId(null)}
        onSuccess={() => refetch()}
      />

      <EditOrderModal
        orderId={editingOrderId}
        visible={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setEditingOrderId(null);
        }}
      />

      {/* ✅ Interactive Order Profit Editor Modal */}
      {profitEditorOrder && (
        <OrderProfitEditorModal
          sale={profitEditorOrder}
          visible={isProfitEditorVisible}
          onClose={() => {
            setIsProfitEditorVisible(false);
            setProfitEditorOrder(null);
          }}
          onSuccess={() => {
            refetch();
          }}
        />
      )}

      <OrderInvoice
        order={invoiceOrder}
        visible={isInvoiceVisible}
        onClose={() => {
          setIsInvoiceVisible(false);
          setInvoiceOrderId(null);
          setLoadingInvoiceId(null);
        }}
      />
    </div>
  );
};

export default OrderList;