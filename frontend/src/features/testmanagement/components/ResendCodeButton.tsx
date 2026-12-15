import {
  resendLabel,
  secondsLeftUntil,
} from "@/features/testmanagement/utils/entryCodeDelivery.utils";
import { Button } from "@/shared/components/ui/button";
import { useEffect, useState } from "react";

const TICK_MS = 1000;

export function ResendCodeButton({
  deadlineMs,
  busy,
  onResend,
}: {
  deadlineMs: number;
  busy: boolean;
  onResend: () => void;
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), TICK_MS);
    return () => window.clearInterval(timer);
  }, []);

  const secondsLeft = secondsLeftUntil(deadlineMs, nowMs);

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={busy || secondsLeft > 0}
      onClick={onResend}
    >
      {resendLabel(secondsLeft)}
    </Button>
  );
}
