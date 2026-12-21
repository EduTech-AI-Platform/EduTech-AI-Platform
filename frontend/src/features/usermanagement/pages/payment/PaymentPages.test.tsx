import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { Provider } from "react-redux";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RoleSwitchProvider } from "@/shared/auth/context/RoleSwitchContext";
import { setLogin } from "@/shared/auth/store/authSlice";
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
      listMethods: vi.fn(),
      getSummary: vi.fn(),
      syncOrderStatus: vi.fn(),
      cancelOrder: vi.fn(),
      syncPublicOrderStatus: vi.fn(),
      getOrderRecord: vi.fn(),
      restoreSessionIfAvailable: vi.fn().mockResolvedValue(true),
    },
  };
});

const renderHistory = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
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
};

describe("Payment pages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>(() => {})));
    vi.mocked(paymentApi.listMethods).mockResolvedValue([
      {
        code: "PAYOS",
        displayName: "PayOS",
        description: "Redirect to PayOS payment page",
        sortOrder: 1,
        sandbox: false,
        available: true,
        disabledReason: null,
      },
      {
        code: "VNPAY_SANDBOX",
        displayName: "VNPay",
        description: "Redirect to VNPay payment gateway",
        sortOrder: 2,
        sandbox: true,
        available: true,
        disabledReason: null,
      },
      {
        code: "MOMO",
        displayName: "MoMo",
        description: "Pay with MoMo e-wallet (under development).",
        sortOrder: 3,
        sandbox: false,
        available: false,
        disabledReason: "Under development",
      },
    ]);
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

  it("renders PaymentSuccessPage in English and loads the full order", async () => {
    vi.mocked(paymentApi.getOrderRecord).mockResolvedValue({
      id: 1,
      orderCode: 1796799999,
      clientCode: "course-service",
      itemType: "COURSE",
      itemId: "1",
      courseId: 1,
      userId: 10,
      buyerName: "Nguyen Minh Khoa",
      buyerEmail: "khoa@fpt.com",
      productName: "Spring Boot Course",
      amount: 2000,
      provider: "PAYOS",
      status: "PAID",
      providerTransactionRef: "FT250099",
      paidAt: "2026-12-09T07:00:00Z",
    });

    render(
      <MemoryRouter initialEntries={["/payments/success?orderCode=1796799999"]}>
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
    expect(paymentApi.getOrderRecord).toHaveBeenCalledWith(1796799999);
  });

  it("renders PaymentFailPage in English for cancelled payment", async () => {
    vi.mocked(paymentApi.getOrderRecord).mockResolvedValue({
      id: 2,
      orderCode: 1796798888,
      clientCode: "course-service",
      itemType: "COURSE",
      itemId: "2",
      courseId: 2,
      userId: 11,
      productName: "React Course",
      amount: 50000,
      provider: "PAYOS",
      status: "CANCELLED",
      cancellationReason: "User cancelled on PayOS",
    });

    render(
      <MemoryRouter initialEntries={["/payments/cancel?orderCode=1796798888"]}>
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

  it("does not show Payment Successful for a pending order", async () => {
    vi.mocked(paymentApi.getOrderRecord).mockResolvedValue({
      id: 3,
      orderCode: 1796797777,
      clientCode: "course-service",
      itemType: "COURSE",
      itemId: "3",
      courseId: 3,
      userId: 12,
      productName: "Pending Course",
      amount: 1000,
      provider: null,
      status: "PENDING",
    });

    render(
      <MemoryRouter initialEntries={["/payments/success?orderCode=1796797777"]}>
        <Routes>
          <Route path="/payments/success" element={<PaymentSuccessPage />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("Confirming Payment")).toBeInTheDocument();
    });
    expect(screen.queryByText("Payment Successful!")).not.toBeInTheDocument();
  });

  it("does not show Payment Successful when sync fails", async () => {
    vi.mocked(paymentApi.getOrderRecord).mockRejectedValue(new Error("record unavailable"));
    vi.mocked(paymentApi.syncPublicOrderStatus).mockRejectedValue(new Error("sync unavailable"));

    render(
      <MemoryRouter initialEntries={["/payments/success?orderCode=1796796666"]}>
        <Routes>
          <Route path="/payments/success" element={<PaymentSuccessPage />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("Payment Status Unavailable")).toBeInTheDocument();
    });
    expect(screen.queryByText("Payment Successful!")).not.toBeInTheDocument();
  });

  it("shows payment orders and refresh without a test checkout action", async () => {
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
          clientCode: "course-service",
          itemType: "COURSE",
          itemId: "3",
          courseId: 3,
          userId: 7,
          buyerName: "Nguyen Minh Khoa",
          buyerEmail: "khoa@fpt.com",
          productName: "Spring Boot Microservices",
          amount: 199000,
          provider: "PAYOS",
          providerLabel: "PayOS",
          status: "PAID",
          providerTransactionRef: "FT111",
          createdAt: "2026-12-09T06:00:00Z",
          paidAt: "2026-12-09T06:02:00Z",
        },
        {
          id: 11,
          orderCode: 1796792222,
          clientCode: "env-exam-service",
          itemType: "ORDER",
          itemId: "EXAM-001",
          userId: null,
          productName: "Exam registration",
          amount: 50000,
          provider: "VNPAY_SANDBOX",
          providerLabel: "VNPay",
          status: "PENDING",
          createdAt: "2026-12-09T06:10:00Z",
        },
      ],
      items: [],
      totalElements: 2,
      totalPages: 1,
      size: 10,
      page: 0,
      hasNext: false,
      hasPrevious: false,
    });

    renderHistory();

    await waitFor(() => {
      expect(screen.getByText("Spring Boot Microservices")).toBeInTheDocument();
    });
    expect(screen.getByText("env-exam-service")).toBeInTheDocument();
    expect(screen.getByText("EXAM-001")).toBeInTheDocument();
    expect(screen.getByText("Exam registration")).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Buyer" })).not.toBeInTheDocument();
    expect(screen.queryByText("Nguyen Minh Khoa")).not.toBeInTheDocument();
    expect(screen.getAllByText("PayOS").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("VNPay").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("MoMo")).toBeInTheDocument();
    expect(screen.getByText("Under development")).toBeInTheDocument();

    expect(screen.getByRole("button", { name: "Refresh" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Create Checkout" })).not.toBeInTheDocument();
  });

  it("extracts buyer name and email from UTF-8 JWT payload when order lacks buyerName", async () => {
    const header = btoa(JSON.stringify({ alg: "RS256" }));
    const payloadJson = JSON.stringify({
      type: "AccessToken",
      uid: "10",
      firstName: "Minh",
      lastName: "Khoa",
      email: "khoa@fpt.com",
    });
    const payload = btoa(
      Array.from(new TextEncoder().encode(payloadJson), (b) => String.fromCharCode(b)).join(""),
    )
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
    const jwtToken = `${header}.${payload}.sig`;

    store.dispatch(
      setLogin({
        token: jwtToken,
        email: "khoa@fpt.com",
        firstName: "Minh",
        lastName: "Khoa",
        role: "ADMIN",
        roles: ["ADMIN"],
        permissions: [],
        rolePermissions: {},
      }),
    );

    const actualApi = await vi.importActual<typeof import("../../api/payment.api")>(
      "../../api/payment.api",
    );
    const axiosMod = await import("@/shared/api/axios");
    const getSpy = vi.spyOn(axiosMod.default, "get").mockResolvedValueOnce({
      data: {
        error: 0,
        message: "ok",
        data: [
          {
            id: 1,
            orderCode: 100001,
            clientCode: "course-service",
            itemType: "COURSE",
            itemId: "999",
            userId: 10,
            productName: "Debug Test Course",
            amount: 50000,
            provider: null,
            status: "PENDING",
          },
        ],
      },
    });

    const records = await actualApi.paymentApi.listRecords();
    getSpy.mockRestore();

    expect(records).toHaveLength(1);
    expect(records[0].buyerName).toBe("Minh Khoa");
    expect(records[0].buyerEmail).toBe("khoa@fpt.com");
    expect(records[0].providerLabel).toBe("Not selected");
  });
});
