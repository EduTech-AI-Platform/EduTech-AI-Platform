export type PaymentOrderStatus =
  | "PENDING"
  | "PAID"
  | "CANCELLED"
  | "EXPIRED"
  | "FAILED";

export type PaymentProvider = "PAYOS" | "VNPAY_SANDBOX";

export interface PaymentApiResponse<T> {
  error: number;
  message: string;
  data: T | null;
}

export interface PaymentOrder {
  id: number;
  orderCode: number;
  courseId: number;
  userId: number;
  buyerName?: string | null;
  buyerEmail?: string | null;
  productName: string;
  description: string;
  amount: number;
  provider: PaymentProvider;
  fallbackReason?: string | null;
  status: PaymentOrderStatus;
  paymentLinkId?: string | null;
  checkoutUrl?: string | null;
  qrCode?: string | null;
  payosReference?: string | null;
  cancellationReason?: string | null;
  expiredAt?: string | null;
  paidAt?: string | null;
  cancelledAt?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface PaymentOrderSummary {
  totalOrders: number;
  paidOrders: number;
  pendingOrders: number;
  cancelledOrders: number;
  expiredOrders: number;
  failedOrders: number;
  totalPaidAmount: number;
  payosOrders: number;
  vnpaySandboxOrders: number;
}

export interface PaymentOrderFilter {
  search?: string;
  status?: PaymentOrderStatus | "ALL";
  provider?: PaymentProvider | "ALL";
  userId?: number;
  courseId?: number;
}

export interface VnPayCallbackResult {
  validSignature: boolean;
  success: boolean;
  orderCode?: number | null;
  amount?: number | null;
  responseCode?: string | null;
  transactionStatus?: string | null;
  transactionNo?: string | null;
  bankCode?: string | null;
  orderStatus?: PaymentOrderStatus | null;
  message: string;
}
