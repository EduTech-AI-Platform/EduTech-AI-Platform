export type PaymentOrderStatus =
  | "PENDING"
  | "PAID"
  | "CANCELLED"
  | "EXPIRED"
  | "FAILED";

export type PaymentProvider = "PAYOS" | "VNPAY_SANDBOX" | "MOMO";

export interface PaymentMethod {
  code: PaymentProvider;
  displayName: string;
  description?: string | null;
  sortOrder: number;
  minAmount?: number | null;
  maxAmount?: number | null;
  sandbox: boolean;
  available: boolean;
  disabledReason?: string | null;
}

export interface PaymentApiResponse<T> {
  error: number;
  message: string;
  data: T | null;
}

export interface PaymentOrder {
  id: number;
  orderCode: number;
  clientCode: string;
  itemType: string;
  itemId: string;
  courseId?: number | null;
  userId: number | null;
  buyerName?: string | null;
  buyerEmail?: string | null;
  productName: string;
  amount: number;
  provider: PaymentProvider | null;
  providerLabel?: string;
  status: PaymentOrderStatus;
  paymentLinkId?: string | null;
  checkoutUrl?: string | null;
  providerTransactionRef?: string | null;
  cancellationReason?: string | null;
  failureReason?: string | null;
  expiredAt?: string | null;
  paidAt?: string | null;
  cancelledAt?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface PublicOrderStatus {
  orderCode: number;
  status: PaymentOrderStatus;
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
