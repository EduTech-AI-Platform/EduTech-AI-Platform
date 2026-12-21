import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ReactQuill from "react-quill-new";
import "react-quill-new/dist/quill.snow.css";
import "./ForumRichTextEditor.css";
import DOMPurify from "dompurify";
import { ChevronLeft, ChevronRight, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { getApiErrorMessage } from "@/shared/utils/api-error.utils";
import { forumApi } from "../api/forum.api";

const MAX_IMAGES_PER_POST = 10;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

export function stripHtmlToText(html: string): string {
  if (!html) return "";
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function hasRichTextContent(html: string): boolean {
  if (!html) return false;
  return stripHtmlToText(html).length > 0 || /<img\b/i.test(html);
}

interface ForumRichTextEditorProps {
  id?: string;
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  disabled?: boolean;
  minHeightClass?: string;
  borderless?: boolean;
  onUploadingChange?: (uploading: boolean) => void;
}

export function ForumRichTextEditor({
  id,
  value,
  onChange,
  placeholder = "Nhập nội dung chi tiết...",
  disabled = false,
  minHeightClass = "min-h-[150px]",
  borderless = false,
  onUploadingChange,
}: ForumRichTextEditorProps) {
  const quillRef = useRef<ReactQuill | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const onUploadingChangeRef = useRef(onUploadingChange);
  onUploadingChangeRef.current = onUploadingChange;

  useEffect(() => {
    onUploadingChangeRef.current?.(isUploading);
  }, [isUploading]);

  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;
  const isUploadingRef = useRef(isUploading);
  isUploadingRef.current = isUploading;

  const uploadAndInsertImages = useCallback(async (files: File[]) => {
    if (disabledRef.current || isUploadingRef.current || files.length === 0) return;

    const validFiles: File[] = [];
    for (const file of files) {
      if (!ALLOWED_IMAGE_TYPES.has(file.type.toLowerCase())) {
        toast.error(`"${file.name}": Chỉ hỗ trợ ảnh PNG, JPEG, WEBP hoặc GIF.`);
        continue;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        toast.error(`"${file.name}": Dung lượng ảnh tối đa là 5MB.`);
        continue;
      }
      validFiles.push(file);
    }
    if (validFiles.length === 0) return;

    const initialEditor = quillRef.current?.getEditor();
    if (!initialEditor) return;

    const existingImageCount = initialEditor.root.querySelectorAll("img").length;
    if (existingImageCount + validFiles.length > MAX_IMAGES_PER_POST) {
      toast.error(`Mỗi bài viết chỉ hỗ trợ tối đa ${MAX_IMAGES_PER_POST} hình ảnh.`);
      return;
    }

    const range = initialEditor.getSelection();
    const insertIndex = range ? range.index : Math.max(0, initialEditor.getLength() - 1);

    let appendToPrevImageLine = false;
    const [currentLine] = initialEditor.getLine(insertIndex);
    if (currentLine && currentLine.length() === 1 && insertIndex > 0) {
      const [prevLine] = initialEditor.getLine(insertIndex - 1);
      const prevDom = prevLine?.domNode as HTMLElement | undefined;
      if (
        prevDom &&
        prevDom.querySelectorAll("img").length > 0 &&
        (prevDom.textContent?.trim() ?? "") === ""
      ) {
        appendToPrevImageLine = true;
      }
    }

    let currentIndex = appendToPrevImageLine ? insertIndex - 1 : insertIndex;

    setIsUploading(true);
    let finalCursorIndex: number | null = null;
    try {
      let insertedInBatch = 0;
      for (const file of validFiles) {
        const imageUrl = await forumApi.uploadForumImage(file);
        if (!imageUrl) {
          throw new Error("Không nhận được đường dẫn ảnh từ máy chủ.");
        }
        const liveEditor = quillRef.current?.getEditor();
        if (!liveEditor) return;

        const safeIndex = Math.min(currentIndex, Math.max(0, liveEditor.getLength() - 1));
        liveEditor.insertEmbed(safeIndex, "image", imageUrl, "user");
        currentIndex = safeIndex + 1;
        insertedInBatch += 1;
      }

      if (insertedInBatch > 0) {
        const liveEditor = quillRef.current?.getEditor();
        if (liveEditor) {
          if (appendToPrevImageLine) {
            finalCursorIndex = currentIndex + 1;
          } else {
            const newlineIndex = Math.min(currentIndex, Math.max(0, liveEditor.getLength() - 1));
            liveEditor.insertText(newlineIndex, "\n", "user");
            finalCursorIndex = newlineIndex + 1;
          }
        }
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Không thể tải ảnh lên. Vui lòng thử lại."));
    } finally {
      setIsUploading(false);
      if (finalCursorIndex !== null) {
        const targetIndex = finalCursorIndex;
        window.requestAnimationFrame(() => {
          const liveEditor = quillRef.current?.getEditor();
          if (!liveEditor) return;
          const clamped = Math.min(targetIndex, Math.max(0, liveEditor.getLength() - 1));
          liveEditor.focus();
          liveEditor.setSelection(clamped, 0, "user");
        });
      }
    }
  }, []);

  const handleToolbarImageClick = useCallback(() => {
    if (disabledRef.current || isUploadingRef.current) return;
    fileInputRef.current?.click();
  }, []);

  const modules = useMemo(
    () => ({
      toolbar: {
        container: [
          [{ header: [2, 3, false] }],
          ["bold", "italic", "underline"],
          [{ list: "ordered" }, { list: "bullet" }],
          ["link", "code-block", "image"],
          ["clean"],
        ],
        handlers: {
          image: handleToolbarImageClick,
        },
      },
    }),
    [handleToolbarImageClick],
  );

  // Intercept Ctrl+V paste and drag-drop images so Base64 is never inserted into HTML
  useEffect(() => {
    const editor = quillRef.current?.getEditor();
    if (!editor) return;
    const root = editor.root;

    const handlePaste = (event: ClipboardEvent) => {
      if (disabled) return;
      const items = event.clipboardData?.items;
      if (!items) return;
      const imageFiles: File[] = [];
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        if (item.kind === "file" && item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) imageFiles.push(file);
        }
      }
      if (imageFiles.length > 0) {
        event.preventDefault();
        event.stopPropagation();
        void uploadAndInsertImages(imageFiles);
      }
    };

    const handleDrop = (event: DragEvent) => {
      if (disabled) return;
      const files = event.dataTransfer?.files;
      if (!files || files.length === 0) return;
      const imageFiles = Array.from(files).filter((f) => f.type.startsWith("image/"));
      if (imageFiles.length > 0) {
        event.preventDefault();
        event.stopPropagation();
        void uploadAndInsertImages(imageFiles);
      }
    };

    root.addEventListener("paste", handlePaste, true);
    root.addEventListener("drop", handleDrop, true);
    return () => {
      root.removeEventListener("paste", handlePaste, true);
      root.removeEventListener("drop", handleDrop, true);
    };
  }, [disabled, uploadAndInsertImages]);

  return (
    <div
      id={id}
      className={`forum-quill-wrapper relative overflow-hidden bg-background ${
        borderless ? "" : "rounded-xl border"
      } ${
        disabled ? "pointer-events-none opacity-60" : ""
      }`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length > 0) {
            void uploadAndInsertImages(files);
          }
        }}
      />

      {isUploading && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/70 backdrop-blur-[1px]">
          <div className="inline-flex items-center gap-2 rounded-lg border bg-card px-3 py-1.5 text-xs font-medium shadow-xs">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
            Đang tải ảnh lên S3...
          </div>
        </div>
      )}

      <div className={minHeightClass}>
        <ReactQuill
          ref={quillRef}
          theme="snow"
          value={value}
          onChange={onChange}
          modules={modules}
          placeholder={placeholder}
          readOnly={disabled}
        />
      </div>
    </div>
  );
}

const HTML_DETECT_REGEX = /<\/?[a-z][\s\S]*>/i;

interface LightboxImage {
  src: string;
  alt: string;
}

export function ForumRichTextContent({ content }: { content: string }) {
  const [lightboxImages, setLightboxImages] = useState<LightboxImage[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const sanitizedHtml = useMemo(() => {
    if (!content || !HTML_DETECT_REGEX.test(content)) {
      return null;
    }
    const clean = DOMPurify.sanitize(content, {
      ALLOW_DATA_ATTR: false,
      ALLOWED_URI_REGEXP: /^(?:https?:|\/)/i,
    });
    return clean.replace(/<img(?=\s)/gi, '<img loading="lazy"');
  }, [content]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightboxIndex(null);
      } else if (e.key === "ArrowLeft" && lightboxImages.length > 1) {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + lightboxImages.length) % lightboxImages.length,
        );
      } else if (e.key === "ArrowRight" && lightboxImages.length > 1) {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % lightboxImages.length,
        );
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [lightboxIndex, lightboxImages.length]);

  const handleContentClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target;
    if (!(target instanceof HTMLImageElement)) return;
    const imgs = Array.from(e.currentTarget.querySelectorAll("img"));
    const items: LightboxImage[] = imgs.map((img) => ({
      src: img.currentSrc || img.src,
      alt: img.alt || "Hình ảnh đính kèm",
    }));
    const idx = imgs.indexOf(target);
    if (idx >= 0 && items.length > 0) {
      setLightboxImages(items);
      setLightboxIndex(idx);
    }
  };

  if (!sanitizedHtml) {
    return (
      <div className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
        {content}
      </div>
    );
  }

  const activeImage =
    lightboxIndex !== null && lightboxImages[lightboxIndex] ? lightboxImages[lightboxIndex] : null;

  return (
    <>
      <div
        onClick={handleContentClick}
        className="forum-rich-content text-sm leading-relaxed text-foreground [&_a]:text-blue-600 [&_a]:underline [&_h2]:mt-3 [&_h2]:mb-1.5 [&_h2]:text-base [&_h2]:font-bold [&_h3]:mt-2.5 [&_h3]:mb-1 [&_h3]:text-sm [&_h3]:font-semibold [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-1.5 [&_pre]:my-3 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-slate-950 [&_pre]:p-3.5 [&_pre]:font-mono [&_pre]:text-xs [&_pre]:text-slate-100 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5"
        dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
      />

      {activeImage && lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Xem ảnh phóng to"
          onClick={() => setLightboxIndex(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-xs"
        >
          <button
            type="button"
            onClick={() => setLightboxIndex(null)}
            aria-label="Đóng xem ảnh"
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>

          {lightboxImages.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex(
                    (lightboxIndex - 1 + lightboxImages.length) % lightboxImages.length,
                  );
                }}
                aria-label="Ảnh trước"
                className="absolute left-4 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((lightboxIndex + 1) % lightboxImages.length);
                }}
                aria-label="Ảnh tiếp theo"
                className="absolute right-4 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            </>
          )}

          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] max-w-[92vw] flex-col items-center gap-2"
          >
            <img
              src={activeImage.src}
              alt={activeImage.alt}
              className="max-h-[85vh] max-w-[92vw] rounded-lg object-contain shadow-2xl"
            />
            {lightboxImages.length > 1 && (
              <span className="rounded-full bg-black/60 px-3 py-1 text-xs font-medium text-white/90 tabular-nums">
                {lightboxIndex + 1} / {lightboxImages.length}
              </span>
            )}
          </div>
        </div>
      )}
    </>
  );
}

