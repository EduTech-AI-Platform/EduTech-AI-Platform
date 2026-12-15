import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { Provider } from "react-redux";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RoleSwitchProvider } from "@/shared/auth/context/RoleSwitchContext";
import { store } from "@/shared/auth/store/store";
import PaymentSuccessPage from "./PaymentSuccessPage";
import PaymentFailPage from "./PaymentFailPage";
import PaymentHistoryPage from "./PaymentHistoryPage";
import { paymentApi } from "../../api/payment.api";

vi.mock("@/shared/hooks/usePermissions", () => ({
  usePermissions: () => ({
    activeRole: "ADMIN",
    hasPermission: () => true,
    hasAnyPermission: () => true,
    hasAllPermissions: () => true,
  }),
}));

vi.mock("../../api/payment.api", async () => {
  const actual = await vi.importActual<typeof import("../../api/payment.api")>(
    "../../api/payment.api",
  );
  return {
    ...actual,
    paymentApi: {
      ...actual.paymentApi,
      getPage: vi.fn(),
      listRecords: vi.fn(),
      getSummary: vi.fn(),
      syncOrderStatus: vi.fn(),
      cancelOrder: vi.fn(),
      syncPublicOrderStatus: vi.fn(),
      verifyVnPayReturn: vi.fn(),
      restoreSessionIfAvailable: vi.fn().mockResolvedValue(true),
    },
  };
});

describe("Payment pages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  });

  it("renders PaymentSuccessPage in English and syncs PayOS order status", async () => {
    vi.mocked(paymentApi.syncPublicOrderStatus).mockResolvedValue({
      id: 1,
      orderCode: 1796799999,
      courseId: 1,
      userId: 10,
      buyerName: "Nguyen Minh Khoa",
      buyerEmail: "khoa@fpt.com",
      productName: "Spring Boot Course",
      description: "Course payment",
      amount: 2000,
      provider: "PAYOS",
      status: "PAID",
      payosReference: "FT250099",
      paidAt: "2026-12-09T07:00:00Z",
    });

    render(
      <MemoryRouter initialEntries={["/payments/success?orderCode=1796799999&status=PAID"]}>
        <Routes>
          <Route path="/payments/success" element={<PaymentSuccessPage />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("Payment Successful!")).toBeInTheDocument();
    });
    expect(screen.getByText("#1796799999")).toBeInTheDocument();
    expect(screen.getByText("Nguyen Minh Khoa")).toBeInTheDocument();
    expect(screen.getByText("Spring Boot Course")).toBeInTheDocument();
    expect(paymentApi.syncPublicOrderStatus).toHaveBeenCalledWith(1796799999);
  });

  it("renders PaymentFailPage in English for cancelled payment", async () => {
    vi.mocked(paymentApi.syncPublicOrderStatus).mockResolvedValue({
      id: 2,
      orderCode: 1796798888,
      courseId: 2,
      userId: 11,
      productName: "React Course",
      description: "Course payment",
      amount: 50000,
      provider: "PAYOS",
      status: "CANCELLED",
      cancellationReason: "User cancelled on PayOS",
    });

    render(
      <MemoryRouter initialEntries={["/payments/cancel?orderCode=1796798888&cancel=true"]}>
        <Routes>
          <Route path="/payments/cancel" element={<PaymentFailPage />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("Payment Cancelled")).toBeInTheDocument();
    });
    expect(screen.getByText("#1796798888")).toBeInTheDocument();
    expect(screen.getByText("User cancelled on PayOS")).toBeInTheDocument();
  });

  it("renders PaymentHistoryPage using shared PageScaffold and ProTable in English", async () => {
    vi.mocked(paymentApi.getSummary).mockResolvedValue({
      totalOrders: 2,
      paidOrders: 1,
      pendingOrders: 1,
      cancelledOrders: 0,
      expiredOrders: 0,
      failedOrders: 0,
      totalPaidAmount: 199000,
      payosOrders: 1,
      vnpaySandboxOrders: 1,
    });
    vi.mocked(paymentApi.getPage).mockResolvedValue({
      content: [
        {
          id: 10,
          orderCode: 1796791111,
          courseId: 3,
          userId: 7,
          buyerName: "Nguyen Minh Khoa",
          buyerEmail: "khoa@fpt.com",
          productName: "Spring Boot Microservices",
          description: "Course payment",
          amount: 199000,
          provider: "PAYOS",
          status: "PAID",
          payosReference: "FT111",
          createdAt: "2026-12-09T06:00:00Z",
          paidAt: "2026-12-09T06:02:00Z",
        },
        {
          id: 11,
          orderCode: 1796792222,
          courseId: 4,
          userId: 8,
          buyerName: "Tran Van An",
          buyerEmail: "an@fpt.com",
          productName: "Docker & Kubernetes",
          description: "Fallback payment",
          amount: 50000,
          provider: "VNPAY_SANDBOX",
          fallbackReason: "PayOS 503",
          status: "PENDING",
          createdAt: "2026-12-09T06:10:00Z",
        },
      ],
      totalElements: 2,
      totalPages: 1,
      size: 10,
      number: 0,
      first: true,
      last: true,
      empty: false,
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <Provider store={store}>
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={["/payments"]}>
            <RoleSwitchProvider>
              <PaymentHistoryPage />
            </RoleSwitchProvider>
          </MemoryRouter>
        </QueryClientProvider>
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByText("Spring Boot Microservices")).toBeInTheDocument();
    });
    expect(screen.getByText("Docker & Kubernetes")).toBeInTheDocument();
    expect(screen.getByText("Nguyen Minh Khoa")).toBeInTheDocument();
    expect(screen.getByText("Tran Van An")).toBeInTheDocument();
    expect(screen.getByText("1796791111")).toBeInTheDocument();
    expect(screen.getByText("1796792222")).toBeInTheDocument();
    expect(screen.getByText("PAYOS")).toBeInTheDocument();
    expect(screen.getByText("VNPAY_SANDBOX")).toBeInTheDocument();
  });
});
