/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, type ReactNode } from "react";
import { useSelector, useDispatch } from "react-redux";
import { type RootState } from "@/shared/auth/store/store";
import { setLogin, setLogout } from "../store/authSlice";
import { type AuthContextType, type LoginRequest, type LoginResponse } from "../types/auth";
import { authApi } from "../api/auth.api";
import { useCurrentAccess } from "@/shared/hooks/useCurrentAccess";
import { normalizePermission } from "@/shared/utils/rbac.utils";

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const dispatch = useDispatch();
    const accessQuery = useCurrentAccess();
    const { token, email, firstName, lastName, role, roles, isAuthenticated } = useSelector(
        (state: RootState) => state.auth,
    );

    const user = isAuthenticated
        ? ({ email, firstName, lastName, role, roles, permissions: accessQuery.data?.permissionCodes ?? [], rolePermissions: {}, token } as LoginResponse)
        : null;

    const permissions = accessQuery.data?.permissionCodes ?? [];
    const hasPermission = (permission: string) =>
        permissions.some((item) => normalizePermission(item) === normalizePermission(permission));
    const hasAnyPermission = (required: string[]) => required.some(hasPermission);
    const hasAllPermissions = (required: string[]) => required.every(hasPermission);

    const login = async (credentials: LoginRequest): Promise<LoginResponse> => {
        const response = await authApi.login(credentials);
        if (!response.nextAction && !response.twoFactorRequired) dispatch(setLogin(response));
        return response;
    };

    const logout = () => {
        dispatch(setLogout());
    };

    const setGoogleUser = (userData: LoginResponse) => dispatch(setLogin(userData));

    const value: AuthContextType = {
        user,
        login,
        logout,
        hasPermission,
        hasAnyPermission,
        hasAllPermissions,
        isAuthenticated,
        setGoogleUser,
    };

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error("useAuth must be used within an AuthProvider");
    }
    return context;
};
