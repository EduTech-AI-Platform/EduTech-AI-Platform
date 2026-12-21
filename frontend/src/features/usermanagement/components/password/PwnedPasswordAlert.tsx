import { useState, useEffect } from "react";
import { pwnedPasswordApi } from "@/features/usermanagement/api";
import { ShieldAlert } from "lucide-react";

interface PwnedPasswordAlertProps {
  password?: string;
  className?: string;
  debounceMs?: number;
}

export function PwnedPasswordAlert({
  password = "",
  className = "",
  debounceMs = 500,
}: PwnedPasswordAlertProps) {
  const [result, setResult] = useState<{
    isPwned: boolean;
    breachCount: number;
    isChecking: boolean;
  }>({
    isPwned: false,
    breachCount: 0,
    isChecking: false,
  });

  useEffect(() => {
    // Reset if password is too short or empty
    if (!password || password.trim().length < 4) {
      setResult({ isPwned: false, breachCount: 0, isChecking: false });
      return;
    }

    setResult((prev) => ({ ...prev, isChecking: true }));

    const timer = setTimeout(async () => {
      try {
        const check = await pwnedPasswordApi.check(password);
        setResult({
          isPwned: check.isPwned,
          breachCount: check.breachCount,
          isChecking: false,
        });
      } catch {
        setResult({ isPwned: false, breachCount: 0, isChecking: false });
      }
    }, debounceMs);

    return () => clearTimeout(timer);
  }, [password, debounceMs]);

  if (!result.isPwned) {
    return null;
  }

  return (
    <div
      role="alert"
      className={`rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-300 space-y-1.5 transition-all ${className}`}
    >
      <div className="flex items-center gap-2 font-semibold">
        <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
        <span>Warning: Compromised Password Detected</span>
      </div>

      <p className="text-amber-800/90 dark:text-amber-300/90 leading-relaxed">
        This password was found in{" "}
        <strong className="font-semibold text-amber-950 dark:text-amber-200">
          {result.breachCount.toLocaleString()}
        </strong>{" "}
        known data breaches.
      </p>

      <p className="text-[11px] text-amber-700/80 dark:text-amber-400/80">
        You may still choose to keep this password, but choosing a unique passphrase is strongly recommended.
      </p>
    </div>
  );
}
