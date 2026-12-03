import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { motion, AnimatePresence } from "motion/react";
import { useDispatch, useSelector } from "react-redux";
import { setLogin } from "@/shared/auth/store/authSlice";
import { authApi } from "@/shared/auth/api/auth.api";
import axios from "axios";
import { Eye, EyeOff, ShieldCheck, KeyRound, ArrowLeft, Clock } from "lucide-react";
import type { RootState } from "@/shared/auth/store/store";
import { OtpInput } from "@/shared/components/ui/otp-input";

const getOAuthErrorMessage = (errorParam: string | null): string => {
    switch (errorParam) {
        case "session_ended":
            return "Your session has expired or was revoked. Please sign in again.";
        case "google_auth_failed":
            return "Google sign-in failed. Please try again.";
        case "google_token_missing":
            return "Google sign-in did not return an access token.";
        case "google_token_invalid":
            return "Google sign-in returned an invalid token.";
        case "true":
            return "Unable to complete sign-in. Please try again.";
        default:
            return "";
    }
};

export const LoginPage: React.FC = () => {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [isRememberedMe, setIsRememberedMe] = useState<boolean>(false);
    const [error, setError] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    // 2FA state
    const [requires2FA, setRequires2FA] = useState(false);
    const [twoFactorToken, setTwoFactorToken] = useState("");
    const [otpCode, setOtpCode] = useState("");
    const [isBackupMode, setIsBackupMode] = useState(false);
    const [backupCode, setBackupCode] = useState("");
    const [timeLeft, setTimeLeft] = useState(300); // 5 minutes TTL

    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const dispatch = useDispatch();
    const isAuthenticated = useSelector((state: RootState) => state.auth.isAuthenticated);

    useEffect(() => {
        if (isAuthenticated) {
            navigate("/", { replace: true });
        }
    }, [isAuthenticated, navigate]);

    useEffect(() => {
        const oauthErrorMessage = getOAuthErrorMessage(searchParams.get("error"));
        if (oauthErrorMessage) {
            setError(oauthErrorMessage);
        }
    }, [searchParams]);

    // Timer for 2FA token expiry
    useEffect(() => {
        if (!requires2FA) return;
        setTimeLeft(300);

        const interval = setInterval(() => {
            setTimeLeft((prev) => {
                if (prev <= 1) {
                    clearInterval(interval);
                    setError("Verification session expired. Please enter your credentials again.");
                    setRequires2FA(false);
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);

        return () => clearInterval(interval);
    }, [requires2FA]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        setIsLoading(true);
        const cleanEmail = email.trim();
        const cleanPassword = password.trim();
        try {
            const res = await authApi.login({ email: cleanEmail, password: cleanPassword, isRememberedMe });
            if (res.nextAction === "CHANGE_TEMPORARY_PASSWORD" && res.passwordChangeToken) {
                setPassword("");
                navigate("/initial-password", { replace: true, state: { passwordChangeToken: res.passwordChangeToken } });
                return;
            }
            if (res.twoFactorRequired && res.twoFactorToken) {
                setTwoFactorToken(res.twoFactorToken);
                setRequires2FA(true);
                setOtpCode("");
                setBackupCode("");
                setIsBackupMode(false);
                setError("");
                return;
            }
            dispatch(setLogin(res));
        } catch (err) {
            if (axios.isAxiosError(err)) {
                if (!err.response) {
                    setError(err.message || "Unable to connect to the server.");
                } else {
                    const backendMsg = err.response.data?.message;
                    setError(backendMsg || "Invalid email or password");
                }
            } else if (err instanceof Error) {
                setError(err.message);
            } else {
                setError("An unexpected error occurred!");
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handleVerify2FA = async (codeToVerify?: string) => {
        const code = (codeToVerify || (isBackupMode ? backupCode : otpCode)).trim();
        if (!code) {
            setError(isBackupMode ? "Please enter a backup code" : "Please enter the 6-digit verification code");
            return;
        }

        setError("");
        setIsLoading(true);
        try {
            const res = await authApi.verifyTwoFactor({
                twoFactorToken,
                code,
            });
            dispatch(setLogin(res));
        } catch (err) {
            if (axios.isAxiosError(err)) {
                const backendMsg = err.response?.data?.message;
                setError(backendMsg || "Invalid verification code");
            } else if (err instanceof Error) {
                setError(err.message);
            } else {
                setError("Verification failed. Please try again.");
            }
            // Clear input so user can type again
            if (!isBackupMode) {
                setOtpCode("");
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handleBackToLogin = () => {
        setRequires2FA(false);
        setTwoFactorToken("");
        setOtpCode("");
        setBackupCode("");
        setIsBackupMode(false);
        setError("");
    };

    const formatTime = (seconds: number) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, "0")}`;
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-background p-4">
            <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, ease: "easeOut" }}
                className="max-w-md w-full border rounded-xl shadow-lg p-8 bg-card text-card-foreground overflow-hidden"
            >
                <AnimatePresence mode="wait">
                    {!requires2FA ? (
                        <motion.div
                            key="login-form"
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: 20 }}
                            transition={{ duration: 0.3 }}
                        >
                            <div className="space-y-2 text-center mb-8">
                                <h2 className="text-3xl font-bold tracking-tight">Welcome back!</h2>
                                <p className="text-sm text-muted-foreground">Sign in to your account</p>
                            </div>

                            {error && (
                                <div className="mb-6 p-3 bg-destructive/15 border border-destructive/30 text-destructive text-sm rounded-md">
                                    {error}
                                </div>
                            )}

                            <form onSubmit={handleSubmit} className="space-y-5">
                                <div className="space-y-2">
                                    <label
                                        htmlFor="email"
                                        className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                                    >
                                        Email
                                    </label>
                                    <Input
                                        type="email"
                                        id="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        required
                                        placeholder="admin@example.com"
                                        className="bg-background"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <label htmlFor="password" className="text-sm font-medium leading-none">
                                            Password
                                        </label>
                                    </div>
                                    <div className="flex justify-items-center">
                                        <Input
                                            type={showPassword ? "text" : "password"}
                                            id="password"
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            required
                                            placeholder="••••••••"
                                            className="bg-background"
                                        />
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={() => setShowPassword((prev) => !prev)}
                                            style={{ marginLeft: "10px" }}
                                        >
                                            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                        </Button>
                                    </div>
                                </div>

                                <div className="flex items-center space-x-2">
                                    <Checkbox
                                        id="remember"
                                        checked={isRememberedMe}
                                        onCheckedChange={(checked: boolean) => setIsRememberedMe(checked)}
                                    />
                                    <label htmlFor="remember" className="text-sm font-medium leading-none cursor-pointer">
                                        Remember me
                                    </label>
                                </div>

                                <Button type="submit" className="w-full" disabled={isLoading}>
                                    {isLoading ? (
                                        <span className="flex items-center gap-2">
                                            <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                                                <circle
                                                    className="opacity-25"
                                                    cx="12"
                                                    cy="12"
                                                    r="10"
                                                    stroke="currentColor"
                                                    strokeWidth="4"
                                                    fill="none"
                                                />
                                                <path
                                                    className="opacity-75"
                                                    fill="currentColor"
                                                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                                                />
                                            </svg>
                                            Processing...
                                        </span>
                                    ) : (
                                        "Login"
                                    )}
                                </Button>
                            </form>

                            <div className="mt-8 pt-6 border-t border-dashed">
                                <p className="text-xs font-semibold uppercase text-muted-foreground mb-3">(Test Only):</p>
                                <div className="space-y-2 text-sm bg-muted/50 p-3 rounded-lg border">
                                    <p className="flex justify-between">
                                        <span className="text-muted-foreground font-mono text-[11px]">ADMIN:</span>
                                        <span className="font-medium">admin@example.com / password123</span>
                                    </p>
                                    <p className="flex justify-between">
                                        <span className="text-muted-foreground font-mono text-[11px]">TRAINEE:</span>
                                        <span className="font-medium">trainee@example.com / password123</span>
                                    </p>
                                    <p className="flex justify-between">
                                        <span className="text-muted-foreground font-mono text-[11px]">INSTRUCTOR:</span>
                                        <span className="font-medium">instructor@example.com / password123</span>
                                    </p>
                                </div>
                            </div>
                        </motion.div>
                    ) : (
                        <motion.div
                            key="otp-step"
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -20 }}
                            transition={{ duration: 0.3 }}
                            className="space-y-6"
                        >
                            <div className="text-center space-y-2">
                                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
                                    {isBackupMode ? <KeyRound className="h-7 w-7" /> : <ShieldCheck className="h-7 w-7" />}
                                </div>
                                <h2 className="text-2xl font-bold tracking-tight">Two-Factor Authentication</h2>
                                <p className="text-sm text-muted-foreground">
                                    {isBackupMode
                                        ? "Enter one of your 8-character recovery backup codes"
                                        : "Enter the 6-digit code from your authenticator app"}
                                </p>
                            </div>

                            {/* Countdown Timer */}
                            <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground bg-muted/40 py-1.5 px-3 rounded-full w-fit mx-auto border">
                                <Clock className="h-3.5 w-3.5 text-primary" />
                                <span>Code valid for</span>
                                <span className="font-mono font-semibold text-foreground">{formatTime(timeLeft)}</span>
                            </div>

                            {error && (
                                <div className="p-3 bg-destructive/15 border border-destructive/30 text-destructive text-sm rounded-md text-center">
                                    {error}
                                </div>
                            )}

                            <div className="space-y-4">
                                {!isBackupMode ? (
                                    <div className="py-2">
                                        <OtpInput
                                            value={otpCode}
                                            onChange={setOtpCode}
                                            onComplete={(code) => handleVerify2FA(code)}
                                            disabled={isLoading}
                                            autoFocus={true}
                                        />
                                    </div>
                                ) : (
                                    <div className="space-y-2">
                                        <Input
                                            type="text"
                                            placeholder="e.g. ABCD-EFGH"
                                            value={backupCode}
                                            onChange={(e) => setBackupCode(e.target.value.toUpperCase())}
                                            className="text-center tracking-widest font-mono text-base uppercase bg-background"
                                            autoFocus
                                            disabled={isLoading}
                                            onKeyDown={(e) => {
                                                if (e.key === "Enter") {
                                                    e.preventDefault();
                                                    handleVerify2FA();
                                                }
                                            }}
                                        />
                                    </div>
                                )}

                                <Button
                                    type="button"
                                    onClick={() => handleVerify2FA()}
                                    className="w-full"
                                    disabled={isLoading || (!isBackupMode && otpCode.length !== 6) || (isBackupMode && !backupCode.trim())}
                                >
                                    {isLoading ? "Verifying..." : "Verify & Sign In"}
                                </Button>

                                <div className="flex items-center justify-between pt-2 text-xs">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setIsBackupMode((prev) => !prev);
                                            setError("");
                                        }}
                                        className="text-primary hover:underline font-medium"
                                    >
                                        {isBackupMode ? "Use authenticator app code" : "Use a backup code instead"}
                                    </button>

                                    <button
                                        type="button"
                                        onClick={handleBackToLogin}
                                        className="flex items-center gap-1 text-muted-foreground hover:text-foreground"
                                    >
                                        <ArrowLeft className="h-3.5 w-3.5" />
                                        Back to login
                                    </button>
                                </div>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </motion.div>
        </div>
    );
};
