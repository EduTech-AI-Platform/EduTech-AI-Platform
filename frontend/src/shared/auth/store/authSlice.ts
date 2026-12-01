import { clearAuthStorage, getAuthStorageItem, getStoredRememberMe, persistAuthStorage } from "@/shared/auth/auth-storage";
import type { AuthState, LoginResponse } from "@/shared/auth/types/auth";
import { normalizeAuthRolePayload } from "@/shared/utils/rbac.utils";
import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

const parseStringArrayFromStorage = (key: string): string[] => {
    const rawValue = getAuthStorageItem(key);
    if (!rawValue) {
        return [];
    }

    try {
        const parsed = JSON.parse(rawValue);
        if (!Array.isArray(parsed)) {
            return [];
        }

        return parsed.filter((item): item is string => typeof item === "string");
    } catch {
        return [];
    }
};

const parseRolePermissionsFromStorage = (): Record<string, string[]> => {
    const rawRolePermissions = getAuthStorageItem("rolePermissions");
    if (!rawRolePermissions) {
        return {};
    }

    try {
        const parsed = JSON.parse(rawRolePermissions);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
            return {};
        }

        return Object.entries(parsed).reduce<Record<string, string[]>>((acc, [role, permissions]) => {
            if (!Array.isArray(permissions)) {
                return acc;
            }

            acc[role] = permissions.filter((item): item is string => typeof item === "string");
            return acc;
        }, {});
    } catch {
        return {};
    }
};

const initialAuthData = normalizeAuthRolePayload({
    role: getAuthStorageItem("role") || "",
    roles: parseStringArrayFromStorage("roles"),
    permissions: parseStringArrayFromStorage("permissions"),
    rolePermissions: parseRolePermissionsFromStorage(),
});

const initialState: AuthState = {
    token: getAuthStorageItem("token") || "",
    email: getAuthStorageItem("email") || "",
    firstName: getAuthStorageItem("firstName") || "",
    lastName: getAuthStorageItem("lastName") || "",
    role: initialAuthData.role,
    roles: initialAuthData.roles,
    permissions: initialAuthData.permissions,
    rolePermissions: initialAuthData.rolePermissions,
    isAuthenticated: !!getAuthStorageItem("token"),
};

const authSlice = createSlice({
    name: "auth",
    initialState,
    reducers: {
        setLogin: (state, action: PayloadAction<LoginResponse>) => {
            const {
                token,
                permissions = [],
                rolePermissions = {},
                roles = [],
                email,
                firstName,
                lastName,
                role,
            } = action.payload;

            const normalized = normalizeAuthRolePayload({
                role,
                roles,
                permissions,
                rolePermissions,
            });

            state.token = token || "";
            state.email = email || "";
            state.permissions = normalized.permissions;
            state.firstName = firstName || "";
            state.lastName = lastName || "";
            state.role = normalized.role;
            state.roles = normalized.roles;
            state.rolePermissions = normalized.rolePermissions;
            state.isAuthenticated = !!token;

            persistAuthStorage({
                token: token || "", email: email || "", firstName: firstName || "", lastName: lastName || "",
                role: normalized.role, roles: JSON.stringify(normalized.roles),
                permissions: JSON.stringify(normalized.permissions), rolePermissions: JSON.stringify(normalized.rolePermissions),
            }, action.payload.rememberMe ?? getStoredRememberMe());
        },
        setLogout: (state) => {
            state.token = "";
            state.email = "";
            state.firstName = "";
            state.lastName = "";
            state.role = "";
            state.roles = [];
            state.permissions = [];
            state.rolePermissions = {};
            state.isAuthenticated = false;
            clearAuthStorage();
        },
    },
});

export const { setLogin, setLogout } = authSlice.actions;
export default authSlice.reducer;
