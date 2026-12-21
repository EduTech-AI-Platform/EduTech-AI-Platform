import { clearAuthStorage, getAuthStorageItem, getStoredRememberMe } from "@/shared/auth/auth-storage";
import axiosInstance from "@/shared/api/axios";
import { normalizeAuthRolePayload } from "@/shared/utils/rbac.utils";
import {
    type ForgotPasswordEmailRequest,
    type ForgotPasswordRequest,
    type LoginRequest,
    type LoginResponse,
    type TwoFactorLoginRequest,
    type TwoFactorSetupResponse,
    type TwoFactorStatusResponse,
} from "../types/auth";

interface BackendAuthenticationResponse {
    rememberMe?: boolean;
    accessToken?: string;
    access_token?: string;
    token?: string;
    email?: string;
    firstName?: string;
    lastName?: string;
    role?: string;
    roles?: string[];
    permissions?: string[];
    rolePermissions?: Record<string, string[]>;
    nextAction?: "CHANGE_TEMPORARY_PASSWORD";
    passwordChangeToken?: string;
    twoFactorRequired?: boolean;
    twoFactorToken?: string;
}

const mapAuthResponse = (data: BackendAuthenticationResponse, fallbackToken?: string): LoginResponse => {
    const token = data.accessToken ?? data.access_token ?? data.token ?? fallbackToken ?? getAuthStorageItem("token");
    if (typeof token !== "string" || !token.trim()) {
        throw new Error("Login succeeded, but the server response did not include an access token.");
    }

    const normalized = normalizeAuthRolePayload({
        role: data.role,
        roles: data.roles,
        permissions: data.permissions,
        rolePermissions: data.rolePermissions,
    });

    return {
        token,
        rememberMe: data.rememberMe ?? getStoredRememberMe(),
        email: data.email ?? "",
        firstName: data.firstName ?? "",
        lastName: data.lastName ?? "",
        role: normalized.role,
        roles: normalized.roles,
        permissions: normalized.permissions,
        rolePermissions: normalized.rolePermissions,
    };
};

export const authApi = {
    login: async (credentials: LoginRequest): Promise<LoginResponse> => {
        const response = await axiosInstance.post<BackendAuthenticationResponse>("/auth/login", {
            email: credentials.email,
            password: credentials.password,
            rememberMe: credentials.rememberMe ?? credentials.isRememberedMe ?? false,
        });
        const data = response.data;
        if (data.nextAction === "CHANGE_TEMPORARY_PASSWORD") {
            if (!data.passwordChangeToken) throw new Error("The server did not provide a password setup session.");
            return {
                token: "", email: credentials.email, firstName: "", lastName: "", role: "",
                roles: [], permissions: [], rolePermissions: {},
                nextAction: data.nextAction, passwordChangeToken: data.passwordChangeToken,
            };
        }
        if (data.twoFactorRequired) {
            return {
                token: "",
                email: credentials.email,
                firstName: "",
                lastName: "",
                role: "",
                roles: [],
                permissions: [],
                rolePermissions: {},
                twoFactorRequired: true,
                twoFactorToken: data.twoFactorToken,
            };
        }
        return mapAuthResponse(data);
    },

    verifyTwoFactor: async (request: TwoFactorLoginRequest): Promise<LoginResponse> => {
        const response = await axiosInstance.post<BackendAuthenticationResponse>(
            "/auth/2fa/verify",
            request
        );
        return mapAuthResponse(response.data);
    },

    getMe: async (): Promise<LoginResponse> => {
        const response = await axiosInstance.get<BackendAuthenticationResponse>("/auth/me");
        return mapAuthResponse(response.data);
    },

    logout: async () => {
        try {
            await axiosInstance.post("/auth/logout");
        } finally {
            clearAuthStorage();
        }
    },

    forgotPassword: async (data: ForgotPasswordEmailRequest): Promise<void> => {
        await axiosInstance.post("/auth/forgot-password", { email: data.email });
    },

    resetPassword: async (data: ForgotPasswordRequest): Promise<void> => {
        await axiosInstance.patch("/auth/reset-password", {
            token: data.token,
            newPassword: data.newPassword,
        });
    },

    setPassword: async (data: { token: string; password: string; confirmPassword: string }): Promise<void> => {
        await axiosInstance.post("/auth/set-password", data);
    },

    verifySetPasswordToken: async (token: string): Promise<{ valid: boolean }> => {
        const response = await axiosInstance.get<{ valid: boolean }>("/auth/set-password/verify", {
            params: { token },
        });
        return response.data;
    },
};

export const twoFactorApi = {
    getStatus: async (): Promise<TwoFactorStatusResponse> => {
        const response = await axiosInstance.get<TwoFactorStatusResponse>("/profile/2fa/status");
        return response.data;
    },
    setup: async (): Promise<TwoFactorSetupResponse> => {
        const response = await axiosInstance.post<TwoFactorSetupResponse>("/profile/2fa/setup");
        return response.data;
    },
    enable: async (code: string): Promise<string[]> => {
        const response = await axiosInstance.post<string[]>("/profile/2fa/enable", { code });
        return response.data;
    },
    disable: async (code: string): Promise<void> => {
        await axiosInstance.post("/profile/2fa/disable", { code });
    },
    regenerateBackupCodes: async (code: string): Promise<string[]> => {
        const response = await axiosInstance.post<string[]>("/profile/2fa/backup-codes/regenerate", { code });
        return response.data;
    },
};
