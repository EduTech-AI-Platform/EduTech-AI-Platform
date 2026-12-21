import { useEffect, useState } from "react";
import { Lock } from "lucide-react";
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

interface LockQuestionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isSubmitting: boolean;
  onConfirm: (reason: string) => Promise<void>;
}

export function LockQuestionDialog({
  open,
  onOpenChange,
  isSubmitting,
  onConfirm,
}: LockQuestionDialogProps) {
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
      setError("Vui lòng nhập lý do khóa câu hỏi.");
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
            <Lock className="h-5 w-5 text-amber-600" />
            Khóa câu hỏi
          </DialogTitle>
          <DialogDescription>
            Khi khóa, trạng thái OPEN/RESOLVED được giữ nguyên nhưng mọi tương tác (trả lời, sửa, vote, kẹt lỗi) sẽ bị đóng băng.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="lock-question-reason">
              Lý do khóa <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="lock-question-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ví dụ: Đã chốt lời giải chuẩn, khóa để làm tài liệu tham khảo..."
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
              className="bg-amber-600 text-white hover:bg-amber-700"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Đang khóa..." : "Xác nhận khóa"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

