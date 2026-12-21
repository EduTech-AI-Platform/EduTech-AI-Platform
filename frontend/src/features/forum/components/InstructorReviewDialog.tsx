import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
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
import type { AnswerResponse } from "../types/forum.types";

interface InstructorReviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  answer: AnswerResponse | null;
  currentUserId: number | null;
  isSubmitting: boolean;
  onSubmitWarning: (answerId: number, reason: string) => Promise<void>;
}

export function InstructorReviewDialog({
  open,
  onOpenChange,
  answer,
  currentUserId,
  isSubmitting,
  onSubmitWarning,
}: InstructorReviewDialogProps) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setReason(answer?.instructorWarning ?? "");
      setError(null);
    }
  }, [open, answer]);

  const isOverwritingOther =
    answer?.verifiedById != null &&
    currentUserId != null &&
    answer.verifiedById !== currentUserId &&
    (answer.isInstructorVerified || Boolean(answer.instructorWarning));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!answer) return;
    const trimmed = reason.trim();
    if (!trimmed) {
      setError("Bắt buộc nhập lý do cảnh báo rủi ro.");
      return;
    }
    if (trimmed.length > 255) {
      setError("Lý do cảnh báo không được vượt quá 255 ký tự.");
      return;
    }
    setError(null);
    await onSubmitWarning(answer.id, trimmed);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-amber-700">
            <AlertTriangle className="h-5 w-5" />
            Gắn cảnh báo rủi ro kỹ thuật
          </DialogTitle>
          <DialogDescription>
            Cảnh báo sẽ tự động gỡ trạng thái &quot;Chuẩn kỹ thuật&quot; (nếu có) và hiển thị lý do tới toàn bộ học viên.
          </DialogDescription>
        </DialogHeader>

        {isOverwritingOther && (
          <div className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            Câu trả lời này đã được một Giảng viên khác thẩm định trước đó. Tiếp tục sẽ ghi đè kết quả thẩm định hiện tại.
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="instructor-warning-reason">
              Lý do cảnh báo <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="instructor-warning-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ví dụ: Tiềm ẩn lỗi SQL Injection khi nối chuỗi query trực tiếp..."
              rows={4}
              maxLength={255}
              disabled={isSubmitting}
            />
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{error ? <span className="text-destructive">{error}</span> : "Bắt buộc nhập lý do rõ ràng."}</span>
              <span>{reason.length}/255</span>
            </div>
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
              variant="destructive"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Đang lưu..." : "Xác nhận gắn cảnh báo"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

