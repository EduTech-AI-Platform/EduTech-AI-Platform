import { Button } from "@/shared/components/ui/button";
import { Textarea } from "@/shared/components/ui/textarea";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { cn } from "@/shared/lib/utils";
import { Send } from "lucide-react";
import { useMemo, useState } from "react";

const MAX_COMMENT_LENGTH = 2000;

export function computeInitials(nameOrEmail?: string | null): string {
  const raw = (nameOrEmail ?? "").trim();
  if (!raw) return "U";
  const cleaned = raw.includes("@") ? raw.split("@")[0] : raw;
  const parts = cleaned
    .split(/[\s._-]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

interface LessonCommentComposerProps {
  placeholder?: string;
  submitLabel?: string;
  initialValue?: string;
  autoFocus?: boolean;
  compact?: boolean;
  isSubmitting?: boolean;
  onSubmit: (content: string) => Promise<void> | void;
  onCancel?: () => void;
}

export function LessonCommentComposer({
  placeholder = "Add a comment or ask a question...",
  submitLabel = "Comment",
  initialValue = "",
  autoFocus = false,
  compact = false,
  isSubmitting = false,
  onSubmit,
  onCancel,
}: LessonCommentComposerProps) {
  const { user } = usePermissions();
  const [content, setContent] = useState(initialValue);
  const [isExpanded, setIsExpanded] = useState(Boolean(autoFocus || onCancel || initialValue));

  const userInitials = useMemo(() => {
    const fullName = [user.firstName, user.lastName].filter(Boolean).join(" ").trim();
    return computeInitials(fullName || user.email);
  }, [user.email, user.firstName, user.lastName]);

  const trimmed = content.trim();
  const showActions = isExpanded || trimmed.length > 0 || Boolean(onCancel);

  const handleCancel = () => {
    setContent("");
    setIsExpanded(false);
    onCancel?.();
  };

  const handleSubmit = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (!trimmed || trimmed.length > MAX_COMMENT_LENGTH || isSubmitting) return;
    await onSubmit(trimmed);
    setContent("");
    if (!onCancel) {
      setIsExpanded(false);
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      void handleSubmit();
    } else if (event.key === "Escape" && onCancel) {
      event.preventDefault();
      handleCancel();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex items-start gap-3">
      <div
        aria-hidden="true"
        className={cn(
          "flex shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary",
          compact ? "h-7 w-7 text-xs" : "h-9 w-9 text-xs",
        )}
      >
        {userInitials}
      </div>

      <div className="min-w-0 flex-1 space-y-2">
        <Textarea
          value={content}
          autoFocus={autoFocus}
          rows={showActions ? (compact ? 2 : 3) : 1}
          maxLength={MAX_COMMENT_LENGTH}
          placeholder={placeholder}
          aria-label={placeholder}
          disabled={isSubmitting}
          onFocus={() => setIsExpanded(true)}
          onChange={(e) => setContent(e.target.value)}
          onKeyDown={handleKeyDown}
          className="min-h-10 resize-y bg-background text-sm"
        />

        {showActions ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground tabular-nums">
              {content.length}/{MAX_COMMENT_LENGTH} • Ctrl+Enter to post
            </span>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isSubmitting}
                onClick={handleCancel}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={!trimmed || trimmed.length > MAX_COMMENT_LENGTH || isSubmitting}
              >
                <Send className="h-3.5 w-3.5" />
                {isSubmitting ? "Posting..." : submitLabel}
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </form>
  );
}
