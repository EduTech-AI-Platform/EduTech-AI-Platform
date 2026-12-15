import axiosInstance from "@/shared/api/axios";
import type { BaseApiService } from "@/shared/api/base-service.api";
import { getStoredRememberMe } from "@/shared/auth/auth-storage";
import { setLogin } from "@/shared/auth/store/authSlice";
import { store } from "@/shared/auth/store/store";
import type { ImportResult, Pagination } from "@/shared/types";
import type { PageResponse } from "@/shared/types/common/pageable";
import { normalizeAuthRolePayload } from "@/shared/utils/rbac.utils";
import type {
  PaymentApiResponse,
  PaymentOrder,
  PaymentOrderFilter,
  PaymentOrderSummary,
  VnPayCallbackResult,
} from "../types/payment.types";

const unwrap = <T>(payload: PaymentApiResponse<T>): T => {
  if (payload.error !== 0 || payload.data === null || payload.data === undefined) {
    throw new Error(payload.message || "Payment API request failed");
  }
  return payload.data;
};

interface BuyerInfo {
  name: string;
  email?: string | null;
}

interface UserDirectoryItem {
  id?: number;
  firstName?: string | null;
  lastName?: string | null;
  fullName?: string | null;
  account?: string | null;
  email?: string | null;
}

const buyerCache = new Map<number, BuyerInfo>();

const formatUserDisplayName = (user?: UserDirectoryItem | null): string | null => {
  if (!user) return null;
  const full = user.fullName?.trim();
  if (full) return full;
  const combined = `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim();
  if (combined) return combined;
  const account = user.account?.trim();
  if (account) return account;
  const email = user.email?.trim();
  return email || null;
};

const extractUserIdFromJwt = (token?: string | null): number | null => {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length < 2) return null;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const payload = JSON.parse(atob(padded)) as Record<string, unknown>;
    const rawId = payload.userId ?? payload.id ?? payload.uid;
    if (typeof rawId === "number" && Number.isFinite(rawId)) return rawId;
    if (typeof rawId === "string" && /^\d+$/.test(rawId)) return Number(rawId);
  } catch {
    // Ignore malformed tokens.
  }
  return null;
};

const seedCurrentUserInCache = (): void => {
  const auth = store.getState().auth;
  const authUserId = extractUserIdFromJwt(auth.token);
  const name = formatUserDisplayName({
    firstName: auth.firstName,
    lastName: auth.lastName,
    email: auth.email,
  });
  if (authUserId !== null && name) {
    buyerCache.set(authUserId, { name, email: auth.email || null });
  }
};

const resolveBuyers = async (userIds: number[]): Promise<void> => {
  seedCurrentUserInCache();
  const missingIds = Array.from(new Set(userIds.filter((id) => Number.isFinite(id) && id > 0)))
    .filter((id) => !buyerCache.has(id));
  if (missingIds.length === 0) return;

  try {
    const response = await axiosInstance.get<PageResponse<UserDirectoryItem> | UserDirectoryItem[]>(
      "/users",
      { params: { page: 0, size: 200 } },
    );
    const items = Array.isArray(response.data)
      ? response.data
      : Array.isArray(response.data?.content)
        ? response.data.content
        : [];
    for (const item of items) {
      if (typeof item.id === "number") {
        const name = formatUserDisplayName(item);
        if (name) {
          buyerCache.set(item.id, { name, email: item.email ?? null });
        }
      }
    }
  } catch {
    // Non-admin roles may not have USER_READ permission; fall back gracefully.
  }

  const stillMissing = missingIds.filter((id) => !buyerCache.has(id));
  if (stillMissing.length === 0 || stillMissing.length > 20) return;

  await Promise.allSettled(
    stillMissing.map(async (id) => {
      const response = await axiosInstance.get<UserDirectoryItem>(`/users/${id}`);
      const name = formatUserDisplayName(response.data);
      if (name) {
        buyerCache.set(id, { name, email: response.data?.email ?? null });
      }
    }),
  );
};

const normalizeOrder = (order: PaymentOrder): PaymentOrder => {
  const cached = order.userId ? buyerCache.get(order.userId) : undefined;
  const trimmedName = order.buyerName?.trim() || cached?.name;
  return {
    ...order,
    buyerName: trimmedName || (order.userId ? `User #${order.userId}` : "—"),
    buyerEmail: order.buyerEmail ?? cached?.email ?? null,
  };
};

const enrichOrders = async (orders: PaymentOrder[]): Promise<PaymentOrder[]> => {
  const missingNameUserIds = orders
    .filter((order) => !order.buyerName?.trim() && typeof order.userId === "number")
    .map((order) => order.userId);
  if (missingNameUserIds.length > 0) {
    await resolveBuyers(missingNameUserIds);
  }
  return orders.map(normalizeOrder);
};

const enrichOrder = async (order: PaymentOrder): Promise<PaymentOrder> => {
  const [enriched] = await enrichOrders([order]);
  return enriched;
};

const matchesSearch = (order: PaymentOrder, rawSearch?: string): boolean => {
  const trimmed = rawSearch?.trim();
  if (!trimmed) return true;
  const query = trimmed.toLowerCase();
  return (
    String(order.orderCode).includes(trimmed) ||
    (order.productName ?? "").toLowerCase().includes(query) ||
    (order.description ?? "").toLowerCase().includes(query) ||
    (order.payosReference ?? "").toLowerCase().includes(query) ||
    (order.buyerName ?? "").toLowerCase().includes(query) ||
    (order.buyerEmail ?? "").toLowerCase().includes(query)
  );
};

const listRecords = async (filter?: PaymentOrderFilter): Promise<PaymentOrder[]> => {
  const params: Record<string, string | number> = {};
  if (filter?.status && filter.status !== "ALL") params.status = filter.status;
  if (filter?.provider && filter.provider !== "ALL") params.provider = filter.provider;
  if (filter?.userId !== undefined) params.userId = filter.userId;
  if (filter?.courseId !== undefined) params.courseId = filter.courseId;

  const response = await axiosInstance.get<PaymentApiResponse<PaymentOrder[]>>(
    "/v1/payments/orders/records",
    { params },
  );
  const enriched = await enrichOrders(unwrap(response.data));
  return filter?.search?.trim()
    ? enriched.filter((order) => matchesSearch(order, filter.search))
    : enriched;
};

const sortOrders = (orders: PaymentOrder[], sort?: string | string[]): PaymentOrder[] => {
  const sortSpec = Array.isArray(sort) ? sort[0] : sort;
  if (!sortSpec) return orders;

  const [field, directionRaw] = sortSpec.split(",");
  const direction = directionRaw?.toLowerCase() === "asc" ? 1 : -1;

  return [...orders].sort((a, b) => {
    const left = (a as unknown as Record<string, unknown>)[field];
    const right = (b as unknown as Record<string, unknown>)[field];
    if (left === right) return 0;
    if (left === null || left === undefined) return 1;
    if (right === null || right === undefined) return -1;
    if (typeof left === "number" && typeof right === "number") {
      return (left - right) * direction;
    }
    return String(left).localeCompare(String(right)) * direction;
  });
};

const basePaymentService: BaseApiService<PaymentOrder, PaymentOrderFilter> = {
  getPage: async (
    pagination: Pagination,
    search?: string,
    filter?: PaymentOrderFilter,
  ): Promise<PageResponse<PaymentOrder>> => {
    const mergedFilter: PaymentOrderFilter = {
      ...filter,
      search: search?.trim() || filter?.search,
    };
    const records = sortOrders(await listRecords(mergedFilter), pagination.sort);
    const page = Math.max(0, pagination.page ?? 0);
    const size = Math.max(1, pagination.size ?? 10);
    const totalElements = records.length;
    const totalPages = Math.max(1, Math.ceil(totalElements / size));
    const start = page * size;
    const content = records.slice(start, start + size);

    return {
      content,
      items: content,
      page,
      size,
      totalPages,
      totalElements,
      hasNext: page < totalPages - 1,
      hasPrevious: page > 0,
    };
  },

  getById: async (id: string): Promise<PaymentOrder> => {
    const records = await listRecords();
    const matched = records.find(
      (item) => String(item.id) === id || String(item.orderCode) === id,
    );
    if (!matched) {
      throw new Error(`Payment order ${id} not found`);
    }
    return matched;
  },

  create: async (): Promise<PaymentOrder> => {
    throw new Error("Creating payment orders is handled through the checkout flow");
  },

  update: async (): Promise<PaymentOrder> => {
    throw new Error("Payment orders cannot be edited manually");
  },

  delete: async (): Promise<void> => {
    throw new Error("Payment orders cannot be deleted");
  },

  import: async (): Promise<ImportResult> => {
    throw new Error("Payment order import is not supported");
  },

  export: async (): Promise<never> => {
    throw new Error("Payment order export is not supported");
  },
};

export const paymentApi = {
  ...basePaymentService,
  listRecords,

  getSummary: async (): Promise<PaymentOrderSummary> => {
    const response = await axiosInstance.get<PaymentApiResponse<PaymentOrderSummary>>(
      "/v1/payments/orders/summary",
    );
    return unwrap(response.data);
  },

  syncOrderStatus: async (orderCode: number): Promise<PaymentOrder> => {
    const response = await axiosInstance.post<PaymentApiResponse<PaymentOrder>>(
      `/v1/payments/orders/${orderCode}/sync`,
    );
    return enrichOrder(unwrap(response.data));
  },

  cancelOrder: async (orderCode: number, cancellationReason?: string): Promise<void> => {
    const response = await axiosInstance.put<PaymentApiResponse<unknown>>(
      `/v1/payments/orders/${orderCode}`,
      { cancellationReason: cancellationReason || "Cancelled by admin" },
    );
    if (response.data.error !== 0) {
      throw new Error(response.data.message || "Failed to cancel payment order");
    }
  },

  syncPublicOrderStatus: async (orderCode: number): Promise<PaymentOrder> => {
    const response = await axiosInstance.get<PaymentApiResponse<PaymentOrder>>(
      `/v1/payments/public/orders/${orderCode}/sync`,
    );
    return enrichOrder(unwrap(response.data));
  },

  verifyVnPayReturn: async (
    queryParams: Record<string, string>,
  ): Promise<VnPayCallbackResult> => {
    const response = await axiosInstance.get<PaymentApiResponse<VnPayCallbackResult>>(
      "/v1/payments/vnpay/return",
      { params: queryParams },
    );
    if (response.data.data) {
      return response.data.data;
    }
    throw new Error(response.data.message || "Unable to verify VNPay callback");
  },

  restoreSessionIfAvailable: async (): Promise<boolean> => {
    if (store.getState().auth.isAuthenticated) {
      return true;
    }
    try {
      const response = await axiosInstance.post<{
        rememberMe?: boolean;
        accessToken?: string;
        access_token?: string;
        token?: string;
        email: string;
        firstName: string;
        lastName: string;
        role?: string;
        roles?: string[];
        permissions?: string[];
        rolePermissions?: Record<string, string[]>;
      }>("/auth/refresh", {});
      const data = response.data;
      const token = data?.accessToken ?? data?.access_token ?? data?.token;
      if (typeof token !== "string" || !token.trim()) {
        return false;
      }
      const normalized = normalizeAuthRolePayload({
        role: data.role,
        roles: data.roles,
        permissions: data.permissions,
        rolePermissions: data.rolePermissions,
      });
      store.dispatch(
        setLogin({
          token,
          rememberMe: data.rememberMe ?? getStoredRememberMe(),
          email: data.email,
          firstName: data.firstName,
          lastName: data.lastName,
          role: normalized.role,
          roles: normalized.roles,
          permissions: normalized.permissions,
          rolePermissions: normalized.rolePermissions,
        }),
      );
      return true;
    } catch {
      return false;
    }
  },
};

export const formatVnd = (amount?: number | null): string => {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return "0 VND";
  }
  return `${new Intl.NumberFormat("en-US").format(amount)} VND`;
};

export const formatPaymentDateTime = (value?: string | null): string => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};
