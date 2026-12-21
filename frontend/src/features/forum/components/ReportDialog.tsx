import { useEffect, useState } from "react";
import { Flag } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import type { ReportTargetType } from "../types/forum.types";

const QUICK_REASONS = [
  "Spam / Quảng cáo",
  "Lộ đề thi / Đáp án bài kiểm tra",
  "Ngôn từ không phù hợp / Xúc phạm",
  "Thông tin sai lệch nghiêm trọng",
];

interface ReportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetType: ReportTargetType | null;
  isSubmitting: boolean;
  onConfirm: (reason: string) => Promise<void>;
}

export function ReportDialog({
  open,
  onOpenChange,
  targetType,
  isSubmitting,
  onConfirm,
}: ReportDialogProps) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setReason("");
      setError(null);
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = reason.trim();
    if (!trimmed) {
      setError("Vui lòng nhập hoặc chọn lý do báo cáo.");
      return;
    }
    if (trimmed.length > 255) {
      setError("Lý do tối đa 255 ký tự.");
      return;
    }
    setError(null);
    try {
      await onConfirm(trimmed);
    } catch {
      // Handled by mutation onError
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Flag className="h-5 w-5 text-rose-600" />
            Báo cáo vi phạm ({targetType === "ANSWER" ? "Câu trả lời" : "Câu hỏi"})
          </DialogTitle>
          <DialogDescription>
            Báo cáo của bạn sẽ được gửi tới Quản trị viên để xem xét và xử lý.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {QUICK_REASONS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setReason(preset);
                  setError(null);
                }}
                className={`rounded-full border px-2.5 py-1 text-xs transition ${
                  reason === preset
                    ? "border-rose-400 bg-rose-50 font-medium text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                    : "bg-muted/40 text-muted-foreground hover:bg-muted"
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="forum-report-reason">
              Lý do chi tiết <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="forum-report-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Mô tả lý do nội dung này vi phạm quy chuẩn..."
              maxLength={255}
              rows={3}
              disabled={isSubmitting}
            />
            {error && <p className="text-xs text-destructive">{error}</p>}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              className="bg-rose-600 text-white hover:bg-rose-700"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Đang gửi..." : "Gửi báo cáo"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

