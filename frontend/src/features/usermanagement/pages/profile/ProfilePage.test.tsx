import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { profileApi, skillApi, passwordPolicyApi } from "@/features/usermanagement/api";
import { profileCvApi } from "@/features/usermanagement/api/profile-cv.api";
import ProfilePage from "@/features/usermanagement/pages/profile/ProfilePage";
import { currentAccessApi } from "@/shared/auth/api/access.api";
import authReducer, { setLogin } from "@/shared/auth/store/authSlice";

vi.mock("@/shared/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock("@/features/usermanagement/api", () => ({
  passwordPolicyApi: { getPublic: vi.fn() },
  auditApi: {
    getPage: vi.fn(),
  },
  userApi: {
    getPage: vi.fn(),
  },
  profileApi: {
    getProfile: vi.fn(),
    updateProfile: vi.fn(),
    getSessions: vi.fn(),
    revokeAllSessions: vi.fn(),
    revokeOtherSessions: vi.fn(),
    revokeSession: vi.fn(),
    getAuditLogs: vi.fn(),
    uploadAvatar: vi.fn(),
  },
  skillApi: {
    getPage: vi.fn(),
  },
}));

vi.mock("@/shared/auth/api/auth.api", () => ({
  twoFactorApi: { getStatus: vi.fn().mockResolvedValue({ enabled: false }) },
}));

vi.mock("@/shared/auth/api/access.api", () => ({
  currentAccessApi: { get: vi.fn() },
}));

vi.mock("@/features/usermanagement/api/profile-cv.api", () => ({
  profileCvApi: { current: vi.fn(), upload: vi.fn(), remove: vi.fn() },
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock("@/shared/auth/context/RoleSwitchContext", () => ({
  useRoleSwitch: () => ({ activeRole: "ADMIN" }),
}));

global.ResizeObserver = class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
};

describe("ProfilePage (UFR-SYS-003 & UFR-SYS-004)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(skillApi.getPage).mockResolvedValue({
      content: [
        { id: 1, name: "Java" },
        { id: 2, name: "Spring Boot" },
        { id: 3, name: "React" },
        { id: 4, name: "Docker" },
      ],
      items: [
        { id: 1, name: "Java" },
        { id: 2, name: "Spring Boot" },
        { id: 3, name: "React" },
        { id: 4, name: "Docker" },
      ],
      page: 0,
      size: 500,
      totalElements: 4,
      totalPages: 1,
      hasNext: false,
      hasPrevious: false,
    });

    vi.mocked(passwordPolicyApi.getPublic).mockResolvedValue({ name: "Test Policy", minLength: 8, maxLength: 128, requireUppercase: true, requireLowercase: true, requireDigit: true, requireSpecialChar: false });
    vi.mocked(profileApi.getProfile).mockResolvedValue({
      id: 1,
      account: "USR001",
      email: "test.user@example.com",
      firstName: "Test",
      lastName: "User",
      phone: "0901234567",
      dateOfBirth: "2000-01-01",
      gender: "MALE",
      address: "123 Street",
      departmentName: "Software Engineering",
      skills: ["Java", "Spring Boot"],
      skillIds: [1, 2],
      roles: [{ id: 20, name: "CONSULTANT" }],
    });

    vi.mocked(profileApi.getSessions).mockResolvedValue([
      {
        id: 101,
        createdAt: "2026-10-21T08:00:00Z",
        expiryDate: "2026-10-28T08:00:00Z",
        isCurrent: true,
      },
      {
        id: 102,
        createdAt: "2026-10-20T10:00:00Z",
        expiryDate: "2026-10-27T10:00:00Z",
        isCurrent: false,
      },
    ]);

    vi.mocked(profileApi.getAuditLogs).mockResolvedValue([
      {
        id: 1,
        actor: "test.user@example.com",
        action: "PROFILE_UPDATE",
        object: "UserProfile",
        result: "SUCCESS",
        ipAddress: "127.0.0.1",
        description: "Updated user profile",
        createdAt: "2026-10-21T09:00:00Z",
      },
    ]);

    vi.mocked(profileApi.updateProfile).mockResolvedValue({
      id: 1,
      account: "USR001",
      email: "test.user@example.com",
      firstName: "Test",
      lastName: "User",
      phone: "0999888777",
      dateOfBirth: "2000-01-01",
      gender: "MALE",
      address: "456 New Road",
      departmentName: "Software Engineering",
      skills: ["Java", "Spring Boot", "Docker"],
      skillIds: [1, 2, 4],
      roles: [{ id: 20, name: "CONSULTANT" }],
    });
  });

  const renderComponent = () => {
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(
      setLogin({
        token: "token",
        email: "test.user@example.com",
        firstName: "Test",
        lastName: "User",
        role: "ADMIN",
        roles: ["ADMIN"],
        permissions: [],
        rolePermissions: {},
      })
    );
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    return render(
      <Provider store={store}>
        <QueryClientProvider client={queryClient}>
          <MemoryRouter>
            <ProfilePage />
          </MemoryRouter>
        </QueryClientProvider>
      </Provider>
    );
  };

  it("uploads one personal CV and requires removing it before uploading another", async () => {
    vi.mocked(currentAccessApi.get).mockResolvedValue({
      roleCodes: [], permissionCodes: ["CV_UPLOAD"], globalPermissionCodes: [],
      roleAssignments: [], menuGroups: [],
    });
    vi.mocked(profileCvApi.current).mockResolvedValueOnce(null).mockResolvedValue({
      documentId: "cv-1", filename: "candidate.pdf", uploadedAt: "2026-12-11T08:00:00Z",
      status: "COMPLETED", profile: { skills: ["Java"], projects: [{ description: "Built APIs" }] },
    });
    vi.mocked(profileCvApi.upload).mockResolvedValue(undefined);
    vi.mocked(profileCvApi.remove).mockResolvedValue(undefined);
    renderComponent();

    fireEvent.mouseDown(await screen.findByRole("tab", { name: "CV của tôi" }), { button: 0 });
    const input = await screen.findByLabelText("Chọn CV");
    fireEvent.change(input, { target: { files: [new File(["data"], "candidate.txt")] } });
    expect(screen.getByRole("button", { name: "Tải CV lên" })).toBeDisabled();

    const file = new File(["%PDF-1.7"], "candidate.pdf", { type: "application/pdf" });
    fireEvent.change(input, { target: { files: [file] } });
    fireEvent.click(screen.getByRole("button", { name: "Tải CV lên" }));

    expect(await screen.findByText("candidate.pdf")).toBeInTheDocument();
    expect(screen.getByText("Đã phân tích")).toBeInTheDocument();
    expect(screen.getByText("Kỹ năng: Java")).toBeInTheDocument();
    expect(vi.mocked(profileCvApi.upload).mock.calls[0]?.[0]).toBe(file);
    expect(screen.queryByLabelText("Chọn CV")).not.toBeInTheDocument();

    vi.mocked(profileCvApi.current).mockResolvedValue(null);
    fireEvent.click(screen.getByRole("button", { name: "Bỏ CV" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Bỏ CV" }));
    expect(await screen.findByLabelText("Chọn CV")).toBeInTheDocument();
    expect(profileCvApi.remove).toHaveBeenCalledWith("cv-1", expect.anything());
  });

  it("renders profile in view mode and allows editing contact and skills (UFR-SYS-004)", async () => {
    renderComponent();

    // Initial View Mode: displays plain text info and skills
    expect(await screen.findByText("Test User")).toBeInTheDocument();
    expect(screen.getAllByText("test.user@example.com").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("USR001").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Software Engineering").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Java")).toBeInTheDocument();
    expect(screen.getByText("Spring Boot")).toBeInTheDocument();

    // Click "Edit Profile"
    const editBtn = screen.getByRole("button", { name: /Edit Profile/i });
    fireEvent.click(editBtn);

    // In Edit mode, First Name remains non-editable text (no input with label First Name)
    expect(screen.queryByRole("textbox", { name: /First Name/i })).not.toBeInTheDocument();

    // Phone and Address are editable inputs
    const phoneInput = screen.getByLabelText(/^Phone$/i);
    expect(phoneInput).toBeInTheDocument();
    fireEvent.change(phoneInput, { target: { value: "0999888777" } });

    const addressInput = screen.getByLabelText(/^Address$/i);
    expect(addressInput).toBeInTheDocument();
    fireEvent.change(addressInput, { target: { value: "456 New Road" } });

    // Select skill from available system skills
    const skillSelect = screen.getByDisplayValue("Select skill from system...");
    fireEvent.change(skillSelect, { target: { value: "4" } });
    const addSkillBtn = screen.getByRole("button", { name: /^Add$/i });
    fireEvent.click(addSkillBtn);

    expect(screen.getAllByText("Docker").length).toBeGreaterThanOrEqual(1);

    // Click Save Changes
    fireEvent.click(screen.getByRole("button", { name: /Save Changes/i }));

    await waitFor(() => {
      expect(profileApi.updateProfile).toHaveBeenCalledWith(
        expect.objectContaining({
          phone: "0999888777",
          address: "456 New Road",
          skills: expect.arrayContaining(["Docker"]),
          skillIds: expect.arrayContaining([4]),
        })
      );
    });

    // After save, returns to view mode with updated data
    expect(await screen.findByText("456 New Road")).toBeInTheDocument();
  });

  it("prompts revocation of other sessions when changing password (UFR-SYS-003)", async () => {
    renderComponent();

    expect(await screen.findByText("Test User")).toBeInTheDocument();

    // Click "Edit Profile"
    fireEvent.click(screen.getByRole("button", { name: /Edit Profile/i }));

    // Type a new password
    const passwordInput = screen.getByLabelText(/New Password/i);
    fireEvent.change(passwordInput, { target: { value: "newSecretPassword123" } });

    // Click Save Changes
    fireEvent.click(screen.getByRole("button", { name: /Save Changes/i }));

    // Expect security modal prompting session revocation
    expect(
      await screen.findByText(/Would you like to log out of all other active devices/i)
    ).toBeInTheDocument();

    // User chooses "Log out other devices"
    const logoutOthersBtn = screen.getByRole("button", { name: /Log out other devices/i });
    fireEvent.click(logoutOthersBtn);

    await waitFor(() => {
      expect(profileApi.updateProfile).toHaveBeenCalledWith(
        expect.objectContaining({
          password: "newSecretPassword123",
          revokeOtherSessions: true,
        })
      );
    });

  });

  it("manages active sessions in modal and separates audit trail into its own tab (UFR-SYS-003 & AC4)", async () => {
    renderComponent();

    expect(await screen.findByText("Test User")).toBeInTheDocument();

    // Overview tab is active by default, showing personal info, account details, skills, and 2FA together
    const overviewTab = screen.getByRole("tab", { name: /Overview/i });
    const auditTab = screen.getByRole("tab", { name: /Activity & Audit History/i });
    expect(overviewTab).toHaveAttribute("aria-selected", "true");
    expect(auditTab).toHaveAttribute("aria-selected", "false");
    expect(screen.getByText("Personal Information")).toBeInTheDocument();
    expect(screen.getByText("Account Details")).toBeInTheDocument();
    expect(screen.getByText("Two-Factor Authentication (2FA)")).toBeInTheDocument();
    expect(screen.queryByText("PROFILE_UPDATE")).not.toBeInTheDocument();

    // Switch to Audit tab -> displays user's audit trail
    fireEvent.mouseDown(auditTab, { button: 0, ctrlKey: false });
    expect(auditTab).toHaveAttribute("aria-selected", "true");
    expect(await screen.findByText("PROFILE_UPDATE")).toBeInTheDocument();

    // Clicking "Edit Profile" while on Audit tab returns to Overview in edit mode
    fireEvent.click(screen.getByRole("button", { name: /Edit Profile/i }));
    expect(overviewTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByLabelText(/^Phone$/i)).toBeInTheDocument();

    // Click "Active Sessions" button to open the modal
    const activeSessionsBtn = screen.getByRole("button", { name: /Active Sessions/i });
    fireEvent.click(activeSessionsBtn);

    // Active sessions visible inside modal
    expect(await screen.findByText("Current Device")).toBeInTheDocument();
    expect(screen.getByText("Session #101")).toBeInTheDocument();
    expect(screen.getByText("Session #102")).toBeInTheDocument();
  });

  it("revokes all sessions and logs out the user clearing local storage token (UFR-SYS-003)", async () => {
    localStorage.setItem("token", "dummy-active-token");
    renderComponent();

    expect(await screen.findByText("Test User")).toBeInTheDocument();

    const activeSessionsBtn = screen.getByRole("button", { name: /Active Sessions/i });
    fireEvent.click(activeSessionsBtn);

    expect(await screen.findByText("Current Device")).toBeInTheDocument();

    const logoutAllBtn = screen.getByRole("button", { name: /Log out all/i });
    fireEvent.click(logoutAllBtn);

    const confirmBtn = screen.getByRole("button", { name: /^Log out all devices$/i });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(profileApi.revokeAllSessions).toHaveBeenCalled();
      expect(localStorage.getItem("token")).toBeNull();
    });
  });

  it("does not update or open session confirmation for a password that violates current policy", async () => {
    renderComponent();
    await screen.findByText("Test User");
    fireEvent.click(screen.getByRole("button", { name: /Edit Profile/i }));
    fireEvent.change(screen.getByLabelText(/New Password/i), { target: { value: "short" } });
    fireEvent.click(screen.getByRole("button", { name: /Save Changes/i }));
    await waitFor(() => expect(passwordPolicyApi.getPublic).toHaveBeenCalled());
    expect(profileApi.updateProfile).not.toHaveBeenCalled();
    expect(screen.queryByText(/Would you like to log out of all other active devices/i)).not.toBeInTheDocument();
  });
  it("does not update when the current password policy cannot be loaded", async () => {
    vi.mocked(passwordPolicyApi.getPublic).mockRejectedValue(new Error("offline"));
    renderComponent();
    await screen.findByText("Test User");
    fireEvent.click(screen.getByRole("button", { name: /Edit Profile/i }));
    fireEvent.change(screen.getByLabelText(/New Password/i), { target: { value: "NewSecret123!" } });
    fireEvent.click(screen.getByRole("button", { name: /Save Changes/i }));
    await waitFor(() => expect(passwordPolicyApi.getPublic).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByRole("button", { name: /Save Changes/i })).toBeEnabled());
    expect(profileApi.updateProfile).not.toHaveBeenCalled();
  });

});
