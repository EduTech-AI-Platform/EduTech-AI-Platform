import { useCallback } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, CheckCircle2, Clock, RefreshCw, Wallet, XCircle } from "lucide-react";
import { toast } from "sonner";
import ActionButton from "@/shared/components/datatable/common/ActionButton";
import { useProTable } from "@/shared/components/datatable/hook/useProTable";
import { ProTable } from "@/shared/components/datatable/ProTable";
import { PageScaffold } from "@/shared/components/page/PageScaffold";
import { Badge } from "@/shared/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { formatVnd, paymentApi } from "../../api/payment.api";
import { entityConfig as paymentEntityConfig } from "../../crud-configs/payment.config";
import type { PaymentOrder } from "../../types/payment.types";

export default function PaymentHistoryPage() {
  const queryClient = useQueryClient();
  const { activeRole } = usePermissions();

  const table = useProTable(paymentEntityConfig.api, paymentEntityConfig.schema, {
    defaultSort: paymentEntityConfig.defaultSort,
    permissionOverrides: paymentEntityConfig.permissionOverrides,
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });

  const summaryQuery = useQuery({
    queryKey: ["payment-orders-summary"],
    queryFn: paymentApi.getSummary,
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
  const methodsQuery = useQuery({
    queryKey: ["payment-methods"],
    queryFn: () => paymentApi.listMethods(),
  });

  const refreshAll = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: [paymentEntityConfig.schema.entityName] });
    void queryClient.invalidateQueries({ queryKey: ["payment-orders-summary"] });
  }, [queryClient]);

  const syncMutation = useMutation({
    mutationFn: (orderCode: number) => paymentApi.syncOrderStatus(orderCode),
    onSuccess: (updated) => {
      toast.success(`Synced order #${updated.orderCode}: ${updated.status}`);
      refreshAll();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Failed to sync payment status");
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (orderCode: number) =>
      paymentApi.cancelOrder(
        orderCode,
        activeRole?.toUpperCase() === "ADMIN" ? "Cancelled by admin" : "Cancelled by user",
      ),
    onSuccess: (_data, orderCode) => {
      toast.success(`Cancelled payment order #${orderCode}`);
      refreshAll();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Failed to cancel payment order");
    },
  });

  const methods = methodsQuery.data ?? [];
  const summary = summaryQuery.data;
  const failedOrCancelledCount =
    (summary?.cancelledOrders ?? 0) +
    (summary?.failedOrders ?? 0) +
    (summary?.expiredOrders ?? 0);

  return (
    <PageScaffold
      fill
      className="pb-2 overflow-hidden"
      pathName={{ payments: "Payment History" }}
      title="Payment History"
      description={paymentEntityConfig.page?.description}
    >
      <div className="flex flex-col gap-2.5 h-full min-h-0">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 shrink-0">
          <Card className="gap-1.5 py-3 shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between px-4 py-0">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                Total Revenue (Paid)
              </CardTitle>
              <Wallet className="h-4 w-4 text-emerald-600" />
            </CardHeader>
            <CardContent className="px-4 py-0">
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

          <Card className="gap-1.5 py-3 shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between px-4 py-0">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                Paid Orders
              </CardTitle>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </CardHeader>
            <CardContent className="px-4 py-0">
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

          <Card className="gap-1.5 py-3 shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between px-4 py-0">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                Pending Orders
              </CardTitle>
              <Clock className="h-4 w-4 text-amber-600" />
            </CardHeader>
            <CardContent className="px-4 py-0">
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

          <Card className="gap-1.5 py-3 shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between px-4 py-0">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                Cancelled / Failed
              </CardTitle>
              <XCircle className="h-4 w-4 text-rose-600" />
            </CardHeader>
            <CardContent className="px-4 py-0">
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

        {methods.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card px-3 py-1.5 text-xs shrink-0">
            <span className="font-medium text-muted-foreground mr-1">
              Payment Gateways:
            </span>
            {methods.map((method) => (
              <div
                key={method.code}
                className={
                  method.available
                    ? "inline-flex items-center gap-1.5 rounded-md border bg-background px-2 py-0.5 text-foreground"
                    : "inline-flex items-center gap-1.5 rounded-md border border-dashed bg-muted/60 px-2 py-0.5 text-muted-foreground opacity-70"
                }
              >
                <span className="font-medium">{method.displayName}</span>
                {method.sandbox && (
                  <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                    Sandbox
                  </Badge>
                )}
                {!method.available && (
                  <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                    {method.disabledReason || "Under development"}
                  </Badge>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="flex-1 min-h-0 flex flex-col">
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
