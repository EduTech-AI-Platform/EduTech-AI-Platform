import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, CheckCircle2, Clock, RefreshCw, Wallet, XCircle } from "lucide-react";
import { toast } from "sonner";
import ActionButton from "@/shared/components/datatable/common/ActionButton";
import { useProTable } from "@/shared/components/datatable/hook/useProTable";
import { ProTable } from "@/shared/components/datatable/ProTable";
import { PageScaffold } from "@/shared/components/page/PageScaffold";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { formatVnd, paymentApi } from "../../api/payment.api";
import { entityConfig as paymentEntityConfig } from "../../crud-configs/payment.config";
import type { PaymentOrder } from "../../types/payment.types";

export default function PaymentHistoryPage() {
  const queryClient = useQueryClient();

  const table = useProTable(paymentEntityConfig.api, paymentEntityConfig.schema, {
    defaultSort: paymentEntityConfig.defaultSort,
    permissionOverrides: paymentEntityConfig.permissionOverrides,
  });

  const summaryQuery = useQuery({
    queryKey: ["payment-orders-summary"],
    queryFn: paymentApi.getSummary,
  });

  const refreshAll = () => {
    void queryClient.invalidateQueries({ queryKey: [paymentEntityConfig.schema.entityName] });
    void summaryQuery.refetch();
  };

  const syncMutation = useMutation({
    mutationFn: (orderCode: number) => paymentApi.syncOrderStatus(orderCode),
    onSuccess: (updated) => {
      toast.success(`Synced order #${updated.orderCode}: ${updated.status}`);
      void queryClient.invalidateQueries({ queryKey: [paymentEntityConfig.schema.entityName] });
      void queryClient.invalidateQueries({ queryKey: ["payment-orders-summary"] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Failed to sync payment status");
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (orderCode: number) =>
      paymentApi.cancelOrder(orderCode, "Cancelled by admin"),
    onSuccess: (_data, orderCode) => {
      toast.success(`Cancelled payment order #${orderCode}`);
      void queryClient.invalidateQueries({ queryKey: [paymentEntityConfig.schema.entityName] });
      void queryClient.invalidateQueries({ queryKey: ["payment-orders-summary"] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Failed to cancel payment order");
    },
  });

  const summary = summaryQuery.data;
  const failedOrCancelledCount =
    (summary?.cancelledOrders ?? 0) +
    (summary?.failedOrders ?? 0) +
    (summary?.expiredOrders ?? 0);

  return (
    <PageScaffold
      fill
      className="pb-0 overflow-hidden"
      pathName={{ payments: "Payment History" }}
      title="Payment History"
      description="Track course payment transactions, statuses, and PayOS / VNPay Sandbox fallback records."
    >
      <div className="flex flex-col gap-4 h-full min-h-0">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 shrink-0">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-1.5 pt-3.5 px-4">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                Total Revenue (Paid)
              </CardTitle>
              <Wallet className="h-4 w-4 text-emerald-600" />
            </CardHeader>
            <CardContent className="pb-3.5 px-4">
              {summaryQuery.isLoading ? (
                <Skeleton className="h-6 w-28" />
              ) : (
                <div className="text-xl font-bold text-emerald-700">
                  {formatVnd(summary?.totalPaidAmount ?? 0)}
                </div>
              )}
              <p className="text-xs text-muted-foreground mt-0.5">
                {summary?.totalOrders ?? 0} total orders
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-1.5 pt-3.5 px-4">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                Paid Orders
              </CardTitle>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </CardHeader>
            <CardContent className="pb-3.5 px-4">
              {summaryQuery.isLoading ? (
                <Skeleton className="h-6 w-14" />
              ) : (
                <div className="text-xl font-bold">{summary?.paidOrders ?? 0}</div>
              )}
              <p className="text-xs text-muted-foreground mt-0.5">
                PayOS: {summary?.payosOrders ?? 0} · VNPay: {summary?.vnpaySandboxOrders ?? 0}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-1.5 pt-3.5 px-4">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                Pending Orders
              </CardTitle>
              <Clock className="h-4 w-4 text-amber-600" />
            </CardHeader>
            <CardContent className="pb-3.5 px-4">
              {summaryQuery.isLoading ? (
                <Skeleton className="h-6 w-14" />
              ) : (
                <div className="text-xl font-bold text-amber-700">
                  {summary?.pendingOrders ?? 0}
                </div>
              )}
              <p className="text-xs text-muted-foreground mt-0.5">
                Awaiting payment confirmation
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-1.5 pt-3.5 px-4">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                Cancelled / Failed
              </CardTitle>
              <XCircle className="h-4 w-4 text-rose-600" />
            </CardHeader>
            <CardContent className="pb-3.5 px-4">
              {summaryQuery.isLoading ? (
                <Skeleton className="h-6 w-14" />
              ) : (
                <div className="text-xl font-bold text-rose-700">
                  {failedOrCancelledCount}
                </div>
              )}
              <p className="text-xs text-muted-foreground mt-0.5">
                Cancelled: {summary?.cancelledOrders ?? 0} · Failed: {summary?.failedOrders ?? 0}
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="flex-1 min-h-0">
          <ProTable<PaymentOrder>
            table={table}
            formAppearance="management"
            toolbarLayout="management"
            mode="default"
            headerActions={
              <ActionButton
                onClick={refreshAll}
                tooltip="Refresh payment orders"
                title="Refresh"
                variant="outline"
                icon={<RefreshCw size={15} />}
              />
            }
            extraRowActions={(row) =>
              row.status === "PENDING" ? (
                <>
                  <ActionButton
                    onClick={() => syncMutation.mutate(row.orderCode)}
                    tooltip="Sync status with payment gateway"
                    variant="ghost"
                    icon={<RefreshCw size={15} />}
                  />
                  <ActionButton
                    onClick={() => cancelMutation.mutate(row.orderCode)}
                    tooltip="Cancel pending order"
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    icon={<Ban size={15} />}
                  />
                </>
              ) : null
            }
          />
        </div>
      </div>
    </PageScaffold>
  );
}
