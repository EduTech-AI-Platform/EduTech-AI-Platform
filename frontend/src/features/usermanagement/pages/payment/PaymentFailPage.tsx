import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import {
  CreditCard,
  History,
  Home,
  Loader2,
  Receipt,
  RotateCcw,
  XCircle,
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
import { formatVnd, paymentApi } from "../../api/payment.api";
import type {
  PaymentOrder,
  PaymentOrderStatus,
} from "../../types/payment.types";

export default function PaymentFailPage() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState<PaymentOrder | null>(null);
  const [status, setStatus] = useState<PaymentOrderStatus | null>(null);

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
  const isCancelRoute =
    location.pathname.includes("/cancel") || searchParams.get("cancel") === "true";

  useEffect(() => {
    let cancelled = false;
    const loadStatus = async () => {
      if (!orderCode) {
        setStatus(null);
        setLoading(false);
        return;
      }
      setLoading(true);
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

        if (!cancelled) {
          setOrder(nextOrder);
          setStatus(nextStatus);
        }
      } catch {
        if (!cancelled) {
          setOrder(null);
          setStatus(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadStatus();
    return () => {
      cancelled = true;
    };
  }, [orderCode]);

  const isCancelled = isCancelRoute || status === "CANCELLED";
  const displayProvider =
    order?.provider === "PAYOS"
      ? "PayOS"
      : order?.provider === "VNPAY_SANDBOX"
        ? "VNPay"
        : order?.provider === "MOMO"
          ? "MoMo"
          : null;
  const failureReason =
    order?.cancellationReason ||
    order?.failureReason ||
    (isCancelled
      ? "You cancelled the payment."
      : status === "EXPIRED"
        ? "Payment expired. No amount was charged."
        : status === "FAILED"
          ? "Payment failed. No amount was charged."
          : "Payment status could not be determined.");
  const title = isCancelled
    ? "Payment Cancelled"
    : status === "FAILED" || status === "EXPIRED"
      ? "Payment Failed"
      : status
        ? "Payment Not Completed"
        : "Payment Status Unavailable";

  return (
    <div className="min-h-screen bg-gradient-to-br from-rose-50 via-white to-amber-50/70 flex items-center justify-center p-4 sm:p-6">
      <Card className="w-full max-w-xl shadow-xl border-rose-200/70">
        <CardHeader className="text-center pb-4">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-rose-100 text-rose-600 ring-8 ring-rose-50">
            {loading ? (
              <Loader2 className="h-8 w-8 animate-spin" />
            ) : (
              <XCircle className="h-9 w-9" />
            )}
          </div>
          <CardTitle className="text-2xl font-bold text-slate-900">{title}</CardTitle>
          <CardDescription className="text-sm text-slate-600">{failureReason}</CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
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
                <span className="text-slate-500">Amount</span>
                <span className="font-semibold text-slate-900">{formatVnd(order.amount)}</span>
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
              <Badge variant="destructive">{status ?? "UNKNOWN"}</Badge>
            </div>

            {order?.providerTransactionRef && (
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Transaction Reference</span>
                <span className="font-mono text-xs text-slate-700">
                  {order.providerTransactionRef}
                </span>
              </div>
            )}
          </div>
        </CardContent>

        <CardFooter className="flex flex-col sm:flex-row gap-2.5 pt-2">
          <Button asChild className="w-full sm:flex-1">
            <Link to={courseId ? `/courses/${courseId}` : "/courses"}>
              <RotateCcw className="mr-1.5 h-4 w-4" /> Try Again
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
