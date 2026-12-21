import { clearAuthStorage, persistAuthStorage } from "@/shared/auth/auth-storage";
import { useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useDispatch } from "react-redux";
import { setLogin } from "@/shared/auth/store/authSlice";
import { authApi } from "@/shared/auth/api/auth.api";

export const OAuth2RedirectPage = () => {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const dispatch = useDispatch();

    useEffect(() => {
        const error = searchParams.get("error");
        const token = searchParams.get("token");

        if (error) {
            navigate("/login?error=google_auth_failed", { replace: true });
            return;
        }

        if (!token) {
            navigate("/login?error=google_token_missing", { replace: true });
            return;
        }

        const loadUserProfile = async () => {
            try {
                persistAuthStorage({ token }, true);
                const userData = await authApi.getMe();
                dispatch(setLogin({ ...userData, token }));
                navigate("/", { replace: true });
            } catch {
                clearAuthStorage();
                navigate("/login?error=google_token_invalid", { replace: true });
            }
        };

        loadUserProfile();
    }, [searchParams, dispatch, navigate]);

    return (
        <div className="flex h-screen items-center justify-center">
            <p>Processing...</p>
        </div>
    );
};
