import { memo, useState } from "react";
import { Lock, Send } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { ForumRichTextEditor, hasRichTextContent } from "./ForumRichTextEditor";

interface NewAnswerFormProps {
  isLocked: boolean;
  isSubmitting: boolean;
  onSubmitAnswer: (content: string) => Promise<void>;
}

function NewAnswerFormInner({
  isLocked,
  isSubmitting,
  onSubmitAnswer,
}: NewAnswerFormProps) {
  const [content, setContent] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasRichTextContent(content)) {
      setError("Vui lòng nhập nội dung câu trả lời.");
      return;
    }
    setError(null);
    try {
      await onSubmitAnswer(content.trim());
      setContent("");
    } catch {
      // Mutation error toast is handled by parent
    }
  };

  return (
    <div className="rounded-2xl border bg-card p-5 shadow-xs">
      <h3 className="text-sm font-bold text-foreground">Viết câu trả lời của bạn</h3>
      {isLocked ? (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <Lock className="h-4 w-4 shrink-0" />
          Câu hỏi này đã bị khóa, hiện không thể gửi thêm câu trả lời mới.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-3 space-y-3">
          <div className="space-y-1.5">
            <ForumRichTextEditor
              id="new-answer-content"
              value={content}
              onChange={(html) => {
                setContent(html);
                if (error) setError(null);
              }}
              onUploadingChange={setIsUploading}
              placeholder="Chia sẻ hướng giải quyết hoặc đính kèm ảnh chụp màn hình..."
              disabled={isSubmitting}
              minHeightClass="min-h-[140px]"
            />
            {error && <p className="text-xs font-medium text-destructive">{error}</p>}
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              className="rounded-xl bg-blue-600 px-5 text-white hover:bg-blue-700"
              disabled={isSubmitting || isUploading}
            >
              <Send className="mr-1.5 h-4 w-4" />
              {isUploading ? "Đang tải ảnh..." : isSubmitting ? "Đang gửi..." : "Gửi câu trả lời"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

export const NewAnswerForm = memo(NewAnswerFormInner);

