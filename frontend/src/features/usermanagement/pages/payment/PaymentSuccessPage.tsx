import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  History,
  Home,
  Loader2,
  Receipt,
} from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card";
import { Separator } from "@/shared/components/ui/separator";
import {
  formatPaymentDateTime,
  formatVnd,
  paymentApi,
} from "../../api/payment.api";
import type {
  PaymentOrder,
  PaymentOrderStatus,
} from "../../types/payment.types";

export default function PaymentSuccessPage() {
  const [searchParams] = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState<PaymentOrder | null>(null);
  const [status, setStatus] = useState<PaymentOrderStatus | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const orderCode = useMemo(() => {
    const raw = searchParams.get("orderCode");
    return raw && /^\d+$/.test(raw) ? Number(raw) : null;
  }, [searchParams]);

  const courseId = useMemo(() => {
    if (order?.itemType === "COURSE" && order.itemId) {
      return order.itemId;
    }
    const raw = searchParams.get("courseId");
    return raw && raw.trim() ? raw.trim() : null;
  }, [order, searchParams]);

  useEffect(() => {
    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let attempts = 1;

    const loadStatus = async (initial: boolean) => {
      if (!orderCode) {
        setStatus(null);
        setLoading(false);
        return;
      }

      if (initial) setLoading(true);
      setSyncError(null);
      try {
        const authenticated = await paymentApi.restoreSessionIfAvailable?.();
        let nextOrder: PaymentOrder | null = null;
        let nextStatus: PaymentOrderStatus | null = null;

        if (authenticated) {
          try {
            nextOrder = await paymentApi.getOrderRecord(orderCode);
            nextStatus = nextOrder.status;
          } catch {
            const publicStatus = await paymentApi.syncPublicOrderStatus(orderCode);
            nextStatus = publicStatus.status;
          }
        } else {
          const publicStatus = await paymentApi.syncPublicOrderStatus(orderCode);
          nextStatus = publicStatus.status;
        }

        if (cancelled) return;
        setOrder(nextOrder);
        setStatus(nextStatus);

        if (nextStatus === "PENDING" && attempts < 5) {
          attempts += 1;
          retryTimer = setTimeout(() => void loadStatus(false), 3_000);
        }
      } catch (err) {
        if (cancelled) return;
        setOrder(null);
        setStatus(null);
        setSyncError(
          err instanceof Error ? err.message : "Unable to sync payment order status",
        );
      } finally {
        if (!cancelled && initial) setLoading(false);
      }
    };

    void loadStatus(true);
    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [orderCode]);

  const isConfirmedSuccess = status === "PAID";
  const isPending = status === "PENDING";
  const displayProvider =
    order?.provider === "PAYOS"
      ? "PayOS"
      : order?.provider === "VNPAY_SANDBOX"
        ? "VNPay"
        : order?.provider === "MOMO"
          ? "MoMo"
          : null;

  const title = loading
    ? "Confirming Payment..."
    : isConfirmedSuccess
      ? "Payment Successful!"
      : isPending
        ? "Confirming Payment"
        : status
          ? "Payment Not Completed"
          : "Payment Status Unavailable";

  const description = loading
    ? "Verifying your transaction status."
    : isConfirmedSuccess
      ? "Thank you! Your payment has been confirmed and recorded in payment history."
      : isPending
        ? "Payment is still pending. We will check it again shortly."
        : status
          ? "This order is not marked as paid yet."
          : "Unable to determine this payment status.";

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-teal-50/70 flex items-center justify-center p-4 sm:p-6">
      <Card className="w-full max-w-xl shadow-xl border-emerald-200/70">
        <CardHeader className="text-center pb-4">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 ring-8 ring-emerald-50">
            {loading || isPending ? (
              <Loader2 className="h-8 w-8 animate-spin" />
            ) : isConfirmedSuccess ? (
              <CheckCircle2 className="h-9 w-9" />
            ) : (
              <AlertTriangle className="h-9 w-9 text-amber-600" />
            )}
          </div>
          <CardTitle className="text-2xl font-bold text-slate-900">{title}</CardTitle>
          <CardDescription className="text-sm text-slate-600">{description}</CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {syncError && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
              Sync notice: {syncError}
            </div>
          )}

          <div className="rounded-xl border bg-slate-50/80 p-4 space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 flex items-center gap-1.5">
                <Receipt className="h-4 w-4" /> Order Code
              </span>
              <span className="font-mono font-semibold text-slate-900">
                {orderCode ? `#${orderCode}` : "—"}
              </span>
            </div>

            {order?.buyerName && (
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-500">Buyer</span>
                <span className="font-medium text-slate-900 text-right">{order.buyerName}</span>
              </div>
            )}

            {order?.productName && (
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-500">Course / Product</span>
                <span className="font-medium text-slate-900 text-right">{order.productName}</span>
              </div>
            )}

            {order?.amount !== undefined && (
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Amount Paid</span>
                <span className="text-base font-bold text-emerald-700">
                  {formatVnd(order.amount)}
                </span>
              </div>
            )}

            <Separator />

            {displayProvider && (
              <div className="flex items-center justify-between">
                <span className="text-slate-500 flex items-center gap-1.5">
                  <CreditCard className="h-4 w-4" /> Payment Provider
                </span>
                <Badge variant="outline" className="bg-white font-medium">
                  {displayProvider}
                </Badge>
              </div>
            )}

            <div className="flex items-center justify-between">
              <span className="text-slate-500">Status</span>
              <Badge
                className={
                  isConfirmedSuccess
                    ? "bg-emerald-600 hover:bg-emerald-600 text-white"
                    : "bg-amber-500 hover:bg-amber-500 text-white"
                }
              >
                {status ?? "UNKNOWN"}
              </Badge>
            </div>

            {order?.providerTransactionRef && (
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Transaction Reference</span>
                <span className="font-mono text-xs text-slate-700">
                  {order.providerTransactionRef}
                </span>
              </div>
            )}

            {order?.paidAt && (
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Paid At</span>
                <span className="text-slate-700">{formatPaymentDateTime(order.paidAt)}</span>
              </div>
            )}
          </div>
        </CardContent>

        <CardFooter className="flex flex-col sm:flex-row gap-2.5 pt-2">
          <Button asChild className="w-full sm:flex-1 bg-emerald-600 hover:bg-emerald-700">
            <Link to={courseId ? `/courses/${courseId}` : "/courses"}>
              Start Learning <ArrowRight className="ml-1.5 h-4 w-4" />
            </Link>
          </Button>
          <Button asChild variant="outline" className="w-full sm:flex-1">
            <Link to="/payments">
              <History className="mr-1.5 h-4 w-4" /> Payment History
            </Link>
          </Button>
          <Button asChild variant="ghost" className="w-full sm:w-auto">
            <Link to="/dashboard">
              <Home className="mr-1.5 h-4 w-4" /> Home
            </Link>
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
