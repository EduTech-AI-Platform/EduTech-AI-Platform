import { authApi } from "@/shared/auth/api/auth.api";
import { setLogout } from "@/shared/auth/store/authSlice";
import type { RootState } from "@/shared/auth/store/store";
import { useEffect, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";

export const LogoutPage = () => {
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const { isAuthenticated } = useSelector((state: RootState) => state.auth);
    const logoutStarted = useRef(false);

    useEffect(() => {
        if (logoutStarted.current) return;
        logoutStarted.current = true;

        // End the client session and leave the current page without waiting for the API.
        if (isAuthenticated) {
            void authApi.logout().catch(() => undefined);
        }
        dispatch(setLogout());
        navigate("/login", { replace: true });
    }, [dispatch, isAuthenticated, navigate]);

    return null;
};
