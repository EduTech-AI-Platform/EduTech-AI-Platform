import { useEffect } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { getAllowedCopilotActions } from "./copilot-actions";
import type { CopilotEffectivePolicy } from "./copilot.types";
import { useCopilot } from "./CopilotContext";

export const COPILOT_TRIGGER_ID = "ai-copilot-trigger";
export const COPILOT_DIALOG_ID = "ai-copilot-drawer";

function isEditing(element: EventTarget | null): boolean {
  if (!(element instanceof HTMLElement)) return false;
  const editable = element.closest("[contenteditable]");
  return Boolean(element.closest("input, textarea") ||
    (editable && editable.getAttribute("contenteditable")?.toLowerCase() !== "false"));
}

export function AiCopilotButton({ hasQueries = false, effectivePolicy }: {
  hasQueries?: boolean;
  effectivePolicy?: CopilotEffectivePolicy;
}) {
  const { open, setOpen } = useCopilot();
  const { hasPermission, isAccessError } = usePermissions();
  const allowed = !isAccessError && (effectivePolicy?.enabled ?? true)
    && ((effectivePolicy ? effectivePolicy.queries.length > 0 : hasQueries)
      || getAllowedCopilotActions(hasPermission).some(({ id }) => !effectivePolicy || effectivePolicy.allowedActionIds.includes(id)));

  useEffect(() => {
    if (!allowed || open) return;

    function openFromShortcut(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || event.isComposing ||
        !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey ||
        event.key.toLowerCase() !== "k" ||
        isEditing(event.target) || isEditing(document.activeElement)) return;

      event.preventDefault();
      setOpen(true);
    }

    window.addEventListener("keydown", openFromShortcut);
    return () => window.removeEventListener("keydown", openFromShortcut);
  }, [allowed, open, setOpen]);

  if (!allowed || open) return null;

  return (
    <Button
      id={COPILOT_TRIGGER_ID}
      type="button"
      size="icon"
      className="fixed bottom-6 right-6 z-40 size-13 rounded-full shadow-lg transition-transform hover:scale-105 motion-reduce:transition-none"
      aria-label="Open AI Copilot"
      aria-haspopup="dialog"
      aria-expanded={false}
      aria-keyshortcuts="Control+k Meta+k"
      title="AI Copilot (Ctrl+K)"
      onClick={(event) => {
        event.currentTarget.focus({ preventScroll: true });
        setOpen(true);
      }}
    >
      <Sparkles aria-hidden="true" className="size-5" />
    </Button>
  );
}
