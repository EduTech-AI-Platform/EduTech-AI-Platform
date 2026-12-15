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
import type { PaymentOrder, VnPayCallbackResult } from "../../types/payment.types";

export default function PaymentSuccessPage() {
  const [searchParams] = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState<PaymentOrder | null>(null);
  const [vnpayResult, setVnpayResult] = useState<VnPayCallbackResult | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const queryMeta = useMemo(() => {
    const orderCodeRaw = searchParams.get("orderCode") || searchParams.get("vnp_TxnRef");
    const orderCode = orderCodeRaw && /^\d+$/.test(orderCodeRaw) ? Number(orderCodeRaw) : null;
    const isVnPay = Boolean(searchParams.get("vnp_SecureHash"));
    const cancel = searchParams.get("cancel") === "true";
    const statusParam = searchParams.get("status")?.toUpperCase() || null;
    const vnpResponseCode = searchParams.get("vnp_ResponseCode");

    const allParams: Record<string, string> = {};
    searchParams.forEach((value, key) => {
      allParams[key] = value;
    });

    return { orderCode, isVnPay, cancel, statusParam, vnpResponseCode, allParams };
  }, [searchParams]);

  useEffect(() => {
    let cancelled = false;
    void paymentApi.restoreSessionIfAvailable?.();

    const verifyPayment = async () => {
      if (!queryMeta.isVnPay && !queryMeta.orderCode) {
        return;
      }
      setLoading(true);
      setSyncError(null);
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
                // Keep verified VNPay payload even if secondary lookup fails.
              }
            }
          }
        } else if (queryMeta.orderCode) {
          const syncedOrder = await paymentApi.syncPublicOrderStatus(queryMeta.orderCode);
          if (!cancelled) {
            setOrder(syncedOrder);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setSyncError(
            err instanceof Error ? err.message : "Unable to sync payment order status",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void verifyPayment();
    return () => {
      cancelled = true;
    };
  }, [queryMeta]);

  const effectiveStatus =
    order?.status ??
    vnpayResult?.orderStatus ??
    (queryMeta.cancel ? "CANCELLED" : queryMeta.statusParam);

  const isConfirmedSuccess =
    effectiveStatus === "PAID" ||
    (!order &&
      !vnpayResult &&
      !queryMeta.cancel &&
      (!queryMeta.vnpResponseCode || queryMeta.vnpResponseCode === "00"));

  const displayOrderCode = order?.orderCode ?? vnpayResult?.orderCode ?? queryMeta.orderCode;
  const displayAmount = order?.amount ?? vnpayResult?.amount;
  const displayProvider =
    order?.provider === "VNPAY_SANDBOX" || queryMeta.isVnPay
      ? "VNPay Sandbox"
      : "PayOS (MB Bank)";
  const displayReference = order?.payosReference ?? vnpayResult?.transactionNo;

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-teal-50/70 flex items-center justify-center p-4 sm:p-6">
      <Card className="w-full max-w-xl shadow-xl border-emerald-200/70">
        <CardHeader className="text-center pb-4">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 ring-8 ring-emerald-50">
            {loading ? (
              <Loader2 className="h-8 w-8 animate-spin" />
            ) : isConfirmedSuccess ? (
              <CheckCircle2 className="h-9 w-9" />
            ) : (
              <AlertTriangle className="h-9 w-9 text-amber-600" />
            )}
          </div>
          <CardTitle className="text-2xl font-bold text-slate-900">
            {loading
              ? "Confirming Payment..."
              : isConfirmedSuccess
                ? "Payment Successful!"
                : "Payment Not Completed"}
          </CardTitle>
          <CardDescription className="text-sm text-slate-600">
            {loading
              ? "Verifying your transaction status with the payment gateway."
              : isConfirmedSuccess
                ? "Thank you! Your payment has been confirmed and recorded in payment history."
                : "This order is not marked as paid yet. Please review the details below."}
          </CardDescription>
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
                <span className="text-slate-500">Amount Paid</span>
                <span className="text-base font-bold text-emerald-700">
                  {formatVnd(displayAmount)}
                </span>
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
              <Badge
                className={
                  isConfirmedSuccess
                    ? "bg-emerald-600 hover:bg-emerald-600 text-white"
                    : "bg-amber-500 hover:bg-amber-500 text-white"
                }
              >
                {effectiveStatus || "PAID"}
              </Badge>
            </div>

            {displayReference && (
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Transaction Reference</span>
                <span className="font-mono text-xs text-slate-700">{displayReference}</span>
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
            <Link to="/courses">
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
