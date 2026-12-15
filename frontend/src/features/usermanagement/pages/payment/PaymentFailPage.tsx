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
import type { PaymentOrder, VnPayCallbackResult } from "../../types/payment.types";

export default function PaymentFailPage() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState<PaymentOrder | null>(null);
  const [vnpayResult, setVnpayResult] = useState<VnPayCallbackResult | null>(null);

  const queryMeta = useMemo(() => {
    const orderCodeRaw = searchParams.get("orderCode") || searchParams.get("vnp_TxnRef");
    const orderCode = orderCodeRaw && /^\d+$/.test(orderCodeRaw) ? Number(orderCodeRaw) : null;
    const isVnPay = Boolean(searchParams.get("vnp_SecureHash"));
    const isCancelRoute =
      location.pathname.includes("/cancel") || searchParams.get("cancel") === "true";
    const statusParam = searchParams.get("status")?.toUpperCase() || null;
    const responseCode = searchParams.get("vnp_ResponseCode") || searchParams.get("code");
    const reasonParam = searchParams.get("reason") || searchParams.get("message");

    const allParams: Record<string, string> = {};
    searchParams.forEach((value, key) => {
      allParams[key] = value;
    });

    return { orderCode, isVnPay, isCancelRoute, statusParam, responseCode, reasonParam, allParams };
  }, [location.pathname, searchParams]);

  useEffect(() => {
    let cancelled = false;
    void paymentApi.restoreSessionIfAvailable?.();

    const syncFailedOrder = async () => {
      if (!queryMeta.isVnPay && !queryMeta.orderCode) {
        return;
      }
      setLoading(true);
      try {
        if (queryMeta.isVnPay) {
          const verified = await paymentApi.verifyVnPayReturn(queryMeta.allParams);
          if (!cancelled) {
            setVnpayResult(verified);
            if (verified.orderCode) {
              try {
                const syncedOrder = await paymentApi.syncPublicOrderStatus(verified.orderCode);
                if (!cancelled) setOrder(syncedOrder);
              } catch {
                // Keep callback info if lookup fails.
              }
            }
          }
        } else if (queryMeta.orderCode) {
          const syncedOrder = await paymentApi.syncPublicOrderStatus(queryMeta.orderCode);
          if (!cancelled) setOrder(syncedOrder);
        }
      } catch {
        // Non-blocking: display available URL details even if backend is unreachable.
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void syncFailedOrder();
    return () => {
      cancelled = true;
    };
  }, [queryMeta]);

  const effectiveStatus =
    order?.status ??
    vnpayResult?.orderStatus ??
    (queryMeta.isCancelRoute ? "CANCELLED" : queryMeta.statusParam || "FAILED");

  const isCancelled = effectiveStatus === "CANCELLED" || queryMeta.isCancelRoute;
  const displayOrderCode = order?.orderCode ?? vnpayResult?.orderCode ?? queryMeta.orderCode;
  const displayAmount = order?.amount ?? vnpayResult?.amount;
  const displayProvider =
    order?.provider === "VNPAY_SANDBOX" || queryMeta.isVnPay
      ? "VNPay Sandbox"
      : "PayOS (MB Bank)";
  const failureReason =
    order?.cancellationReason ||
    queryMeta.reasonParam ||
    (isCancelled
      ? "You cancelled the payment on the checkout page."
      : queryMeta.responseCode
        ? `Payment could not be completed (response code: ${queryMeta.responseCode}).`
        : "Payment failed or expired. No amount was charged.");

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
          <CardTitle className="text-2xl font-bold text-slate-900">
            {isCancelled ? "Payment Cancelled" : "Payment Failed"}
          </CardTitle>
          <CardDescription className="text-sm text-slate-600">{failureReason}</CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="rounded-xl border bg-slate-50/80 p-4 space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 flex items-center gap-1.5">
                <Receipt className="h-4 w-4" /> Order Code
              </span>
              <span className="font-mono font-semibold text-slate-900">
                {displayOrderCode ? `#${displayOrderCode}` : "—"}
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

            {displayAmount !== undefined && displayAmount !== null && (
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Amount</span>
                <span className="font-semibold text-slate-900">{formatVnd(displayAmount)}</span>
              </div>
            )}

            <Separator />

            <div className="flex items-center justify-between">
              <span className="text-slate-500 flex items-center gap-1.5">
                <CreditCard className="h-4 w-4" /> Payment Provider
              </span>
              <Badge variant="outline" className="bg-white font-medium">
                {displayProvider}
              </Badge>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-slate-500">Status</span>
              <Badge variant="destructive">{effectiveStatus}</Badge>
            </div>
          </div>
        </CardContent>

        <CardFooter className="flex flex-col sm:flex-row gap-2.5 pt-2">
          <Button asChild className="w-full sm:flex-1">
            <Link to="/courses">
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
