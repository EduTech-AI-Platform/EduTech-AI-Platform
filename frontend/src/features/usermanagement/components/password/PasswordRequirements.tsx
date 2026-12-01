import { useQuery } from "@tanstack/react-query";
import { Check, Circle } from "lucide-react";
import { passwordPolicyApi } from "@/features/usermanagement/api";
import type { PasswordPolicyDTO } from "../../types/password-policy";
import { evaluatePassword } from "../../utils/password-policy.utils";
import { PwnedPasswordAlert } from "./PwnedPasswordAlert";

interface PasswordRequirementsProps {
  password?: string;
  policy?: PasswordPolicyDTO | null;
  className?: string;
  showBreachWarning?: boolean;
}

export function PasswordRequirements({
  password = "",
  policy: initialPolicy,
  className = "",
  showBreachWarning = true,
}: PasswordRequirementsProps) {
  const { data: fetchedPolicy } = useQuery({
    queryKey: ["password-policy-public"],
    queryFn: passwordPolicyApi.getPublic,
    enabled: initialPolicy === undefined,
    staleTime: 5 * 60 * 1000,
  });

  const policy = initialPolicy !== undefined ? initialPolicy : fetchedPolicy;
  const requirements = evaluatePassword(password, policy);

  if (!policy || requirements.length === 0) {
    return showBreachWarning ? <PwnedPasswordAlert password={password} className={className} /> : null;
  }

  return (
    <div className={`space-y-2 ${className}`}>
      <div className="rounded-lg border bg-muted/30 p-3 text-xs space-y-2">
        <p className="font-medium text-foreground/80">Password requirements:</p>
        <ul className="space-y-1">
          {requirements.map((req) => (
            <li
              key={req.id}
              className={`flex items-center gap-2 transition-colors ${
                req.met ? "text-emerald-600 dark:text-emerald-400 font-medium" : "text-muted-foreground"
              }`}
            >
              {req.met ? (
                <Check className="h-3.5 w-3.5 shrink-0 stroke-[2.5]" />
              ) : (
                <Circle className="h-3.5 w-3.5 shrink-0 stroke-[1.5] text-muted-foreground/60" />
              )}
              <span>{req.label}</span>
            </li>
          ))}
        </ul>
      </div>

      {showBreachWarning && <PwnedPasswordAlert password={password} />}
    </div>
  );
}
