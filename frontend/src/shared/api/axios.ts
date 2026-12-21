import { getAuthStorageItem, getStoredRememberMe } from "@/shared/auth/auth-storage";
import axios from "axios";
import { store } from "@/shared/auth/store/store";
import { setLogin, setLogout } from "@/shared/auth/store/authSlice";
import { normalizeAuthRolePayload } from "@/shared/utils/rbac.utils";
import { isDevAuthBypassEnabled } from "@/shared/auth/dev-auth";

interface BackendAuthenticationResponse {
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
}

const API_BASE_URL = import.meta.env.VITE_API_URL || "/api";

const mapAuthResponse = (data: BackendAuthenticationResponse) => {
    const token = data.accessToken ?? data.access_token ?? data.token;
    if (typeof token !== "string" || !token.trim()) {
        throw new Error("The authentication response did not include an access token.");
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
        email: data.email,
        firstName: data.firstName,
        lastName: data.lastName,
        role: normalized.role,
        roles: normalized.roles,
        permissions: normalized.permissions,
        rolePermissions: normalized.rolePermissions,
    };
};

const axiosInstance = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        "Content-Type": "application/json",
    },
    withCredentials: true,
});

const isApiEnvelope = (
    value: unknown,
): value is { status: number; message: string; data: unknown } =>
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    "status" in value &&
    "message" in value &&
    "data" in value;

axiosInstance.interceptors.request.use(
    (config) => {
        const token = getAuthStorageItem("token");
        const requestUrl = config.url ?? "";
        const isAuthRequest = requestUrl.startsWith("/auth/") || requestUrl.includes("/auth/");

        if (token && (!isAuthRequest || requestUrl === "/auth/me")) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    },
);

// Concurrent expired requests share one rotation instead of racing the refresh cookie.
let refreshInFlight: Promise<ReturnType<typeof mapAuthResponse>> | null = null;

axiosInstance.interceptors.response.use(
    (response) => {
        if (isApiEnvelope(response.data)) {
            response.data = response.data.data;
        }
        return response;
    },
    async (error) => {
        if (isDevAuthBypassEnabled) {
            return Promise.reject(error);
        }

        const originalReq = error.config;
        const requestUrl = originalReq?.url ?? "";

        if (!originalReq) {
            return Promise.reject(error);
        }

        if (
            error?.response?.status === 401 &&
            !originalReq._retry &&
            !requestUrl.includes("/auth/login") &&
            !requestUrl.includes("/auth/logout") &&
            !requestUrl.includes("/auth/refresh") &&
            !requestUrl.includes("/auth/2fa/verify")
        ) {
            originalReq._retry = true;
            try {
                const currentToken = getAuthStorageItem("token");
                const failedToken = originalReq.headers?.Authorization;
                if (currentToken && failedToken && failedToken !== `Bearer ${currentToken}`) {
                    originalReq.headers.Authorization = `Bearer ${currentToken}`;
                    return axiosInstance(originalReq);
                }
                if (!refreshInFlight) {
                    refreshInFlight = axiosInstance.post<BackendAuthenticationResponse>("/auth/refresh", {})
                        .then(res => {
                            const data = mapAuthResponse(res.data);
                            store.dispatch(setLogin(data));
                            return data;
                        }).finally(() => { refreshInFlight = null; });
                }
                const authData = await refreshInFlight;
                originalReq.headers = {
                    ...originalReq.headers,
                    Authorization: `Bearer ${authData.token}`,
                };

                return axiosInstance(originalReq);
            } catch (err) {
                store.dispatch(setLogout());
                window.location.href = "/login?error=session_ended";
                return Promise.reject(err);
            }
        }

        if (error?.response?.status === 401 && originalReq._retry) {
            store.dispatch(setLogout());
            window.location.href = "/login?error=session_ended";
        }
        return Promise.reject(error);
    },
);

export default axiosInstance;
