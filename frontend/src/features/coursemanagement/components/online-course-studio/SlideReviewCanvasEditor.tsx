import { shouldUseMockMediaAdapter } from "@/features/coursemanagement/api/lesson-media.api";
import { slideStudioApi } from "@/features/coursemanagement/api/slide-studio.api";
import {
  computeTableColumnPcts,
  fitCalloutTypography,
  fitCardTypography,
  fitStatTileTypography,
  fitTableTypography,
  fitTitleFontSize,
  harmonizeCardTypography,
  resolveReferenceBodyPt,
  type CardMetrics,
} from "@/features/coursemanagement/components/online-course-studio/slideTypography";
import {
  useAddSlideMutation,
  useBulkDeleteSlidesMutation,
  useBulkPatchSlidesMutation,
  useDeckReviewQuery,
  useDeleteSlideMutation,
  useDeleteSlideVisualMutation,
  usePatchSlideMutation,
  useRegenerateSlideMutation,
  useRegenerateSlideVisualMutation,
  useReorderSlidesMutation,
  useReviewDeckMutation,
  useSlideTemplatesQuery,
  useUpdateDeckTemplateMutation,
} from "@/features/coursemanagement/hooks/useSlideStudio";
import type {
  DeckReview,
  DeckReviewStatus,
  LayoutElement,
  PlaceholderBox,
  ReviewSlideItem,
  SlideLayoutSpec,
  SlideStyleConfig,
  SlideTextAlign,
  SlideVisualMode,
  TemplateLayoutDescriptor,
} from "@/features/coursemanagement/types/slide-studio.types";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Textarea } from "@/shared/components/ui/textarea";
import { cn } from "@/shared/lib/utils";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Code2,
  Copy,
  Eye,
  ImageOff,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

interface SlideReviewCanvasEditorProps {
  deckId: string;
  courseId: string;
  lessonId: string;
  speakingSlideId?: string | null;
  onPlayNarration?: (slideId: string, script: string) => void;
  onReviewSynced?: (review: DeckReview) => void;
}

const REVIEW_STATUS_BADGE: Record<
  DeckReviewStatus,
  { label: string; className: string }
> = {
  DRAFT: { label: "Draft", className: "bg-slate-100 text-slate-700 border-slate-200" },
  IN_REVIEW: { label: "In Review", className: "bg-amber-50 text-amber-800 border-amber-200" },
  CHANGES_REQUESTED: {
    label: "Changes Requested",
    className: "bg-rose-50 text-rose-700 border-rose-200",
  },
  APPROVED: {
    label: "Approved",
    className: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
};

const VISUAL_MODE_OPTIONS: { value: SlideVisualMode; label: string; shortLabel: string }[] = [
  { value: "SPLIT_CARDS_CODE", label: "Cards + Code Window", shortLabel: "Code" },
  { value: "SPLIT_CARDS_DIAGRAM", label: "Cards + Diagram", shortLabel: "Diagram" },
  { value: "TOP_CARDS_BOTTOM_PIPELINE", label: "Top Cards + Pipeline", shortLabel: "Pipeline" },
  { value: "PROCESS_TIMELINE", label: "Process Timeline", shortLabel: "Timeline" },
  { value: "COMPARISON_CARDS", label: "2-Col Comparison", shortLabel: "Compare" },
  { value: "BENTO_GRID_CARDS", label: "Bento Grid Cards", shortLabel: "Bento" },
  { value: "VISUAL_HERO", label: "Large Visual Hero", shortLabel: "Hero" },
  { value: "CLASSIC", label: "Classic Bullets", shortLabel: "Classic" },
];

const CARD_THEMES = [
  { bg: "#EFF6FF", border: "#BFDBFE", badge: "#2563EB", heading: "#1D4ED8" },
  { bg: "#ECFDF5", border: "#A7F3D0", badge: "#10B981", heading: "#047857" },
  { bg: "#FEF3C7", border: "#FDE68A", badge: "#D97706", heading: "#B45309" },
  { bg: "#F5F3FF", border: "#DDD6FE", badge: "#7C3AED", heading: "#6D28D9" },
];

function getVisualModeShortLabel(mode?: SlideVisualMode | null): string | null {
  if (!mode || mode === "COVER") return null;
  return VISUAL_MODE_OPTIONS.find((o) => o.value === mode)?.shortLabel ?? null;
}

function formatBackgroundTypeLabel(type?: string | null): string | null {
  switch ((type || "").toUpperCase()) {
    case "SOLID":
      return "Solid";
    case "GRADIENT":
      return "Gradient";
    case "PICTURE":
      return "Image";
    case "PATTERN":
      return "Pattern";
    case "THEME":
      return "Theme";
    case "ARTWORK":
      return "Artwork";
    case "MASTER_LAYOUT":
      return "Master";
    default:
      return null;
  }
}

function unionPlaceholderBoxes(boxes: PlaceholderBox[]): PlaceholderBox | null {
  if (!boxes || boxes.length === 0) return null;
  let minX = boxes[0].xPct;
  let minY = boxes[0].yPct;
  let maxX = boxes[0].xPct + boxes[0].widthPct;
  let maxY = boxes[0].yPct + boxes[0].heightPct;
  for (let i = 1; i < boxes.length; i++) {
    minX = Math.min(minX, boxes[i].xPct);
    minY = Math.min(minY, boxes[i].yPct);
    maxX = Math.max(maxX, boxes[i].xPct + boxes[i].widthPct);
    maxY = Math.max(maxY, boxes[i].yPct + boxes[i].heightPct);
  }
  return { xPct: minX, yPct: minY, widthPct: maxX - minX, heightPct: maxY - minY };
}

function boxesOverlap(a: PlaceholderBox, b: PlaceholderBox): boolean {
  const overlapX = Math.min(a.xPct + a.widthPct, b.xPct + b.widthPct) - Math.max(a.xPct, b.xPct);
  const overlapY = Math.min(a.yPct + a.heightPct, b.yPct + b.heightPct) - Math.max(a.yPct, b.yPct);
  return overlapX > 1 && overlapY > 1;
}

function isSceneGraphUsable(spec?: SlideLayoutSpec | null): boolean {
  if (!spec?.elements || spec.elements.length === 0) return false;
  const nonBlank = (s?: string | null) => Boolean(s && s.trim().length > 0);
  return spec.elements.some((el) => {
    const kind = (el.kind || "CARD").toUpperCase();
    if (kind === "ARROW") return false;
    if (nonBlank(el.heading) || nonBlank(el.body) || nonBlank(el.footer) || nonBlank(el.metric) || nonBlank(el.code)) {
      return true;
    }
    if (el.headers?.some((h) => nonBlank(h)) || el.rows?.some((r) => r?.some((c) => nonBlank(c)))) {
      return true;
    }
    if (nonBlank(el.visualPrompt) || nonBlank(el.visualTitle)) {
      return true;
    }
    const rawCurves = el.chartSpec?.curves;
    const curves = Array.isArray(rawCurves)
      ? (rawCurves as Array<{ expression?: string | null; points?: unknown[] | null }>)
      : [];
    const rawSeries = el.chartSpec?.series;
    const series = Array.isArray(rawSeries)
      ? (rawSeries as Array<{ values?: unknown[] | null; points?: unknown[] | null }>)
      : [];
    return (
      curves.some((c) => nonBlank(c?.expression) || (Array.isArray(c?.points) && c.points.length > 0)) ||
      series.some((s) => (Array.isArray(s?.values) && s.values.length > 0) || (Array.isArray(s?.points) && s.points.length > 0))
    );
  });
}

function extractApiError(error: unknown, fallback: string): string {
  if (error && typeof error === "object") {
    const maybeAxios = error as {
      response?: { status?: number; data?: { message?: string } };
      message?: string;
    };
    if (maybeAxios.response?.status === 409) {
      return "Deck was modified elsewhere. Reloaded latest version.";
    }
    if (maybeAxios.response?.data?.message) return maybeAxios.response.data.message;
    if (maybeAxios.message) return maybeAxios.message;
  }
  return fallback;
}

function resolveActiveLayout(
  layouts: TemplateLayoutDescriptor[],
  requestedKey: string,
  isFirstSlide: boolean,
): TemplateLayoutDescriptor | null {
  if (!layouts || layouts.length === 0) return null;
  const trimmed = requestedKey.trim().toUpperCase();
  if (trimmed) {
    const exact = layouts.find(
      (l) =>
        l.key.toUpperCase() === trimmed ||
        l.name.trim().toUpperCase() === trimmed ||
        l.layoutType.toUpperCase() === trimmed,
    );
    if (exact) return exact;
  }
  if (isFirstSlide) {
    const cover =
      layouts.find((l) => l.recommendedRole?.toUpperCase() === "COVER") ??
      layouts.find((l) => l.layoutType.toUpperCase() === "TITLE");
    if (cover) return cover;
  }
  const content =
    layouts.find((l) => l.recommendedRole?.toUpperCase() === "CONTENT") ??
    layouts.find((l) => l.layoutType.toUpperCase() === "TITLE_AND_CONTENT") ??
    layouts.find((l) => l.hasTitle && l.hasBody);
  return content ?? layouts[0];
}

function boxStyle(box: PlaceholderBox): React.CSSProperties {
  return {
    left: `${box.xPct}%`,
    top: `${box.yPct}%`,
    width: `${box.widthPct}%`,
    height: `${box.heightPct}%`,
  };
}

interface AutoWrapTextareaProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel: string;
  className?: string;
  style?: React.CSSProperties;
}

function AutoWrapTextarea({
  value,
  onChange,
  placeholder,
  ariaLabel,
  className,
  style,
}: AutoWrapTextareaProps) {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value, style?.fontSize, style?.lineHeight, style?.width]);

  return (
    <textarea
      ref={ref}
      rows={1}
      spellCheck={false}
      aria-label={ariaLabel}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={cn(
        "w-full resize-none overflow-hidden rounded border border-transparent bg-transparent px-1 py-0.5 leading-snug focus:border-blue-400 focus:bg-white/70 focus:outline-none",
        className,
      )}
      style={style}
    />
  );
}

interface SceneGraphTableBoxProps {
  el: LayoutElement;
  posStyle: React.CSSProperties;
  colPcts: number[];
  baseHeaderPx: number;
  baseCellPx: number;
  onUpdateElement: (elementId: string, updater: (prev: LayoutElement) => LayoutElement) => void;
}

function SceneGraphTableBox({
  el,
  posStyle,
  colPcts,
  baseHeaderPx,
  baseCellPx,
  onUpdateElement,
}: SceneGraphTableBoxProps) {
  const headers = el.headers ?? [];
  const rows = el.rows ?? [];
  const headerColor = el.accent || "#2563EB";
  const containerRef = useRef<HTMLDivElement | null>(null);
  const tableRef = useRef<HTMLTableElement | null>(null);
  const [fitScale, setFitScale] = useState(1);

  const contentSig = useMemo(
    () => `${el.w}|${el.h}|${baseHeaderPx}|${baseCellPx}|${JSON.stringify(headers)}|${JSON.stringify(rows)}`,
    [el.w, el.h, baseHeaderPx, baseCellPx, headers, rows],
  );

  useLayoutEffect(() => {
    setFitScale(1);
  }, [contentSig]);

  useLayoutEffect(() => {
    const containerEl = containerRef.current;
    const tableEl = tableRef.current;
    if (!containerEl || !tableEl || containerEl.clientHeight <= 0) return;
    if (tableEl.scrollHeight > containerEl.clientHeight + 1 && fitScale > 0.56) {
      setFitScale((prev) => (prev > 0.56 ? Math.max(0.55, Number((prev - 0.05).toFixed(2))) : prev));
    }
  }, [fitScale, contentSig]);

  const headerSize = Math.max(8, Math.round(baseHeaderPx * fitScale * 10) / 10);
  const cellSize = Math.max(8, Math.round(baseCellPx * fitScale * 10) / 10);

  return (
    <div
      ref={containerRef}
      data-testid={`scene-el-${el.id}`}
      style={posStyle}
      className="absolute overflow-hidden rounded-lg border border-slate-300 bg-white"
    >
      <table ref={tableRef} className="h-full w-full table-fixed border-collapse text-left">
        <colgroup>
          {colPcts.map((pct, cIdx) => (
            <col key={cIdx} style={{ width: `${pct}%` }} />
          ))}
        </colgroup>
        {headers.length > 0 ? (
          <thead>
            <tr style={{ backgroundColor: headerColor }}>
              {headers.map((h, cIdx) => (
                <th
                  key={cIdx}
                  className="border border-slate-300/40 px-1.5 py-0.5 align-middle font-semibold text-white"
                  style={{ fontSize: `${headerSize}px` }}
                >
                  <AutoWrapTextarea
                    ariaLabel={`Table ${el.id} header ${cIdx + 1}`}
                    value={h}
                    onChange={(val) => {
                      const nextHeaders = [...headers];
                      nextHeaders[cIdx] = val;
                      onUpdateElement(el.id, (prev) => ({
                        ...prev,
                        headers: nextHeaders,
                      }));
                    }}
                    className="w-full break-words whitespace-pre-wrap !border-0 bg-transparent !px-0.5 !py-0 leading-tight text-white focus:bg-white/15 focus:text-white"
                    style={{ fontSize: `${headerSize}px` }}
                  />
                </th>
              ))}
            </tr>
          </thead>
        ) : null}
        <tbody>
          {rows.map((row, rIdx) => (
            <tr key={rIdx} className={rIdx % 2 === 0 ? "bg-white" : "bg-slate-50"}>
              {row.map((cell, cIdx) => (
                <td
                  key={cIdx}
                  className={cn(
                    "border border-slate-200 px-1.5 py-0.5 align-middle text-slate-700",
                    cIdx === 0 && "font-semibold text-slate-900",
                  )}
                  style={{ fontSize: `${cellSize}px` }}
                >
                  <AutoWrapTextarea
                    ariaLabel={`Table ${el.id} row ${rIdx + 1} col ${cIdx + 1}`}
                    value={cell}
                    onChange={(val) => {
                      const nextRows = rows.map((r, ri) =>
                        ri === rIdx
                          ? r.map((cv, ci) => (ci === cIdx ? val : cv))
                          : r,
                      );
                      onUpdateElement(el.id, (prev) => ({
                        ...prev,
                        rows: nextRows,
                      }));
                    }}
                    className={cn(
                      "w-full break-words whitespace-pre-wrap !border-0 bg-transparent !px-0.5 !py-0 leading-tight",
                      cIdx === 0 && "font-semibold text-slate-900",
                    )}
                    style={{ fontSize: `${cellSize}px` }}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SlideReviewCanvasEditor({
  deckId,
  courseId,
  lessonId,
  speakingSlideId,
  onPlayNarration,
  onReviewSynced,
}: SlideReviewCanvasEditorProps) {
  const { data: review, isLoading, isError, refetch } = useDeckReviewQuery(deckId);

  const patchMutation = usePatchSlideMutation(deckId, courseId, lessonId);
  const bulkPatchMutation = useBulkPatchSlidesMutation(deckId, courseId, lessonId);
  const addMutation = useAddSlideMutation(deckId, courseId, lessonId);
  const deleteMutation = useDeleteSlideMutation(deckId, courseId, lessonId);
  const bulkDeleteMutation = useBulkDeleteSlidesMutation(deckId, courseId, lessonId);
  const reorderMutation = useReorderSlidesMutation(deckId, courseId, lessonId);
  const regenerateMutation = useRegenerateSlideMutation(deckId, courseId, lessonId);
  const regenerateVisualMutation = useRegenerateSlideVisualMutation(deckId, courseId, lessonId);
  const deleteVisualMutation = useDeleteSlideVisualMutation(deckId, courseId, lessonId);
  const reviewDeckMutation = useReviewDeckMutation(deckId, courseId, lessonId);
  const updateTemplateMutation = useUpdateDeckTemplateMutation(deckId, courseId, lessonId);
  const templatesEnabled = !shouldUseMockMediaAdapter() && /^\d+$/.test(courseId);
  const { data: availableTemplates = [] } = useSlideTemplatesQuery(courseId, templatesEnabled);

  const [selectedSlideIds, setSelectedSlideIds] = useState<string[]>([]);
  const [selectionAnchorId, setSelectionAnchorId] = useState<string | null>(null);
  const [bulkLayoutKey, setBulkLayoutKey] = useState<string>("");
  const [bulkVisualMode, setBulkVisualMode] = useState<string>("");
  const [bulkFontFamily, setBulkFontFamily] = useState<string>("");
  const [bulkTitleSize, setBulkTitleSize] = useState<string>("");
  const [bulkBodySize, setBulkBodySize] = useState<string>("");

  const [activeSlideId, setActiveSlideId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [bullets, setBullets] = useState<string[]>([]);
  const [narrationScript, setNarrationScript] = useState("");
  const [visualHint, setVisualHint] = useState("");
  const [visualMode, setVisualMode] = useState<SlideVisualMode | "">("");
  const [keyTakeaway, setKeyTakeaway] = useState("");
  const [layoutSpec, setLayoutSpec] = useState<SlideLayoutSpec | null>(null);
  const [sceneGraphOverridden, setSceneGraphOverridden] = useState(false);
  const [editingCodeSlotIds, setEditingCodeSlotIds] = useState<Record<string, boolean>>({});
  const [layoutKey, setLayoutKey] = useState<string>("");
  const [bgGalleryOpen, setBgGalleryOpen] = useState(false);
  const [bgGalleryTargetMode, setBgGalleryTargetMode] = useState<"single" | "bulk">("single");
  const [galleryPreviewUrls, setGalleryPreviewUrls] = useState<Record<string, string>>({});
  const [style, setStyle] = useState<SlideStyleConfig>({});
  const [dirty, setDirty] = useState(false);
  const [canvasMode, setCanvasMode] = useState<"edit" | "rendered">("edit");

  const [showAiRevise, setShowAiRevise] = useState(false);
  const [aiInstruction, setAiInstruction] = useState("");
  const [reviewNote, setReviewNote] = useState("");

  // Authenticated blob URL caches for template layout PNG backgrounds & rendered slide PNGs
  const layoutPreviewCacheRef = useRef<Map<string, string>>(new Map());
  const [layoutBgUrl, setLayoutBgUrl] = useState<string | null>(null);
  const [layoutBgLoading, setLayoutBgLoading] = useState(false);

  const slideImageCacheRef = useRef<Map<string, string>>(new Map());
  const [renderedSlideUrl, setRenderedSlideUrl] = useState<string | null>(null);
  const slideVisualCacheRef = useRef<Map<string, string>>(new Map());
  const [slideVisualUrl, setSlideVisualUrl] = useState<string | null>(null);
  const slotVisualCacheRef = useRef<Map<string, string>>(new Map());
  const [slotVisualUrls, setSlotVisualUrls] = useState<Record<string, string>>({});
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [canvasScale, setCanvasScale] = useState(1);

  const slides = review?.slides ?? [];

  const activeSlide: ReviewSlideItem | null = useMemo(() => {
    if (slides.length === 0) return null;
    if (activeSlideId) {
      const found = slides.find((s) => s.id === activeSlideId);
      if (found) return found;
    }
    return slides[0];
  }, [activeSlideId, slides]);

  const activeIndex = activeSlide ? slides.findIndex((s) => s.id === activeSlide.id) : 0;
  const slideThumbRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (!activeSlide?.id) return;
    const el = slideThumbRefs.current[activeSlide.id];
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [activeSlide?.id]);

  const templateLayouts = useMemo(
    () => review?.template?.layouts ?? [],
    [review?.template?.layouts],
  );
  const activeLayout = useMemo(
    () => resolveActiveLayout(templateLayouts, layoutKey, activeIndex === 0),
    [templateLayouts, layoutKey, activeIndex],
  );

  const rawPageW =
    review?.template?.pageWidth && review.template.pageWidth > 0
      ? review.template.pageWidth
      : review?.pageWidth && review.pageWidth > 0
        ? review.pageWidth
        : 960;
  const rawPageH =
    review?.template?.pageHeight && review.template.pageHeight > 0
      ? review.template.pageHeight
      : review?.pageHeight && review.pageHeight > 0
        ? review.pageHeight
        : 540;
  const isPortraitDeck = rawPageH > rawPageW;
  const isTallPortraitDeck = isPortraitDeck && rawPageH / rawPageW >= 1.5;
  const virtualPageWidth = isTallPortraitDeck ? 540 : isPortraitDeck ? 600 : 960;
  const virtualPageHeight = Math.round((virtualPageWidth * rawPageH) / rawPageW);

  // Keep canvas typography proportional to backend reference width (matching PptxRendererService)
  useEffect(() => {
    const el = canvasRef.current;
    if (!el || typeof ResizeObserver === "undefined") {
      setCanvasScale(1);
      return;
    }
    const updateScale = () => {
      const w = el.clientWidth;
      if (w > 0) {
        setCanvasScale(Math.max(0.45, Math.min(1.35, w / virtualPageWidth)));
      }
    };
    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(el);
    return () => observer.disconnect();
  }, [virtualPageWidth, activeSlide?.id]);

  // Revoke cached blob URLs on unmount
  useEffect(() => {
    const layoutCache = layoutPreviewCacheRef.current;
    const slideCache = slideImageCacheRef.current;
    const visualCache = slideVisualCacheRef.current;
    const slotCache = slotVisualCacheRef.current;
    return () => {
      if (typeof URL.revokeObjectURL === "function") {
        layoutCache.forEach((url) => URL.revokeObjectURL(url));
        slideCache.forEach((url) => URL.revokeObjectURL(url));
        visualCache.forEach((url) => URL.revokeObjectURL(url));
        slotCache.forEach((url) => URL.revokeObjectURL(url));
      }
      layoutCache.clear();
      slideCache.clear();
      visualCache.clear();
      slotCache.clear();
    };
  }, []);

  // Lazily load all template layout previews whenever a template is attached (feeds both rail & gallery)
  useEffect(() => {
    const templateId = review?.template?.id;
    if (
      !templateId ||
      templateLayouts.length === 0 ||
      typeof URL.createObjectURL !== "function" ||
      typeof slideStudioApi.fetchTemplateLayoutPreview !== "function"
    ) {
      setGalleryPreviewUrls((prev) => (Object.keys(prev).length === 0 ? prev : {}));
      return;
    }
    let cancelled = false;
    setGalleryPreviewUrls((prev) => (Object.keys(prev).length === 0 ? prev : {}));
    templateLayouts.forEach((layout) => {
      const cacheKey = `${templateId}::${layout.key}`;
      const cached = layoutPreviewCacheRef.current.get(cacheKey);
      if (cached) {
        setGalleryPreviewUrls((prev) => (prev[layout.key] === cached ? prev : { ...prev, [layout.key]: cached }));
        return;
      }
      void slideStudioApi
        .fetchTemplateLayoutPreview(templateId, layout.key)
        .then((blob) => {
          if (cancelled || !blob || blob.size === 0) return;
          const objectUrl = URL.createObjectURL(blob);
          layoutPreviewCacheRef.current.set(cacheKey, objectUrl);
          setGalleryPreviewUrls((prev) => ({ ...prev, [layout.key]: objectUrl }));
        })
        .catch(() => {
          // ignore individual preview load failures
        });
    });
    return () => {
      cancelled = true;
    };
  }, [review?.template?.id, templateLayouts]);

  // Load real template layout background PNG from backend
  useEffect(() => {
    const templateId = review?.template?.id;
    const resolvedKey = activeLayout?.key;
    if (
      !templateId ||
      !resolvedKey ||
      typeof URL.createObjectURL !== "function" ||
      typeof slideStudioApi.fetchTemplateLayoutPreview !== "function"
    ) {
      setLayoutBgUrl(null);
      setLayoutBgLoading(false);
      return;
    }

    const cacheKey = `${templateId}::${resolvedKey}`;
    const cached = layoutPreviewCacheRef.current.get(cacheKey);
    if (cached) {
      setLayoutBgUrl(cached);
      setLayoutBgLoading(false);
      return;
    }

    let cancelled = false;
    setLayoutBgLoading(true);
    void slideStudioApi
      .fetchTemplateLayoutPreview(templateId, resolvedKey)
      .then((blob) => {
        if (cancelled) return;
        if (blob && blob.size > 0) {
          const objectUrl = URL.createObjectURL(blob);
          layoutPreviewCacheRef.current.set(cacheKey, objectUrl);
          setLayoutBgUrl(objectUrl);
        } else {
          setLayoutBgUrl(null);
        }
      })
      .catch(() => {
        if (!cancelled) setLayoutBgUrl(null);
      })
      .finally(() => {
        if (!cancelled) setLayoutBgLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [review?.template?.id, activeLayout?.key]);

  // Load LibreOffice-rendered slide PNG when available and in rendered view mode
  useEffect(() => {
    if (
      canvasMode !== "rendered" ||
      !activeSlide?.imageReady ||
      !activeSlide?.id ||
      typeof URL.createObjectURL !== "function" ||
      typeof slideStudioApi.fetchSlideImage !== "function"
    ) {
      setRenderedSlideUrl(null);
      return;
    }
    const cacheKey = `${activeSlide.id}::v${activeSlide.version}`;
    const cached = slideImageCacheRef.current.get(cacheKey);
    if (cached) {
      setRenderedSlideUrl(cached);
      return;
    }

    let cancelled = false;
    void slideStudioApi
      .fetchSlideImage(activeSlide.id)
      .then((blob) => {
        if (cancelled) return;
        if (blob && blob.size > 0) {
          const objectUrl = URL.createObjectURL(blob);
          slideImageCacheRef.current.set(cacheKey, objectUrl);
          setRenderedSlideUrl(objectUrl);
        }
      })
      .catch(() => {
        if (!cancelled) setRenderedSlideUrl(null);
      });

    return () => {
      cancelled = true;
    };
  }, [canvasMode, activeSlide?.id, activeSlide?.version, activeSlide?.imageReady]);

  // Load AI-generated slide diagram/illustration PNG when present
  useEffect(() => {
    if (
      !activeSlide?.visualImageUrl ||
      !activeSlide?.id ||
      typeof URL.createObjectURL !== "function" ||
      typeof slideStudioApi.fetchSlideVisual !== "function"
    ) {
      setSlideVisualUrl(null);
      return;
    }
    const cacheKey = `${activeSlide.id}::v${activeSlide.version}::${activeSlide.visualImageUrl}`;
    const cached = slideVisualCacheRef.current.get(cacheKey);
    if (cached) {
      setSlideVisualUrl(cached);
      return;
    }

    let cancelled = false;
    void slideStudioApi
      .fetchSlideVisual(activeSlide.id)
      .then((blob) => {
        if (cancelled) return;
        if (blob && blob.size > 0) {
          const objectUrl = URL.createObjectURL(blob);
          slideVisualCacheRef.current.set(cacheKey, objectUrl);
          setSlideVisualUrl(objectUrl);
        } else {
          setSlideVisualUrl(null);
        }
      })
      .catch(() => {
        if (!cancelled) setSlideVisualUrl(null);
      });

    return () => {
      cancelled = true;
    };
  }, [activeSlide?.id, activeSlide?.version, activeSlide?.visualImageUrl]);

  // Load slot-specific PNGs for AI Scene Graph VISUAL_SLOT & CODE_BLOCK elements
  useEffect(() => {
    const slots = (activeSlide?.layoutSpec?.elements ?? []).filter(
      (el) => el.kind === "VISUAL_SLOT" || el.kind === "CODE_BLOCK",
    );
    if (
      !activeSlide?.id ||
      slots.length === 0 ||
      typeof URL.createObjectURL !== "function" ||
      typeof slideStudioApi.fetchSlideVisual !== "function"
    ) {
      setSlotVisualUrls({});
      return;
    }

    let cancelled = false;
    const nextUrls: Record<string, string> = {};
    const pending: Promise<void>[] = [];

    for (const slot of slots) {
      const cacheKey = `${activeSlide.id}::v${activeSlide.version}::slot::${slot.id}`;
      const cached = slotVisualCacheRef.current.get(cacheKey);
      if (cached) {
        nextUrls[slot.id] = cached;
      } else {
        pending.push(
          slideStudioApi
            .fetchSlideVisual(activeSlide.id, slot.id)
            .then((blob) => {
              if (cancelled || !blob || blob.size === 0) return;
              const objUrl = URL.createObjectURL(blob);
              slotVisualCacheRef.current.set(cacheKey, objUrl);
              nextUrls[slot.id] = objUrl;
            })
            .catch(() => {
              // fallback to raw code card or placeholder if PNG not generated yet
            }),
        );
      }
    }

    if (pending.length === 0) {
      setSlotVisualUrls(nextUrls);
    } else {
      void Promise.all(pending).then(() => {
        if (!cancelled) {
          setSlotVisualUrls({ ...nextUrls });
        }
      });
    }

    return () => {
      cancelled = true;
    };
  }, [activeSlide?.id, activeSlide?.version, activeSlide?.layoutSpec]);

  useEffect(() => {
    if (review) {
      setReviewNote(review.reviewNote ?? "");
      onReviewSynced?.(review);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [review?.activeVersion, review?.reviewStatus, review?.deckId]);

  useEffect(() => {
    if (!activeSlide) return;
    setActiveSlideId(activeSlide.id);
    setTitle(activeSlide.title);
    setSubtitle(activeSlide.subtitle ?? "");
    setBullets(activeSlide.bullets.length > 0 ? [...activeSlide.bullets] : [""]);
    setNarrationScript(activeSlide.narrationScript);
    setVisualHint(activeSlide.visualHint ?? "");
    setVisualMode(activeSlide.visualMode ?? "");
    setKeyTakeaway(activeSlide.keyTakeaway ?? "");
    setLayoutSpec(activeSlide.layoutSpec ?? null);
    setSceneGraphOverridden(false);
    setEditingCodeSlotIds({});
    setLayoutKey(activeSlide.layoutKey ?? "");
    setStyle(activeSlide.style ? { ...activeSlide.style } : {});
    setDirty(false);
    setShowAiRevise(false);
    setAiInstruction("");
    if (!activeSlide.imageReady) {
      setCanvasMode("edit");
    }
  }, [activeSlide?.id, activeSlide?.version]);

  const busy =
    patchMutation.isPending ||
    bulkPatchMutation.isPending ||
    addMutation.isPending ||
    deleteMutation.isPending ||
    bulkDeleteMutation.isPending ||
    reorderMutation.isPending ||
    regenerateMutation.isPending ||
    regenerateVisualMutation.isPending ||
    deleteVisualMutation.isPending ||
    reviewDeckMutation.isPending ||
    updateTemplateMutation.isPending;

  useEffect(() => {
    const validIds = new Set(slides.map((s) => s.id));
    setSelectedSlideIds((prev) => {
      const filtered = prev.filter((id) => validIds.has(id));
      return filtered.length === prev.length ? prev : filtered;
    });
    setSelectionAnchorId((prev) => (prev && validIds.has(prev) ? prev : null));
  }, [slides]);

  useEffect(() => {
    if (slides.length === 0) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "a") {
        event.preventDefault();
        setSelectedSlideIds(slides.map((s) => s.id));
        setSelectionAnchorId(slides[0]?.id ?? null);
        return;
      }
      if (event.key === "Escape" && selectedSlideIds.length > 0) {
        event.preventDefault();
        setSelectedSlideIds([]);
        return;
      }
      if (busy || slides.length <= 1) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === "ArrowDown" || event.key === "PageDown") {
        event.preventDefault();
        const nextIdx = Math.min(slides.length - 1, activeIndex + 1);
        setActiveSlideId(slides[nextIdx].id);
      } else if (event.key === "ArrowUp" || event.key === "PageUp") {
        event.preventDefault();
        const prevIdx = Math.max(0, activeIndex - 1);
        setActiveSlideId(slides[prevIdx].id);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [slides, activeIndex, busy, selectedSlideIds.length]);

  const palette = review?.template?.themePalette;
  const hasExplicitBgOverride = Boolean(style.backgroundColor);
  const effectiveBg = style.backgroundColor || palette?.backgroundColor || "#FFFFFF";
  const effectiveTitleColor = style.titleColor || palette?.titleColor || "#0F172A";
  const effectiveSubtitleColor = style.subtitleColor || palette?.subtitleColor || "#475569";
  const effectiveBodyColor = style.bodyColor || palette?.bodyColor || "#1E293B";
  const effectiveAccent = palette?.accentColor || "#2563EB";
  const effectiveFont = style.fontFamily || palette?.fontFamily || "inherit";
  const hasInlineSceneGraph = Boolean(
    !sceneGraphOverridden && isSceneGraphUsable(layoutSpec),
  );
  const isCoverOnlyLayout = Boolean(
    activeLayout &&
    (activeLayout.recommendedRole === "COVER" ||
      (!activeLayout.hasBody && bullets.length === 0 && !hasInlineSceneGraph)),
  );

  const effectiveTitleSize = style.titleFontSize ?? (isCoverOnlyLayout ? 36 : 28);
  const effectiveSubtitleSize = style.subtitleFontSize ?? 18;
  const effectiveBodySize = style.bodyFontSize ?? 16;
  const effectiveAlign: SlideTextAlign = style.textAlign ?? (isCoverOnlyLayout ? "CENTER" : "LEFT");

  const alignClass =
    effectiveAlign === "CENTER"
      ? "text-center"
      : effectiveAlign === "RIGHT"
        ? "text-right"
        : "text-left";

  const isTwoColumn =
    layoutKey.toUpperCase().includes("TWO_CONTENT") ||
    layoutKey.toUpperCase().includes("TWO_OBJ") ||
    (activeLayout?.bodyPlaceholderCount ?? 0) >= 2;

  const selectedSlideIdSet = useMemo(() => new Set(selectedSlideIds), [selectedSlideIds]);

  const handleToggleSlideCheckbox = (slideId: string, shiftKey = false) => {
    const clickedIdx = slides.findIndex((s) => s.id === slideId);
    if (shiftKey && selectionAnchorId && clickedIdx >= 0) {
      const anchorIdx = slides.findIndex((s) => s.id === selectionAnchorId);
      if (anchorIdx >= 0) {
        const start = Math.min(anchorIdx, clickedIdx);
        const end = Math.max(anchorIdx, clickedIdx);
        const rangeIds = slides.slice(start, end + 1).map((s) => s.id);
        setSelectedSlideIds((prev) => Array.from(new Set([...prev, ...rangeIds])));
        return;
      }
    }
    setSelectionAnchorId(slideId);
    setSelectedSlideIds((prev) =>
      prev.includes(slideId) ? prev.filter((id) => id !== slideId) : [...prev, slideId],
    );
  };

  const handleThumbnailClick = (slideId: string, event: React.MouseEvent) => {
    if (event.shiftKey) {
      const anchor = selectionAnchorId ?? activeSlide?.id ?? slideId;
      const anchorIdx = slides.findIndex((s) => s.id === anchor);
      const clickedIdx = slides.findIndex((s) => s.id === slideId);
      if (anchorIdx >= 0 && clickedIdx >= 0) {
        const start = Math.min(anchorIdx, clickedIdx);
        const end = Math.max(anchorIdx, clickedIdx);
        setSelectedSlideIds(slides.slice(start, end + 1).map((s) => s.id));
        setSelectionAnchorId(anchor);
      }
      setActiveSlideId(slideId);
      return;
    }
    if (event.ctrlKey || event.metaKey) {
      setSelectionAnchorId(slideId);
      setSelectedSlideIds((prev) =>
        prev.includes(slideId) ? prev.filter((id) => id !== slideId) : [...prev, slideId],
      );
      setActiveSlideId(slideId);
      return;
    }
    setSelectionAnchorId(slideId);
    setActiveSlideId(slideId);
  };

  const handleBulkApply = async () => {
    if (selectedSlideIds.length === 0) return;
    const stylePatch: SlideStyleConfig = {};
    if (bulkFontFamily) {
      stylePatch.fontFamily = bulkFontFamily;
    }
    const parsedTitle = Number(bulkTitleSize);
    if (bulkTitleSize.trim() !== "" && Number.isFinite(parsedTitle) && parsedTitle > 0) {
      stylePatch.titleFontSize = parsedTitle;
    }
    const parsedBody = Number(bulkBodySize);
    if (bulkBodySize.trim() !== "" && Number.isFinite(parsedBody) && parsedBody > 0) {
      stylePatch.bodyFontSize = parsedBody;
    }

    const hasStyle = Object.keys(stylePatch).length > 0;
    const hasLayout = bulkLayoutKey !== "";
    const hasVisual = bulkVisualMode !== "";
    if (!hasStyle && !hasLayout && !hasVisual) return;

    await bulkPatchMutation.mutateAsync({
      expectedVersion: review?.activeVersion,
      slideIds: selectedSlideIds,
      ...(hasLayout ? { layoutKey: bulkLayoutKey === "__AUTO__" ? "" : bulkLayoutKey } : {}),
      ...(hasVisual
        ? {
          visualMode: bulkVisualMode as SlideVisualMode,
          clearLayoutSpec: true,
        }
        : {}),
      ...(hasStyle ? { stylePatch } : {}),
    });
  };

  const handleBulkAlign = async (align: SlideTextAlign) => {
    if (selectedSlideIds.length === 0) return;
    await bulkPatchMutation.mutateAsync({
      expectedVersion: review?.activeVersion,
      slideIds: selectedSlideIds,
      stylePatch: { textAlign: align },
    });
  };

  const handleBulkResetStyle = async () => {
    if (selectedSlideIds.length === 0) return;
    await bulkPatchMutation.mutateAsync({
      expectedVersion: review?.activeVersion,
      slideIds: selectedSlideIds,
      resetStyle: true,
    });
  };

  const handleBulkDelete = async () => {
    if (selectedSlideIds.length === 0 || selectedSlideIds.length >= slides.length) return;
    await bulkDeleteMutation.mutateAsync({
      expectedVersion: review?.activeVersion,
      slideIds: selectedSlideIds,
    });
    setSelectedSlideIds([]);
  };

  const hasTemplateGeometry = Boolean(
    review?.template &&
    activeLayout &&
    (activeLayout.titleBox || activeLayout.subtitleBox || (activeLayout.bodyBoxes?.length ?? 0) > 0),
  );

  const aspectRatio = `${rawPageW} / ${rawPageH}`;

  const updateStyleField = <K extends keyof SlideStyleConfig>(
    key: K,
    value: SlideStyleConfig[K],
  ) => {
    setStyle((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };

  const handleSaveSlide = async () => {
    if (!review || !activeSlide) return;
    const cleanBullets = bullets.map((b) => b.trim()).filter(Boolean);
    if (!title.trim()) {
      toast.error("Slide title cannot be empty.");
      return;
    }
    if (cleanBullets.length === 0) {
      toast.error("Slide must have at least one bullet point.");
      return;
    }
    if (!narrationScript.trim()) {
      toast.error("Narration script cannot be empty.");
      return;
    }

    const cleanedStyle: SlideStyleConfig = Object.fromEntries(
      Object.entries(style).filter(([, v]) => v !== null && v !== undefined && v !== ""),
    );
    const hadPersistedStyle = Boolean(
      activeSlide.style && Object.keys(activeSlide.style).length > 0,
    );
    const shouldClearLayoutSpec = Boolean(
      hasSceneGraph && (sceneGraphOverridden || visualMode === "CLASSIC"),
    );

    try {
      const updated = await patchMutation.mutateAsync({
        slideId: activeSlide.id,
        input: {
          expectedVersion: review.activeVersion,
          title: title.trim(),
          subtitle: subtitle.trim(),
          bullets: cleanBullets,
          narrationScript: narrationScript.trim(),
          visualHint: visualHint.trim(),
          ...(visualMode ? { visualMode } : {}),
          ...(keyTakeaway.trim() ? { keyTakeaway: keyTakeaway.trim() } : {}),
          ...(shouldClearLayoutSpec
            ? { clearLayoutSpec: true }
            : layoutSpec
              ? { layoutSpec }
              : {}),
          ...(layoutKey ? { layoutKey } : {}),
          ...(Object.keys(cleanedStyle).length > 0 || hadPersistedStyle
            ? { style: cleanedStyle }
            : {}),
        },
      });
      setDirty(false);
      onReviewSynced?.(updated);
      toast.success(`Saved Slide ${activeIndex + 1} (deck v${updated.activeVersion})`);
    } catch (error) {
      toast.error(extractApiError(error, "Failed to save slide."));
      void refetch();
    }
  };

  const handleAddSlide = async (options?: {
    duplicateFromId?: string;
    insertAtIndex?: number;
  }) => {
    if (!review) return;
    const targetIndex = options?.insertAtIndex ?? activeIndex + 1;
    try {
      const updated = await addMutation.mutateAsync(
        options?.duplicateFromId
          ? {
            expectedVersion: review.activeVersion,
            duplicateFromSlideId: options.duplicateFromId,
            insertAtIndex: targetIndex,
          }
          : {
            expectedVersion: review.activeVersion,
            insertAtIndex: targetIndex,
            title: `New Slide ${targetIndex + 1}`,
            bullets: ["Key concept to explain"],
            narrationScript: "Explain the core takeaway for this slide.",
          },
      );
      const inserted = updated.slides[Math.min(targetIndex, updated.slides.length - 1)];
      if (inserted) setActiveSlideId(inserted.id);
      onReviewSynced?.(updated);
      toast.success(options?.duplicateFromId ? "Duplicated slide." : "Added new slide.");
    } catch (error) {
      toast.error(extractApiError(error, "Failed to add slide."));
      void refetch();
    }
  };

  const handleDeleteSlide = async (targetId: string) => {
    if (!review) return;
    if (slides.length <= 1) {
      toast.error("Cannot delete the last slide in the deck.");
      return;
    }
    try {
      const updated = await deleteMutation.mutateAsync({
        slideId: targetId,
        expectedVersion: review.activeVersion,
      });
      if (activeSlideId === targetId && updated.slides.length > 0) {
        setActiveSlideId(updated.slides[Math.max(0, activeIndex - 1)].id);
      }
      onReviewSynced?.(updated);
      toast.success("Deleted slide.");
    } catch (error) {
      toast.error(extractApiError(error, "Failed to delete slide."));
      void refetch();
    }
  };

  const handleMoveSlide = async (index: number, delta: -1 | 1) => {
    if (!review) return;
    const nextIndex = index + delta;
    if (nextIndex < 0 || nextIndex >= slides.length) return;

    const nextIds = slides.map((s) => s.id);
    const [moved] = nextIds.splice(index, 1);
    nextIds.splice(nextIndex, 0, moved);

    try {
      const updated = await reorderMutation.mutateAsync({
        expectedVersion: review.activeVersion,
        slideIds: nextIds,
      });
      onReviewSynced?.(updated);
      toast.success("Reordered slides.");
    } catch (error) {
      toast.error(extractApiError(error, "Failed to reorder slides."));
      void refetch();
    }
  };

  const handleAiRegenerateSlide = async () => {
    if (!review || !activeSlide) return;
    if (!aiInstruction.trim()) {
      toast.error("Enter a short instruction for AI revision.");
      return;
    }
    try {
      const updated = await regenerateMutation.mutateAsync({
        slideId: activeSlide.id,
        input: {
          expectedVersion: review.activeVersion,
          instruction: aiInstruction.trim(),
        },
      });
      setShowAiRevise(false);
      setAiInstruction("");
      onReviewSynced?.(updated);
      toast.success(`AI revised Slide ${activeIndex + 1} (v${updated.activeVersion})`);
    } catch (error) {
      toast.error(extractApiError(error, "AI slide revision failed."));
      void refetch();
    }
  };

  const handleRegenerateVisual = async () => {
    if (!review || !activeSlide) return;
    try {
      const updated = await regenerateVisualMutation.mutateAsync({
        slideId: activeSlide.id,
        input: {
          expectedVersion: review.activeVersion,
          instruction: activeSlide.visualHint || activeSlide.title,
        },
      });
      onReviewSynced?.(updated);
      toast.success(`Generated visual diagram for Slide ${activeIndex + 1}`);
    } catch (error) {
      toast.error(extractApiError(error, "Failed to generate slide visual."));
      void refetch();
    }
  };

  const handleDeleteVisual = async () => {
    if (!review || !activeSlide) return;
    try {
      const updated = await deleteVisualMutation.mutateAsync({
        slideId: activeSlide.id,
        expectedVersion: review.activeVersion,
      });
      setSlideVisualUrl(null);
      onReviewSynced?.(updated);
      toast.success(`Removed visual from Slide ${activeIndex + 1}`);
    } catch (error) {
      toast.error(extractApiError(error, "Failed to remove slide visual."));
      void refetch();
    }
  };

  const handleReviewStatus = async (status: DeckReviewStatus) => {
    if (!review) return;
    try {
      const updated = await reviewDeckMutation.mutateAsync({
        status,
        reviewNote: reviewNote.trim() || undefined,
      });
      onReviewSynced?.(updated);
      toast.success(`Deck status updated to ${REVIEW_STATUS_BADGE[status].label}`);
    } catch (error) {
      toast.error(extractApiError(error, "Failed to update review status."));
    }
  };

  const renderBulletList = (
    items: { value: string; originalIdx: number }[],
    showAddButton: boolean,
  ) => (
    <div className="flex flex-col gap-1.5">
      {items.map(({ value, originalIdx }) => (
        <div key={originalIdx} className="group flex items-start gap-2">
          <span
            className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ backgroundColor: effectiveAccent }}
          />
          <AutoWrapTextarea
            ariaLabel={`Slide bullet ${originalIdx + 1}`}
            value={value}
            onChange={(val) => {
              const next = [...bullets];
              next[originalIdx] = val;
              setBullets(next);
              setDirty(true);
            }}
            className={cn("flex-1", alignClass)}
            style={{
              color: effectiveBodyColor,
              fontSize: `${Math.round(Math.min(24, Math.max(12, effectiveBodySize)) * canvasScale)}px`,
            }}
          />
          {bullets.length > 1 ? (
            <button
              type="button"
              aria-label={`Remove bullet ${originalIdx + 1}`}
              onClick={() => {
                setBullets((prev) => prev.filter((_, i) => i !== originalIdx));
                setDirty(true);
              }}
              className="mt-1 opacity-0 transition-opacity group-hover:opacity-100"
              style={{ color: effectiveSubtitleColor }}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      ))}
      {showAddButton ? (
        <div className="pt-1">
          <button
            type="button"
            onClick={() => {
              setBullets((prev) => [...prev, ""]);
              setDirty(true);
            }}
            className="inline-flex items-center gap-1 rounded border border-dashed px-2 py-0.5 text-xs opacity-75 hover:opacity-100"
            style={{
              color: effectiveBodyColor,
              borderColor: effectiveSubtitleColor,
            }}
          >
            <Plus className="h-3 w-3" />
            Add bullet
          </button>
        </div>
      ) : null}
    </div>
  );

  const effectiveVisualMode: SlideVisualMode =
    activeIndex === 0
      ? "COVER"
      : visualMode
        ? visualMode
        : slideVisualUrl
          ? "SPLIT_CARDS_DIAGRAM"
          : keyTakeaway.trim()
            ? "BENTO_GRID_CARDS"
            : "CLASSIC";

  const useRichCanvas =
    activeIndex > 0 &&
    effectiveVisualMode !== "CLASSIC" &&
    effectiveVisualMode !== "COVER";

  const renderEditableConceptCard = (
    item: { value: string; originalIdx: number },
    cardIdx: number,
    variant: "pastel" | "feature" | "timeline" | "comparison",
  ) => {
    const theme = CARD_THEMES[cardIdx % CARD_THEMES.length];
    const bodyScale = effectiveBodySize / 16;
    const cardFontSize = Math.max(
      11.5,
      Math.round(14.5 * bodyScale * canvasScale),
    );

    if (variant === "comparison") {
      const headerPalette = cardIdx === 0 ? CARD_THEMES[0] : CARD_THEMES[2];
      return (
        <div
          key={item.originalIdx}
          className="group relative flex h-full flex-col overflow-hidden rounded-lg border bg-white shadow-2xs"
          style={{ borderColor: headerPalette.border }}
        >
          <div
            className="px-3 py-1.5 font-semibold text-white"
            style={{
              backgroundColor: headerPalette.badge,
              fontSize: `${Math.round(13 * canvasScale)}px`,
            }}
          >
            {item.value.includes("|")
              ? item.value.split("|")[0].trim()
              : cardIdx === 0
                ? "Perspective A"
                : "Perspective B"}
          </div>
          <div className="flex flex-1 flex-col p-2">
            <AutoWrapTextarea
              ariaLabel={`Slide bullet ${item.originalIdx + 1}`}
              value={item.value}
              onChange={(val) => {
                const next = [...bullets];
                next[item.originalIdx] = val;
                setBullets(next);
                setDirty(true);
              }}
              className="flex-1 text-slate-700"
              style={{ fontSize: `${cardFontSize}px` }}
            />
          </div>
        </div>
      );
    }

    if (variant === "timeline") {
      return (
        <div
          key={item.originalIdx}
          className="group relative flex flex-1 flex-col items-center rounded-lg border px-2 py-2.5 text-center"
          style={{ backgroundColor: theme.bg, borderColor: theme.border }}
        >
          <span
            className="mb-1.5 flex shrink-0 items-center justify-center rounded-full font-bold text-white"
            style={{
              backgroundColor: theme.badge,
              width: `${Math.round(24 * canvasScale)}px`,
              height: `${Math.round(24 * canvasScale)}px`,
              fontSize: `${Math.round(12 * canvasScale)}px`,
            }}
          >
            {cardIdx + 1}
          </span>
          <AutoWrapTextarea
            ariaLabel={`Slide bullet ${item.originalIdx + 1}`}
            value={item.value}
            onChange={(val) => {
              const next = [...bullets];
              next[item.originalIdx] = val;
              setBullets(next);
              setDirty(true);
            }}
            className="text-center font-medium text-slate-800"
            style={{ fontSize: `${cardFontSize}px` }}
          />
        </div>
      );
    }

    if (variant === "feature") {
      const icons = ["+", "→", "★"];
      return (
        <div
          key={item.originalIdx}
          className="group relative flex flex-1 flex-col rounded-lg border border-slate-300 bg-white px-2.5 py-2 shadow-2xs"
        >
          <div className="mb-1 flex items-center gap-1.5">
            <span
              className="flex shrink-0 items-center justify-center rounded font-bold"
              style={{
                backgroundColor: theme.bg,
                color: theme.badge,
                border: `1px solid ${theme.border}`,
                width: `${Math.round(20 * canvasScale)}px`,
                height: `${Math.round(20 * canvasScale)}px`,
                fontSize: `${Math.round(11 * canvasScale)}px`,
              }}
            >
              {icons[cardIdx % icons.length]}
            </span>
            <span
              className="truncate font-bold"
              style={{
                color: "#1E40AF",
                fontSize: `${Math.round(12 * canvasScale)}px`,
              }}
            >
              {item.value.includes("|")
                ? item.value.split("|")[0].trim()
                : item.value.includes(":")
                  ? item.value.split(":")[0].trim()
                  : `Pillar ${cardIdx + 1}`}
            </span>
          </div>
          <AutoWrapTextarea
            ariaLabel={`Slide bullet ${item.originalIdx + 1}`}
            value={item.value}
            onChange={(val) => {
              const next = [...bullets];
              next[item.originalIdx] = val;
              setBullets(next);
              setDirty(true);
            }}
            className="flex-1 text-slate-700"
            style={{ fontSize: `${cardFontSize}px` }}
          />
        </div>
      );
    }

    // Default pastel numbered concept card (Mẫu 1 / Bento)
    return (
      <div
        key={item.originalIdx}
        className="group relative flex items-start gap-2 rounded-lg border px-2.5 py-1.5"
        style={{ backgroundColor: theme.bg, borderColor: theme.border }}
      >
        <span
          className="mt-0.5 flex shrink-0 items-center justify-center rounded-full font-bold text-white"
          style={{
            backgroundColor: theme.badge,
            width: `${Math.round(22 * canvasScale)}px`,
            height: `${Math.round(22 * canvasScale)}px`,
            fontSize: `${Math.round(11 * canvasScale)}px`,
          }}
        >
          {cardIdx + 1}
        </span>
        <AutoWrapTextarea
          ariaLabel={`Slide bullet ${item.originalIdx + 1}`}
          value={item.value}
          onChange={(val) => {
            const next = [...bullets];
            next[item.originalIdx] = val;
            setBullets(next);
            setDirty(true);
          }}
          className="flex-1 font-medium text-slate-800"
          style={{ fontSize: `${cardFontSize}px` }}
        />
        {bullets.length > 1 ? (
          <button
            type="button"
            aria-label={`Remove bullet ${item.originalIdx + 1}`}
            onClick={() => {
              setBullets((prev) => prev.filter((_, i) => i !== item.originalIdx));
              setDirty(true);
            }}
            className="mt-0.5 opacity-0 transition-opacity group-hover:opacity-100 text-slate-500"
          >
            <X className="h-3 w-3" />
          </button>
        ) : null}
      </div>
    );
  };

  const renderTakeawayBar = () => (
    <div
      className="flex shrink-0 items-center gap-2 rounded-lg border px-2.5 py-1.5"
      style={{ backgroundColor: "#EFF6FF", borderColor: "#BFDBFE" }}
    >
      <span className="h-5 w-1.5 shrink-0 rounded-full bg-blue-600" />
      <AutoWrapTextarea
        ariaLabel="Slide key takeaway"
        value={keyTakeaway}
        onChange={(val) => {
          setKeyTakeaway(val);
          setDirty(true);
        }}
        placeholder="Key takeaway summary for bottom banner..."
        className="flex-1 font-medium text-blue-900"
        style={{ fontSize: `${Math.max(11.5, Math.round(14.5 * (effectiveBodySize / 16) * canvasScale))}px` }}
      />
    </div>
  );

  const renderRichCanvasBody = () => {
    const mode = effectiveVisualMode;
    const previewVisualUrl = slideVisualUrl ?? Object.values(slotVisualUrls)[0] ?? null;

    // 1. Top Feature Cards + Bottom Widescreen Pipeline (Mẫu 2)
    if (mode === "TOP_CARDS_BOTTOM_PIPELINE") {
      return (
        <div
          data-testid="rich-layout-top-cards-bottom-pipeline"
          className="flex h-full w-full flex-col gap-2"
        >
          <div
            className={cn(
              "flex shrink-0 overflow-hidden",
              isPortraitDeck ? "h-[48%] flex-col gap-1.5" : "h-[43%] items-stretch gap-2.5",
            )}
          >
            {indexedBullets.slice(0, 3).map((item, idx) =>
              renderEditableConceptCard(item, idx, "feature"),
            )}
          </div>
          <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden">
            {previewVisualUrl ? (
              <img
                src={previewVisualUrl}
                alt={activeSlide?.visualHint || `Pipeline visual for ${title}`}
                className="h-full w-full object-contain"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50/80 p-3 text-center text-xs text-slate-500">
                Pipeline visual — click Save Slide or Add Visual to generate
              </div>
            )}
          </div>
        </div>
      );
    }

    // 2. Process Timeline (horizontal steps on desktop, vertical steps on portrait)
    if (mode === "PROCESS_TIMELINE") {
      return (
        <div
          data-testid="rich-layout-process-timeline"
          className="flex h-full w-full flex-col justify-between gap-2"
        >
          <div
            className={cn(
              "flex min-h-0 flex-1 items-stretch gap-1.5",
              isPortraitDeck && "flex-col",
            )}
          >
            {indexedBullets.slice(0, 4).map((item, idx, arr) => (
              <div
                key={item.originalIdx}
                className={cn(
                  "flex min-w-0 flex-1 items-center gap-1.5",
                  isPortraitDeck && "flex-col",
                )}
              >
                {renderEditableConceptCard(item, idx, "timeline")}
                {idx < arr.length - 1 ? (
                  isPortraitDeck ? (
                    <ArrowDown className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                  ) : (
                    <ArrowRight className="h-4 w-4 shrink-0 text-blue-600" />
                  )
                ) : null}
              </div>
            ))}
          </div>
          {renderTakeawayBar()}
        </div>
      );
    }

    // 3. 2-Column Comparison Cards (or Top vs Bottom on portrait) + takeaway
    if (mode === "COMPARISON_CARDS") {
      const comparisonItems =
        indexedBullets.length >= 2
          ? indexedBullets.slice(0, 2)
          : [
            ...indexedBullets,
            { value: "Considerations | Add comparison points", originalIdx: indexedBullets.length },
          ];
      return (
        <div
          data-testid="rich-layout-comparison-cards"
          className="flex h-full w-full flex-col justify-between gap-2"
        >
          <div
            className={cn(
              "grid min-h-0 flex-1 gap-3",
              isPortraitDeck ? "grid-cols-1" : "grid-cols-2",
            )}
          >
            {comparisonItems.map((item, idx) =>
              renderEditableConceptCard(item, idx, "comparison"),
            )}
          </div>
          {renderTakeawayBar()}
        </div>
      );
    }

    // 4. Bento Grid Cards + takeaway
    if (mode === "BENTO_GRID_CARDS") {
      return (
        <div
          data-testid="rich-layout-bento-grid"
          className="flex h-full w-full flex-col justify-between gap-2"
        >
          <div
            className={cn(
              "grid min-h-0 flex-1 gap-2.5 overflow-y-auto",
              isPortraitDeck ? "grid-cols-1" : "grid-cols-2",
            )}
          >
            {indexedBullets.map((item, idx) =>
              renderEditableConceptCard(item, idx, "pastel"),
            )}
          </div>
          {renderTakeawayBar()}
        </div>
      );
    }

    // 5. Split Cards + Arrow + Large Visual / Code Window + Takeaway (stacked vertically on portrait)
    const isHero = mode === "VISUAL_HERO";
    const isCodeMode = mode === "SPLIT_CARDS_CODE";
    return (
      <div
        data-testid={`rich-layout-${mode.toLowerCase()}`}
        className="flex h-full w-full flex-col justify-between gap-2"
      >
        <div
          className={cn(
            "flex min-h-0 flex-1 items-center gap-2",
            isPortraitDeck && "flex-col-reverse",
          )}
        >
          <div
            className={cn(
              "flex shrink-0 flex-col justify-between gap-1.5 overflow-y-auto pr-0.5",
              isPortraitDeck
                ? "h-[52%] w-full"
                : cn("h-full", isHero ? "w-[34%]" : "w-[46%]"),
            )}
          >
            {indexedBullets.slice(0, 4).map((item, idx) =>
              renderEditableConceptCard(item, idx, "pastel"),
            )}
            <button
              type="button"
              onClick={() => {
                setBullets((prev) => [...prev, ""]);
                setDirty(true);
              }}
              className="inline-flex w-fit items-center gap-1 rounded border border-dashed border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-500 hover:text-slate-800"
            >
              <Plus className="h-2.5 w-2.5" />
              Add card
            </button>
          </div>
          {isPortraitDeck ? (
            <ArrowDown className="h-4 w-4 shrink-0 text-blue-600" />
          ) : (
            <ArrowRight className="h-4 w-4 shrink-0 text-blue-600" />
          )}
          <div
            className={cn(
              "flex min-w-0 flex-1 items-center justify-center overflow-hidden",
              isPortraitDeck ? "w-full" : "h-full",
            )}
          >
            {previewVisualUrl ? (
              <img
                src={previewVisualUrl}
                alt={activeSlide?.visualHint || `Visual for ${title}`}
                className="h-full w-full object-contain"
              />
            ) : isCodeMode ? (
              <div className="flex h-full w-full flex-col rounded-lg border border-slate-700 bg-slate-900 p-3 text-slate-100">
                <div className="mb-1.5 text-[11px] font-medium text-slate-400">
                  {activeSlide?.visualTitle || "code-example.ts"}
                </div>
                <pre className="min-h-0 flex-1 overflow-auto whitespace-pre-wrap font-mono text-xs leading-snug text-emerald-300">
                  {activeSlide?.visualCodeSnippet || "// Code example will be generated on Save Slide"}
                </pre>
              </div>
            ) : (
              <div className="flex h-full w-full items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50/80 p-3 text-center text-xs text-slate-500">
                AI Visual — click Save Slide or Add Visual to generate
              </div>
            )}
          </div>
        </div>
        {renderTakeawayBar()}
      </div>
    );
  };

  const hasSceneGraph = Boolean(
    activeIndex > 0 && isSceneGraphUsable(layoutSpec),
  );
  const useSceneGraphCanvas = Boolean(
    hasSceneGraph && !sceneGraphOverridden && visualMode !== "CLASSIC",
  );

  const updateLayoutElement = (
    elementId: string,
    updater: (el: LayoutElement) => LayoutElement,
  ) => {
    setLayoutSpec((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        elements: prev.elements.map((el) => (el.id === elementId ? updater(el) : el)),
      };
    });
    setDirty(true);
  };

  const renderSceneGraphCanvas = (bodyBoundsOverride?: PlaceholderBox | null) => {
    if (!layoutSpec?.elements) return null;
    const bodyScale = effectiveBodySize / 16;
    const basePageW = virtualPageWidth;
    const basePageH = virtualPageHeight;
    const activeBodyBounds = bodyBoundsOverride ??
      unionPlaceholderBoxes(bodyBoxes) ??
      bodyBoxes[0] ?? { xPct: 6, yPct: 22, widthPct: 88, heightPct: 68 };
    const bodyBoxW = (activeBodyBounds.widthPct / 100) * basePageW;
    const bodyBoxH = (activeBodyBounds.heightPct / 100) * basePageH;
    let colorIdx = 0;

    const cardBadgeMap = new Map<string, string>();
    let badgeSeq = 0;
    for (const item of layoutSpec.elements) {
      const itemKind = (item.kind || "CARD").toUpperCase();
      if (itemKind === "CARD" && item.badge && item.badge.trim()) {
        badgeSeq += 1;
        const rawBadge = item.badge.trim();
        cardBadgeMap.set(
          item.id,
          /^\d{1,2}$/.test(rawBadge) ? String(Number(rawBadge)) : String(badgeSeq),
        );
      }
    }

    const cardMetrics: CardMetrics[] = [];
    for (const item of layoutSpec.elements) {
      const itemKind = (item.kind || "CARD").toUpperCase();
      if (itemKind === "CARD") {
        const elBoxW = (item.w / 100) * bodyBoxW;
        const elBoxH = (item.h / 100) * bodyBoxH;
        const hasBadge = Boolean(item.badge && item.badge.trim());
        const isNarrowCard = item.w < 26;
        const rawFonts = fitCardTypography(
          elBoxW,
          elBoxH,
          hasBadge,
          isNarrowCard,
          item.heading || "",
          item.body || "",
          item.footer || "",
          bodyScale,
        );
        cardMetrics.push({ id: item.id, boxH: elBoxH, fonts: rawFonts });
      }
    }
    const harmonizedCards = harmonizeCardTypography(cardMetrics);
    const referenceBodyPt = resolveReferenceBodyPt(harmonizedCards.values(), bodyScale);

    return (
      <div data-testid="scene-graph-canvas" className="relative h-full w-full">
        {layoutSpec.elements.map((el) => {
          const kind = (el.kind || "CARD").toUpperCase();
          const posStyle: React.CSSProperties = {
            left: `${el.x}%`,
            top: `${el.y}%`,
            width: `${el.w}%`,
            height: `${el.h}%`,
          };

          if (kind === "ARROW") {
            const dir = (el.direction || "RIGHT").toUpperCase();
            const arrowColor = el.accent || effectiveAccent;
            return (
              <div
                key={el.id}
                style={posStyle}
                className="pointer-events-none absolute flex items-center justify-center"
              >
                {dir === "DOWN" ? (
                  <ArrowDown className="h-4 w-4" style={{ color: arrowColor }} />
                ) : dir === "LEFT" ? (
                  <ArrowLeft className="h-4 w-4" style={{ color: arrowColor }} />
                ) : dir === "UP" ? (
                  <ArrowUp className="h-4 w-4" style={{ color: arrowColor }} />
                ) : (
                  <ArrowRight className="h-4 w-4" style={{ color: arrowColor }} />
                )}
              </div>
            );
          }

          const theme = CARD_THEMES[colorIdx % CARD_THEMES.length];
          if (kind === "CARD" || kind === "STAT_TILE") {
            colorIdx++;
          }

          if (kind === "CALLOUT") {
            const elBoxW = (el.w / 100) * bodyBoxW;
            const elBoxH = (el.h / 100) * bodyBoxH;
            const isNarrowCallout = el.w < 58 || elBoxW < 340;
            const calloutFonts = fitCalloutTypography(
              elBoxW,
              elBoxH,
              el.heading || "",
              el.body || "",
              bodyScale,
              referenceBodyPt,
            );
            const calloutBodySize = Math.max(9.5, Math.round(calloutFonts.bodyPt * canvasScale));
            return (
              <div
                key={el.id}
                data-testid={`scene-el-${el.id}`}
                style={{
                  ...posStyle,
                  backgroundColor: el.fill || "#EFF6FF",
                  borderColor: el.border || "#BFDBFE",
                  fontFamily: effectiveFont,
                }}
                className="absolute flex items-center gap-2 overflow-hidden rounded-lg border px-2.5 py-1"
              >
                <span
                  className="h-[70%] w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: el.accent || "#2563EB" }}
                />
                <div
                  className={cn(
                    "flex min-w-0 flex-1",
                    isNarrowCallout
                      ? "flex-col justify-center gap-0.5"
                      : "flex-wrap items-baseline gap-x-1.5 gap-y-0.5",
                  )}
                >
                  {el.heading !== null && el.heading !== undefined ? (
                    <div className={isNarrowCallout ? "w-full min-w-0" : "min-w-0 max-w-[40%] shrink-0"}>
                      <AutoWrapTextarea
                        ariaLabel={`Scene element ${el.id} heading`}
                        value={el.heading || ""}
                        onChange={(val) =>
                          updateLayoutElement(el.id, (prev) => ({ ...prev, heading: val }))
                        }
                        className="font-bold leading-snug text-slate-900"
                        style={{ fontSize: `${calloutBodySize}px` }}
                      />
                    </div>
                  ) : null}
                  <div className={isNarrowCallout ? "w-full min-w-0" : "min-w-0 flex-1"}>
                    <AutoWrapTextarea
                      ariaLabel={`Scene element ${el.id} body`}
                      value={el.body || ""}
                      onChange={(val) =>
                        updateLayoutElement(el.id, (prev) => ({ ...prev, body: val }))
                      }
                      className="font-medium leading-snug text-blue-900"
                      style={{ fontSize: `${calloutBodySize}px` }}
                    />
                  </div>
                </div>
              </div>
            );
          }

          if (kind === "STAT_TILE") {
            const elBoxW = (el.w / 100) * bodyBoxW;
            const elBoxH = (el.h / 100) * bodyBoxH;
            const statFonts = fitStatTileTypography(
              elBoxW,
              elBoxH,
              el.metric || "",
              el.heading || "",
              el.body || "",
              bodyScale,
            );
            const statMetricSize = Math.max(11, Math.round(statFonts.metricPt * canvasScale));
            const statHeadSize = Math.max(9, Math.round(statFonts.headingPt * canvasScale));
            const statBodySize = Math.max(8.5, Math.round(statFonts.bodyPt * canvasScale));
            return (
              <div
                key={el.id}
                data-testid={`scene-el-${el.id}`}
                style={{
                  ...posStyle,
                  backgroundColor: el.fill || theme.bg,
                  borderColor: el.border || theme.border,
                }}
                className="absolute flex flex-col items-center justify-center gap-0.5 overflow-hidden rounded-lg border px-1.5 py-1 text-center"
              >
                <AutoWrapTextarea
                  ariaLabel={`Scene stat ${el.id} metric`}
                  value={el.metric || ""}
                  onChange={(val) =>
                    updateLayoutElement(el.id, (prev) => ({ ...prev, metric: val }))
                  }
                  className="text-center font-extrabold leading-tight"
                  style={{
                    color: el.accent || theme.badge,
                    fontSize: `${statMetricSize}px`,
                  }}
                />
                <AutoWrapTextarea
                  ariaLabel={`Scene element ${el.id} heading`}
                  value={el.heading || ""}
                  onChange={(val) =>
                    updateLayoutElement(el.id, (prev) => ({ ...prev, heading: val }))
                  }
                  className="text-center font-bold leading-tight text-slate-900"
                  style={{ fontSize: `${statHeadSize}px` }}
                />
                {el.body !== null && el.body !== undefined ? (
                  <AutoWrapTextarea
                    ariaLabel={`Scene element ${el.id} body`}
                    value={el.body || ""}
                    onChange={(val) =>
                      updateLayoutElement(el.id, (prev) => ({ ...prev, body: val }))
                    }
                    className="text-center leading-tight text-slate-600"
                    style={{ fontSize: `${statBodySize}px` }}
                  />
                ) : null}
              </div>
            );
          }

          if (kind === "TABLE") {
            const headers = el.headers ?? [];
            const rows = el.rows ?? [];
            const elBoxW = (el.w / 100) * bodyBoxW;
            const elBoxH = (el.h / 100) * bodyBoxH;
            const colPcts = computeTableColumnPcts(headers, rows);
            const tableFonts = fitTableTypography(elBoxW, elBoxH, headers, rows, bodyScale);
            const tableHeadSize = Math.max(8.5, Math.round(tableFonts.headerPt * canvasScale));
            const tableCellSize = Math.max(8, Math.round(tableFonts.cellPt * canvasScale));
            return (
              <SceneGraphTableBox
                key={el.id}
                el={el}
                posStyle={posStyle}
                colPcts={colPcts}
                baseHeaderPx={tableHeadSize}
                baseCellPx={tableCellSize}
                onUpdateElement={updateLayoutElement}
              />
            );
          }

          if (kind === "CODE_BLOCK" || kind === "VISUAL_SLOT") {
            const slotPngUrl = slotVisualUrls[el.id] ?? slideVisualUrl;
            const isEditingRawCode = Boolean(editingCodeSlotIds[el.id]);
            return (
              <div
                key={el.id}
                data-testid={`scene-el-${el.id}`}
                style={posStyle}
                className="group absolute flex flex-col overflow-hidden rounded-lg"
              >
                {kind === "CODE_BLOCK" ? (
                  <button
                    type="button"
                    onClick={() =>
                      setEditingCodeSlotIds((prev) => ({ ...prev, [el.id]: !prev[el.id] }))
                    }
                    className="absolute top-1.5 right-1.5 z-20 inline-flex items-center gap-1 rounded bg-slate-800/85 px-1.5 py-0.5 text-[10px] text-slate-200 opacity-0 transition-opacity group-hover:opacity-100"
                  >
                    <Code2 className="h-3 w-3" />
                    {isEditingRawCode ? "Preview" : "Edit Code"}
                  </button>
                ) : null}

                {kind === "CODE_BLOCK" && (isEditingRawCode || !slotPngUrl) ? (
                  <div className="flex h-full w-full flex-col rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-100">
                    <div
                      className="mb-1 flex items-center justify-between text-slate-300"
                      style={{ fontSize: `${Math.max(10.5, Math.round(12.5 * canvasScale))}px` }}
                    >
                      <span>{el.heading || "code-example.ts"}</span>
                    </div>
                    <textarea
                      aria-label={`Code block ${el.id}`}
                      value={el.code || ""}
                      onChange={(e) =>
                        updateLayoutElement(el.id, (prev) => ({ ...prev, code: e.target.value }))
                      }
                      className="min-h-0 flex-1 resize-none bg-transparent font-mono leading-snug text-emerald-300 outline-none"
                      style={{ fontSize: `${Math.max(11.5, Math.round(14 * canvasScale))}px` }}
                    />
                  </div>
                ) : slotPngUrl ? (
                  <img
                    src={slotPngUrl}
                    alt={el.visualPrompt || el.heading || `Visual ${el.id}`}
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50/80 p-2 text-center text-[11px] text-slate-500">
                    {el.visualTitle || el.heading || "AI Visual Slot"}
                  </div>
                )}
              </div>
            );
          }

          // Default: CARD
          const hasBadge = Boolean(el.badge && el.badge.trim());
          const isNarrowCard = el.w < 26;
          const elBoxW = (el.w / 100) * bodyBoxW;
          const elBoxH = (el.h / 100) * bodyBoxH;
          const cardFonts =
            harmonizedCards.get(el.id) ??
            fitCardTypography(
              elBoxW,
              elBoxH,
              hasBadge,
              isNarrowCard,
              el.heading || "",
              el.body || "",
              el.footer || "",
              bodyScale,
            );
          const cardHeadSize = Math.max(11, Math.round(cardFonts.headingPt * canvasScale));
          const cardBodySize = Math.max(10.5, Math.round(cardFonts.bodyPt * canvasScale));
          const cardFooterSize = cardBodySize;
          const badgeDim = Math.round((isNarrowCard ? 19 : 22) * canvasScale);
          const badgeFont = Math.max(10, Math.round(cardFonts.badgePt * canvasScale));
          return (
            <div
              key={el.id}
              data-testid={`scene-el-${el.id}`}
              style={{
                ...posStyle,
                backgroundColor: el.fill || theme.bg,
                borderColor: el.border || theme.border,
              }}
              className={cn(
                "absolute flex overflow-hidden rounded-lg border",
                isNarrowCard ? "flex-col gap-1 p-1.5" : "items-start gap-2 p-2",
              )}
            >
              {hasBadge ? (
                <span
                  className="mt-0.5 flex shrink-0 items-center justify-center overflow-hidden rounded-full font-bold leading-none text-white"
                  style={{
                    backgroundColor: el.accent || theme.badge,
                    width: `${badgeDim}px`,
                    height: `${badgeDim}px`,
                    fontSize: `${badgeFont}px`,
                  }}
                >
                  {cardBadgeMap.get(el.id) ?? el.badge}
                </span>
              ) : null}
              <div className="flex min-w-0 flex-1 flex-col gap-0.5 overflow-y-auto">
                {el.heading !== null && el.heading !== undefined ? (
                  <AutoWrapTextarea
                    ariaLabel={`Scene element ${el.id} heading`}
                    value={el.heading || ""}
                    onChange={(val) =>
                      updateLayoutElement(el.id, (prev) => ({ ...prev, heading: val }))
                    }
                    className="font-bold leading-tight"
                    style={{
                      color: el.accent || theme.heading,
                      fontSize: `${cardHeadSize}px`,
                    }}
                  />
                ) : null}
                {el.body !== null && el.body !== undefined ? (
                  <AutoWrapTextarea
                    ariaLabel={`Scene element ${el.id} body`}
                    value={el.body || ""}
                    onChange={(val) =>
                      updateLayoutElement(el.id, (prev) => ({ ...prev, body: val }))
                    }
                    className="leading-snug text-slate-700"
                    style={{ fontSize: `${cardBodySize}px` }}
                  />
                ) : null}
                {el.footer ? (
                  <AutoWrapTextarea
                    ariaLabel={`Scene element ${el.id} footer`}
                    value={el.footer}
                    onChange={(val) =>
                      updateLayoutElement(el.id, (prev) => ({ ...prev, footer: val }))
                    }
                    className="font-semibold leading-tight"
                    style={{
                      color: el.accent || theme.heading,
                      fontSize: `${cardFooterSize}px`,
                    }}
                  />
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="space-y-3" aria-label="Loading slide review">
        <Skeleton className="h-10 w-full rounded-md" />
        <Skeleton className="aspect-video w-full rounded-lg" />
      </div>
    );
  }

  if (isError || !review) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-8 text-center">
        <p className="text-sm text-destructive">Failed to load deck review data.</p>
        <Button type="button" size="sm" variant="outline" onClick={() => void refetch()}>
          <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
          Retry
        </Button>
      </div>
    );
  }

  const badgeMeta = REVIEW_STATUS_BADGE[review.reviewStatus];

  const indexedBullets = bullets.map((value, originalIdx) => ({ value, originalIdx }));
  const rawBodyBoxes = activeLayout?.bodyBoxes ?? [];
  const tallBodyBoxes =
    rawBodyBoxes.length > 1
      ? rawBodyBoxes
        .filter((b) => b.heightPct >= 22)
        .sort((a, b) => a.xPct - b.xPct)
      : rawBodyBoxes;
  const bodyBoxes = tallBodyBoxes.length > 0 ? tallBodyBoxes : rawBodyBoxes;
  const hasTwoBodyBoxes = bodyBoxes.length >= 2;
  const splitMid = Math.ceil(indexedBullets.length / 2);

  const rawBodyUnion =
    !isCoverOnlyLayout && bodyBoxes.length > 0
      ? (unionPlaceholderBoxes(bodyBoxes) ?? bodyBoxes[0])
      : null;

  let effectiveTitleBox: PlaceholderBox | null = activeLayout?.titleBox ?? null;
  if (effectiveTitleBox && rawBodyUnion && boxesOverlap(effectiveTitleBox, rawBodyUnion)) {
    const headerTop = 5.5;
    const headerHeight = Math.max(10.5, Math.min(13.0, rawBodyUnion.yPct - headerTop - 1.5));
    const headerX = Math.max(7.0, Math.min(effectiveTitleBox.xPct, rawBodyUnion.xPct));
    const headerWidth = Math.min(
      94.0 - headerX,
      Math.max(effectiveTitleBox.widthPct, rawBodyUnion.widthPct, 66.0),
    );
    effectiveTitleBox = {
      xPct: headerX,
      yPct: headerTop,
      widthPct: headerWidth,
      heightPct: headerHeight,
    };
  }

  let effectiveBodyUnion: PlaceholderBox | null = rawBodyUnion;
  if (effectiveTitleBox && effectiveBodyUnion && boxesOverlap(effectiveTitleBox, effectiveBodyUnion)) {
    const minBodyY = effectiveTitleBox.yPct + effectiveTitleBox.heightPct + 1.5;
    const bottomY = effectiveBodyUnion.yPct + effectiveBodyUnion.heightPct;
    if (minBodyY < bottomY - 10) {
      effectiveBodyUnion = {
        ...effectiveBodyUnion,
        yPct: minBodyY,
        heightPct: bottomY - minBodyY,
      };
    }
  }

  const effectiveSubtitleBox: PlaceholderBox | null =
    activeLayout?.subtitleBox &&
      !(
        effectiveBodyUnion &&
        (useSceneGraphCanvas ||
          useRichCanvas ||
          boxesOverlap(activeLayout.subtitleBox, effectiveBodyUnion))
      )
      ? activeLayout.subtitleBox
      : null;

  return (
    <div className="space-y-4">
      {/* Review status & approval header */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/80 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className={badgeMeta.className}>
            {badgeMeta.label}
          </Badge>
          <span className="text-xs font-medium text-slate-600">
            Deck v{review.activeVersion} • {slides.length} slides
          </span>
          {(() => {
            const templateOptions = availableTemplates.some((t) => t.id === review.template?.id)
              ? availableTemplates
              : review.template
                ? [review.template, ...availableTemplates]
                : availableTemplates;
            if (templateOptions.length === 0 && !review.templateId) {
              return null;
            }
            return (
              <select
                aria-label="Deck template"
                value={review.templateId ?? ""}
                disabled={busy || dirty}
                title={dirty ? "Save or discard unsaved slide edits before switching template" : "Attach or switch deck template"}
                onChange={(e) => {
                  const nextId = e.target.value || null;
                  void updateTemplateMutation
                    .mutateAsync({
                      expectedVersion: review.activeVersion,
                      templateId: nextId,
                      resetSlideLayouts: true,
                    })
                    .then((updated) => {
                      onReviewSynced?.(updated);
                      toast.success(
                        nextId ? "Applied template to deck." : "Switched deck to Default Clean Theme.",
                      );
                    })
                    .catch((error) => {
                      toast.error(extractApiError(error, "Failed to update deck template."));
                    });
                }}
                className="h-7 max-w-[220px] rounded border border-slate-200 bg-white px-2 text-xs text-slate-700"
              >
                <option value="">Default Clean Theme</option>
                {templateOptions.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    Template: {tpl.name}
                  </option>
                ))}
              </select>
            );
          })()}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Input
            value={reviewNote}
            onChange={(e) => setReviewNote(e.target.value)}
            placeholder="Review note (optional)..."
            aria-label="Deck review note"
            className="h-7 w-44 bg-white text-xs"
          />
          {review.reviewStatus !== "IN_REVIEW" && review.reviewStatus !== "APPROVED" ? (
            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={busy}
              onClick={() => void handleReviewStatus("IN_REVIEW")}
            >
              Submit Review
            </Button>
          ) : null}
          {review.reviewStatus !== "APPROVED" ? (
            <Button
              type="button"
              size="xs"
              disabled={busy || dirty}
              title={dirty ? "Save slide edits before approving" : "Approve deck for export"}
              onClick={() => void handleReviewStatus("APPROVED")}
              className="bg-emerald-600 text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Approve Deck
            </Button>
          ) : (
            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={busy}
              onClick={() => void handleReviewStatus("CHANGES_REQUESTED")}
            >
              Request Changes
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-[180px_minmax(0,1fr)] md:items-start">
        {/* PowerPoint-style Vertical Slide Rail */}
        <aside
          aria-label="Slide thumbnails"
          className="rounded-lg border border-slate-200 bg-slate-50/70 p-2 md:sticky md:top-20"
        >
          <div className="mb-2 space-y-1.5 px-1">
            <div className="flex items-center justify-between gap-1">
              <span className="whitespace-nowrap text-xs font-semibold text-slate-700">
                Slides ({slides.length})
              </span>
              <Button
                type="button"
                size="xs"
                variant="outline"
                disabled={busy}
                onClick={() => void handleAddSlide({ insertAtIndex: activeIndex + 1 })}
              >
                <Plus className="h-3.5 w-3.5" />
                Add Slide
              </Button>
            </div>
            {slides.length > 0 ? (
              <div className="flex items-center justify-between gap-1 border-t border-slate-200/80 pt-1.5">
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  disabled={busy}
                  className="h-5 px-1.5 text-[11px] text-slate-600 hover:text-slate-900"
                  onClick={() => {
                    if (selectedSlideIds.length === slides.length) {
                      setSelectedSlideIds([]);
                    } else {
                      setSelectedSlideIds(slides.map((s) => s.id));
                      setSelectionAnchorId(slides[0]?.id ?? null);
                    }
                  }}
                >
                  {selectedSlideIds.length === slides.length ? "Clear" : "Select All"}
                </Button>
                <span className="text-[10px] text-slate-400">
                  {selectedSlideIds.length > 0 ? `${selectedSlideIds.length} selected` : "Ctrl+A"}
                </span>
              </div>
            ) : null}
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1 md:max-h-[calc(100vh-11rem)] md:flex-col md:gap-1 md:overflow-x-hidden md:overflow-y-auto md:pr-1">
            {slides.map((slide, idx) => {
              const isSelected = activeSlide?.id === slide.id;
              const isMultiSelected = selectedSlideIdSet.has(slide.id);
              return (
                <Fragment key={slide.id}>
                  <div
                    ref={(el) => {
                      slideThumbRefs.current[slide.id] = el;
                    }}
                    className={cn(
                      "group flex min-w-[160px] shrink-0 flex-col rounded-md border p-1.5 transition-colors md:w-full md:min-w-0",
                      isMultiSelected
                        ? "border-indigo-500 bg-indigo-50/70 ring-2 ring-indigo-500/30"
                        : isSelected
                          ? "border-blue-600 bg-blue-50/50 ring-2 ring-blue-600/20"
                          : "border-slate-200 bg-white hover:bg-slate-50",
                    )}
                  >
                    <div className="flex w-full items-start gap-1.5">
                      <div className="flex shrink-0 flex-col items-center gap-1 pt-0.5">
                        <input
                          type="checkbox"
                          aria-label={`Select slide ${idx + 1}`}
                          checked={isMultiSelected}
                          disabled={busy}
                          onChange={(e) =>
                            handleToggleSlideCheckbox(
                              slide.id,
                              (e.nativeEvent as MouseEvent).shiftKey,
                            )
                          }
                          className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span
                          className={cn(
                            "w-4 text-center text-[11px] font-semibold",
                            isSelected ? "text-blue-700" : "text-slate-400",
                          )}
                        >
                          {idx + 1}
                        </span>
                      </div>
                      <button
                        type="button"
                        aria-current={isSelected ? "true" : undefined}
                        onClick={(e) => handleThumbnailClick(slide.id, e)}
                        className="flex min-w-0 flex-1 items-start text-left"
                      >
                        <div className="relative min-w-0 flex-1 overflow-hidden rounded border border-slate-200/80 bg-white">
                          {(() => {
                            const thumbLayout = resolveActiveLayout(
                              templateLayouts,
                              slide.layoutKey ?? "",
                              idx === 0,
                            );
                            const thumbBgUrl = thumbLayout
                              ? galleryPreviewUrls[thumbLayout.key]
                              : undefined;
                            return thumbBgUrl ? (
                              <img
                                src={thumbBgUrl}
                                alt=""
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
                              />
                            ) : null;
                          })()}
                          <div
                            className="relative z-10 h-1 w-full"
                            style={{ backgroundColor: effectiveAccent }}
                          />
                          <div
                            className={cn(
                              "relative z-10 p-1.5",
                              isTallPortraitDeck
                                ? "mx-auto aspect-[9/16] max-w-[68px]"
                                : isPortraitDeck
                                  ? "mx-auto aspect-[4/5] max-w-[82px]"
                                  : "aspect-video",
                            )}
                          >
                            <div className="flex items-center justify-between gap-1">
                              {slide.layoutKey ? (
                                <span className="truncate text-[9px] font-medium text-slate-400">
                                  {slide.layoutKey}
                                </span>
                              ) : (
                                <span className="text-[9px] text-slate-400">
                                  Slide {idx + 1}
                                </span>
                              )}
                              {getVisualModeShortLabel(slide.visualMode) ? (
                                <span className="shrink-0 rounded bg-blue-100 px-1 text-[8px] font-semibold text-blue-800">
                                  {getVisualModeShortLabel(slide.visualMode)}
                                </span>
                              ) : null}
                            </div>
                            <p className="mt-0.5 line-clamp-2 text-[11px] font-semibold leading-tight text-slate-900">
                              {slide.title}
                            </p>
                          </div>
                        </div>
                      </button>
                    </div>

                    <div
                      className={cn(
                        "mt-1.5 flex items-center justify-between border-t border-slate-100 pt-1 transition-opacity",
                        isSelected ? "opacity-100" : "opacity-60 group-hover:opacity-100",
                      )}
                    >
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          aria-label={`Move slide ${idx + 1} up`}
                          disabled={busy || idx === 0}
                          onClick={() => void handleMoveSlide(idx, -1)}
                          className="rounded p-0.5 text-slate-500 hover:bg-slate-200/70 disabled:opacity-30"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move slide ${idx + 1} down`}
                          disabled={busy || idx === slides.length - 1}
                          onClick={() => void handleMoveSlide(idx, 1)}
                          className="rounded p-0.5 text-slate-500 hover:bg-slate-200/70 disabled:opacity-30"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                      </div>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          aria-label={`Duplicate slide ${idx + 1}`}
                          disabled={busy}
                          onClick={() =>
                            void handleAddSlide({
                              duplicateFromId: slide.id,
                              insertAtIndex: idx + 1,
                            })
                          }
                          className="rounded p-0.5 text-slate-500 hover:bg-slate-200/70"
                        >
                          <Copy className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete slide ${idx + 1}`}
                          disabled={busy || slides.length <= 1}
                          onClick={() => void handleDeleteSlide(slide.id)}
                          className="rounded p-0.5 text-slate-500 hover:bg-rose-100 hover:text-rose-700 disabled:opacity-30"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="group/insert relative hidden h-3 shrink-0 items-center justify-center md:flex">
                    <div className="pointer-events-none h-0.5 w-full rounded-full bg-blue-500 opacity-0 transition-opacity group-hover/insert:opacity-100 group-focus-within/insert:opacity-100" />
                    <button
                      type="button"
                      disabled={busy}
                      title={
                        idx < slides.length - 1
                          ? `Add slide between Slide ${idx + 1} and ${idx + 2}`
                          : `Add slide after Slide ${idx + 1}`
                      }
                      aria-label={
                        idx < slides.length - 1
                          ? `Insert slide between ${idx + 1} and ${idx + 2}`
                          : `Insert slide after ${idx + 1}`
                      }
                      onClick={() => void handleAddSlide({ insertAtIndex: idx + 1 })}
                      className="absolute inline-flex h-5 w-5 items-center justify-center rounded-full border border-blue-600 bg-blue-600 text-white opacity-0 shadow-xs transition-all hover:scale-110 hover:bg-blue-700 focus-visible:opacity-100 group-hover/insert:opacity-100 disabled:opacity-0"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                </Fragment>
              );
            })}
          </div>
        </aside>

        <div className="min-w-0 space-y-4">
          {selectedSlideIds.length > 0 ? (
            <div
              role="region"
              aria-label="Bulk edit selected slides"
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-200 bg-indigo-50/70 px-3 py-2"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-indigo-900">
                  {selectedSlideIds.length} slides selected
                </span>
                {templateLayouts.length > 0 ? (
                  <>
                    <select
                      aria-label="Bulk slide layout"
                      value={bulkLayoutKey}
                      disabled={busy}
                      onChange={(e) => setBulkLayoutKey(e.target.value)}
                      className="h-7 rounded border border-indigo-200 bg-white px-2 text-xs text-slate-800"
                    >
                      <option value="">Layout: Keep</option>
                      <option value="__AUTO__">Auto Layout</option>
                      {templateLayouts.map((layout) => (
                        <option key={layout.key} value={layout.key}>
                          {layout.name} ({layout.key}
                          {layout.visualHint ? ` • ${layout.visualHint}` : ""})
                        </option>
                      ))}
                    </select>
                    <Button
                      type="button"
                      size="xs"
                      variant={bgGalleryOpen && bgGalleryTargetMode === "bulk" ? "default" : "outline"}
                      disabled={busy}
                      onClick={() => {
                        setBgGalleryTargetMode("bulk");
                        setBgGalleryOpen(true);
                      }}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Pick Background
                    </Button>
                  </>
                ) : null}
                <select
                  aria-label="Bulk visual style"
                  value={bulkVisualMode}
                  disabled={busy}
                  onChange={(e) => setBulkVisualMode(e.target.value)}
                  className="h-7 rounded border border-indigo-200 bg-white px-2 text-xs text-slate-800"
                >
                  <option value="">Style: Keep</option>
                  {VISUAL_MODE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      Style: {opt.label}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Bulk font family"
                  value={bulkFontFamily}
                  disabled={busy}
                  onChange={(e) => setBulkFontFamily(e.target.value)}
                  className="h-7 rounded border border-indigo-200 bg-white px-2 text-xs text-slate-800"
                >
                  <option value="">Font: Keep</option>
                  <option value="DejaVu Sans">DejaVu Sans</option>
                  <option value="Arial">Arial</option>
                  <option value="Inter">Inter</option>
                  <option value="Roboto">Roboto</option>
                  <option value="Segoe UI">Segoe UI</option>
                </select>
                <input
                  type="number"
                  aria-label="Bulk title font size"
                  placeholder="Title px"
                  min={14}
                  max={60}
                  value={bulkTitleSize}
                  disabled={busy}
                  onChange={(e) => setBulkTitleSize(e.target.value)}
                  className="h-7 w-20 rounded border border-indigo-200 bg-white px-2 text-xs text-slate-800"
                />
                <input
                  type="number"
                  aria-label="Bulk body font size"
                  placeholder="Body px"
                  min={10}
                  max={36}
                  value={bulkBodySize}
                  disabled={busy}
                  onChange={(e) => setBulkBodySize(e.target.value)}
                  className="h-7 w-20 rounded border border-indigo-200 bg-white px-2 text-xs text-slate-800"
                />
                <Button
                  type="button"
                  size="xs"
                  variant="default"
                  disabled={busy}
                  onClick={() => void handleBulkApply()}
                >
                  Apply to Selected
                </Button>
                <div className="inline-flex items-center rounded border border-indigo-200 bg-white">
                  {(["LEFT", "CENTER", "RIGHT"] as const).map((align) => (
                    <button
                      key={align}
                      type="button"
                      aria-label={`Bulk align ${align.toLowerCase()}`}
                      disabled={busy}
                      onClick={() => void handleBulkAlign(align)}
                      className="px-1.5 py-1 text-slate-600 hover:bg-indigo-50"
                    >
                      {align === "LEFT" ? (
                        <AlignLeft className="h-3.5 w-3.5" />
                      ) : align === "CENTER" ? (
                        <AlignCenter className="h-3.5 w-3.5" />
                      ) : (
                        <AlignRight className="h-3.5 w-3.5" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  disabled={busy}
                  onClick={() => void handleBulkResetStyle()}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Style
                </Button>
                <Button
                  type="button"
                  size="xs"
                  variant="destructive"
                  disabled={busy || selectedSlideIds.length >= slides.length}
                  title={
                    selectedSlideIds.length >= slides.length
                      ? "At least 1 slide must remain in the deck"
                      : "Delete selected slides"
                  }
                  onClick={() => void handleBulkDelete()}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Selected
                </Button>
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => setSelectedSlideIds([])}
                >
                  Clear
                </Button>
              </div>
            </div>
          ) : null}

          {activeSlide ? (
            <>
              {/* Direct-edit formatting toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
                <div className="flex flex-wrap items-center gap-2">
                  {templateLayouts.length > 0 ? (
                    <div className="relative flex items-center gap-1.5">
                      <select
                        aria-label="Slide layout"
                        value={layoutKey}
                        disabled={busy}
                        onChange={(e) => {
                          setLayoutKey(e.target.value);
                          setDirty(true);
                        }}
                        className="h-7 rounded border border-slate-200 bg-white px-2 text-xs text-slate-800"
                      >
                        <option value="">Auto Layout</option>
                        {templateLayouts.map((layout) => (
                          <option key={layout.key} value={layout.key}>
                            {layout.name} ({layout.key}
                            {layout.recommendedRole && layout.recommendedRole !== "OTHER"
                              ? ` • ${layout.recommendedRole}`
                              : ""}
                            {layout.visualHint ? ` • ${layout.visualHint}` : ""}
                            )
                          </option>
                        ))}
                      </select>
                      <Button
                        type="button"
                        size="xs"
                        variant={bgGalleryOpen && bgGalleryTargetMode === "single" ? "default" : "outline"}
                        disabled={busy}
                        onClick={() => {
                          if (bgGalleryOpen && bgGalleryTargetMode === "single") {
                            setBgGalleryOpen(false);
                          } else {
                            setBgGalleryTargetMode("single");
                            setBgGalleryOpen(true);
                          }
                        }}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Backgrounds ({templateLayouts.length})
                      </Button>
                    </div>
                  ) : null}

                  {activeIndex > 0 ? (
                    <select
                      aria-label="Slide visual style"
                      value={useSceneGraphCanvas ? "" : (visualMode || effectiveVisualMode)}
                      disabled={busy}
                      onChange={(e) => {
                        const nextVal = e.target.value;
                        if (nextVal === "") {
                          setSceneGraphOverridden(false);
                          setVisualMode("");
                        } else {
                          if (hasSceneGraph) {
                            setSceneGraphOverridden(true);
                          }
                          setVisualMode(nextVal as SlideVisualMode);
                        }
                        setDirty(true);
                      }}
                      className="h-7 rounded border border-blue-200 bg-blue-50/50 px-2 text-xs font-medium text-blue-900"
                    >
                      {hasSceneGraph ? (
                        <option value="">AI Free-Form Layout</option>
                      ) : null}
                      {VISUAL_MODE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          Style: {opt.label}
                        </option>
                      ))}
                    </select>
                  ) : null}

                  <select
                    aria-label="Slide font family"
                    value={style.fontFamily ?? ""}
                    disabled={busy}
                    onChange={(e) =>
                      updateStyleField("fontFamily", e.target.value || undefined)
                    }
                    className="h-7 rounded border border-slate-200 bg-white px-2 text-xs text-slate-700"
                  >
                    <option value="">Font: Template</option>
                    <option value="DejaVu Sans">DejaVu Sans</option>
                    <option value="Arial">Arial</option>
                    <option value="Inter">Inter</option>
                    <option value="Roboto">Roboto</option>
                    <option value="Segoe UI">Segoe UI</option>
                  </select>

                  <div className="inline-flex items-center rounded border border-slate-200">
                    {(["LEFT", "CENTER", "RIGHT"] as const).map((align) => (
                      <button
                        key={align}
                        type="button"
                        aria-label={`Align ${align.toLowerCase()}`}
                        onClick={() => updateStyleField("textAlign", align)}
                        className={cn(
                          "px-1.5 py-1 text-slate-600 hover:bg-slate-100",
                          effectiveAlign === align && "bg-blue-50 text-blue-700",
                        )}
                      >
                        {align === "LEFT" ? (
                          <AlignLeft className="h-3.5 w-3.5" />
                        ) : align === "CENTER" ? (
                          <AlignCenter className="h-3.5 w-3.5" />
                        ) : (
                          <AlignRight className="h-3.5 w-3.5" />
                        )}
                      </button>
                    ))}
                  </div>

                  <label className="inline-flex items-center gap-1 text-[11px] text-slate-600">
                    BG
                    <input
                      type="color"
                      aria-label="Slide background color"
                      value={effectiveBg}
                      onChange={(e) => updateStyleField("backgroundColor", e.target.value)}
                      className="h-6 w-6 cursor-pointer rounded border border-slate-200 p-0.5"
                    />
                  </label>

                  <label className="inline-flex items-center gap-1 text-[11px] text-slate-600">
                    Title
                    <input
                      type="color"
                      aria-label="Slide title color"
                      value={effectiveTitleColor}
                      onChange={(e) => updateStyleField("titleColor", e.target.value)}
                      className="h-6 w-6 cursor-pointer rounded border border-slate-200 p-0.5"
                    />
                  </label>

                  <label className="inline-flex items-center gap-1 text-[11px] text-slate-600">
                    Body
                    <input
                      type="color"
                      aria-label="Slide body color"
                      value={effectiveBodyColor}
                      onChange={(e) => updateStyleField("bodyColor", e.target.value)}
                      className="h-6 w-6 cursor-pointer rounded border border-slate-200 p-0.5"
                    />
                  </label>

                  <label className="inline-flex items-center gap-1 text-[11px] text-slate-600">
                    Title px
                    <input
                      type="number"
                      min={14}
                      max={54}
                      aria-label="Title font size"
                      value={effectiveTitleSize}
                      onChange={(e) => updateStyleField("titleFontSize", Number(e.target.value))}
                      className="h-7 w-14 rounded border border-slate-200 px-1.5 text-xs"
                    />
                  </label>

                  <label className="inline-flex items-center gap-1 text-[11px] text-slate-600">
                    Body px
                    <input
                      type="number"
                      min={12}
                      max={32}
                      aria-label="Body font size"
                      value={effectiveBodySize}
                      onChange={(e) => updateStyleField("bodyFontSize", Number(e.target.value))}
                      className="h-7 w-14 rounded border border-slate-200 px-1.5 text-xs"
                    />
                  </label>

                  {Object.keys(style).length > 0 ? (
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      className="h-7 px-2 text-xs text-slate-500"
                      onClick={() => {
                        setStyle({});
                        setDirty(true);
                      }}
                    >
                      <RotateCcw className="h-3 w-3" />
                      Reset
                    </Button>
                  ) : null}
                </div>

                <div className="flex items-center gap-1.5">
                  {activeSlide.imageReady ? (
                    <div className="inline-flex items-center rounded border border-slate-200 bg-slate-50 p-0.5">
                      <button
                        type="button"
                        onClick={() => setCanvasMode("edit")}
                        className={cn(
                          "inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium",
                          canvasMode === "edit"
                            ? "bg-white text-slate-900 shadow-xs"
                            : "text-slate-600 hover:text-slate-900",
                        )}
                      >
                        <Pencil className="h-3 w-3" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setCanvasMode("rendered")}
                        className={cn(
                          "inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium",
                          canvasMode === "rendered"
                            ? "bg-white text-slate-900 shadow-xs"
                            : "text-slate-600 hover:text-slate-900",
                        )}
                      >
                        <Eye className="h-3 w-3" />
                        Rendered PNG
                      </button>
                    </div>
                  ) : null}

                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    disabled={busy}
                    onClick={() => void handleRegenerateVisual()}
                    title="Generate or refresh AI diagram/illustration for this slide"
                  >
                    {regenerateVisualMutation.isPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
                    ) : (
                      <ImagePlus className="h-3.5 w-3.5 text-emerald-600" />
                    )}
                    {slideVisualUrl ? "Refresh Visual" : "Add Visual"}
                  </Button>
                  {slideVisualUrl ? (
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      disabled={busy}
                      onClick={() => void handleDeleteVisual()}
                      title="Remove visual diagram from this slide"
                    >
                      {deleteVisualMutation.isPending ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-rose-600" />
                      ) : (
                        <ImageOff className="h-3.5 w-3.5 text-rose-600" />
                      )}
                      Remove Visual
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    disabled={busy}
                    onClick={() => setShowAiRevise((prev) => !prev)}
                  >
                    <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                    {layoutSpec?.elements?.length ? "AI Revise / Redesign" : "AI Revise"}
                  </Button>
                  <Button
                    type="button"
                    size="xs"
                    disabled={busy || !dirty}
                    onClick={() => void handleSaveSlide()}
                  >
                    {patchMutation.isPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    Save Slide
                  </Button>
                </div>
              </div>

              {showAiRevise ? (
                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50/50 p-3">
                  <Input
                    value={aiInstruction}
                    onChange={(e) => setAiInstruction(e.target.value)}
                    placeholder="Tell AI how to revise or redesign this slide (e.g., bố trí 3 ô KPI + bảng so sánh, hoặc thêm ví dụ code)..."
                    aria-label="AI slide revision instruction"
                    className="min-w-[240px] flex-1 bg-white text-xs"
                  />
                  <Button
                    type="button"
                    size="xs"
                    disabled={busy || !aiInstruction.trim()}
                    onClick={() => void handleAiRegenerateSlide()}
                  >
                    {regenerateMutation.isPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    Apply AI Revision
                  </Button>
                  <Button
                    type="button"
                    size="xs"
                    variant="ghost"
                    onClick={() => setShowAiRevise(false)}
                  >
                    Cancel
                  </Button>
                </div>
              ) : null}

              {/* WYSIWYG Direct-Edit Slide Canvas + Side-by-Side Docked Backgrounds Picker */}
              <div
                className={cn(
                  "grid items-start gap-3",
                  bgGalleryOpen && templateLayouts.length > 0
                    ? "lg:grid-cols-[minmax(0,1fr)_270px] xl:grid-cols-[minmax(0,1fr)_300px]"
                    : "grid-cols-1",
                )}
              >
                <div className="min-w-0">
                  <div
                    ref={canvasRef}
                    data-testid="slide-wysiwyg-canvas"
                    className={cn(
                      "relative flex flex-col justify-between overflow-hidden rounded-lg border border-slate-300 shadow-sm",
                      isTallPortraitDeck
                        ? "mx-auto w-full max-w-[420px] rounded-2xl border-slate-400 shadow-md"
                        : isPortraitDeck
                          ? "mx-auto w-full max-w-[500px] rounded-xl border-slate-400 shadow-md"
                          : "w-full",
                    )}
                    style={{
                      aspectRatio,
                      backgroundColor:
                        layoutBgUrl && !hasExplicitBgOverride ? "transparent" : effectiveBg,
                      fontFamily: effectiveFont,
                    }}
                  >
                    {canvasMode === "rendered" && renderedSlideUrl ? (
                      <img
                        src={renderedSlideUrl}
                        alt={`Rendered slide ${activeIndex + 1}: ${title}`}
                        className="h-full w-full object-contain bg-white"
                      />
                    ) : (
                      <>
                        {/* Real template layout background PNG rasterized from the uploaded .pptx */}
                        {layoutBgUrl && !hasExplicitBgOverride ? (
                          <img
                            src={layoutBgUrl}
                            alt=""
                            aria-hidden="true"
                            data-testid="template-layout-bg-image"
                            className="pointer-events-none absolute inset-0 h-full w-full object-fill select-none"
                          />
                        ) : null}

                        {layoutBgLoading ? (
                          <div className="pointer-events-none absolute right-3 bottom-3 z-20 inline-flex items-center gap-1.5 rounded bg-slate-900/70 px-2 py-1 text-[10px] text-white">
                            <Loader2 className="h-3 w-3 animate-spin" />
                            Rendering template layout...
                          </div>
                        ) : null}

                        {!review.template ? (
                          <div
                            className="h-2 w-full shrink-0"
                            style={{ backgroundColor: effectiveAccent }}
                          />
                        ) : null}

                        {hasTemplateGeometry ? (
                          /* Template-faithful positioned editable placeholders */
                          <div className="relative z-10 h-full w-full">
                            {/* Title placeholder */}
                            {effectiveTitleBox ? (
                              <div
                                className="absolute flex items-center overflow-hidden"
                                style={boxStyle(effectiveTitleBox)}
                              >
                                <AutoWrapTextarea
                                  ariaLabel="Direct slide title"
                                  value={title}
                                  onChange={(val) => {
                                    setTitle(val);
                                    setDirty(true);
                                  }}
                                  placeholder="Click to edit slide title..."
                                  className={cn("font-bold leading-tight", alignClass)}
                                  style={{
                                    color: effectiveTitleColor,
                                    fontSize: `${Math.round(
                                      fitTitleFontSize(
                                        (effectiveTitleBox.widthPct / 100) * virtualPageWidth,
                                        (effectiveTitleBox.heightPct / 100) * virtualPageHeight,
                                        title,
                                        effectiveTitleSize,
                                      ) * canvasScale,
                                    )}px`,
                                  }}
                                />
                              </div>
                            ) : null}

                            {/* Subtitle placeholder (cover / title layouts) */}
                            {effectiveSubtitleBox ? (
                              <div
                                className="absolute flex items-start overflow-hidden"
                                style={boxStyle(effectiveSubtitleBox)}
                              >
                                <AutoWrapTextarea
                                  ariaLabel="Direct slide subtitle"
                                  value={subtitle}
                                  onChange={(val) => {
                                    setSubtitle(val);
                                    setDirty(true);
                                  }}
                                  placeholder="Optional subtitle..."
                                  className={cn("text-sm", alignClass)}
                                  style={{
                                    color: effectiveSubtitleColor,
                                    fontSize: `${Math.round(effectiveSubtitleSize * canvasScale)}px`,
                                  }}
                                />
                              </div>
                            ) : null}

                            {/* Body / Content placeholder(s) */}
                            {!isCoverOnlyLayout && bodyBoxes.length > 0 ? (
                              useSceneGraphCanvas ? (
                                <div
                                  className="absolute overflow-hidden"
                                  style={boxStyle(effectiveBodyUnion ?? bodyBoxes[0])}
                                >
                                  {renderSceneGraphCanvas(effectiveBodyUnion)}
                                </div>
                              ) : useRichCanvas ? (
                                <div
                                  className="absolute overflow-hidden"
                                  style={boxStyle(effectiveBodyUnion ?? bodyBoxes[0])}
                                >
                                  {renderRichCanvasBody()}
                                </div>
                              ) : hasTwoBodyBoxes ? (
                                <>
                                  <div
                                    className="absolute overflow-y-auto pr-1"
                                    style={boxStyle(bodyBoxes[0])}
                                  >
                                    {renderBulletList(indexedBullets.slice(0, splitMid), false)}
                                  </div>
                                  <div
                                    className="absolute overflow-y-auto pr-1"
                                    style={boxStyle(bodyBoxes[1])}
                                  >
                                    {renderBulletList(indexedBullets.slice(splitMid), true)}
                                  </div>
                                </>
                              ) : (
                                <div
                                  className="absolute overflow-y-auto pr-1"
                                  style={boxStyle(bodyBoxes[0])}
                                >
                                  {!activeLayout?.subtitleBox ? (
                                    <AutoWrapTextarea
                                      ariaLabel="Direct slide subtitle"
                                      value={subtitle}
                                      onChange={(val) => {
                                        setSubtitle(val);
                                        setDirty(true);
                                      }}
                                      placeholder="Optional subtitle..."
                                      className={cn("mb-2 text-sm", alignClass)}
                                      style={{
                                        color: effectiveSubtitleColor,
                                        fontSize: `${Math.round(14 * canvasScale)}px`,
                                      }}
                                    />
                                  ) : null}
                                  {renderBulletList(indexedBullets, true)}
                                </div>
                              )
                            ) : null}
                          </div>
                        ) : (
                          /* Default clean theme / fallback flex layout */
                          <div className="relative z-10 flex flex-1 flex-col gap-3 overflow-y-auto p-6 sm:p-8">
                            <div className="flex items-center justify-between text-[11px] opacity-70">
                              <span style={{ color: effectiveSubtitleColor }}>
                                {review.title} • Slide {activeIndex + 1} / {slides.length}
                              </span>
                              {layoutKey ? (
                                <span
                                  className="rounded border px-1.5 py-0.5 font-mono text-[10px]"
                                  style={{
                                    color: effectiveSubtitleColor,
                                    borderColor: effectiveSubtitleColor,
                                  }}
                                >
                                  {layoutKey}
                                </span>
                              ) : null}
                            </div>

                            <AutoWrapTextarea
                              ariaLabel="Direct slide title"
                              value={title}
                              onChange={(val) => {
                                setTitle(val);
                                setDirty(true);
                              }}
                              placeholder="Click to edit slide title..."
                              className={cn("font-bold", alignClass)}
                              style={{
                                color: effectiveTitleColor,
                                fontSize: `${Math.round(Math.min(34, Math.max(18, effectiveTitleSize)) * canvasScale)}px`,
                              }}
                            />

                            <AutoWrapTextarea
                              ariaLabel="Direct slide subtitle"
                              value={subtitle}
                              onChange={(val) => {
                                setSubtitle(val);
                                setDirty(true);
                              }}
                              placeholder="Optional subtitle..."
                              className={cn("text-sm", alignClass)}
                              style={{
                                color: effectiveSubtitleColor,
                                fontSize: `${Math.round(effectiveSubtitleSize * canvasScale)}px`,
                              }}
                            />

                            {useSceneGraphCanvas ? (
                              <div className="min-h-0 flex-1 overflow-hidden">
                                {renderSceneGraphCanvas()}
                              </div>
                            ) : useRichCanvas ? (
                              <div className="min-h-0 flex-1 overflow-hidden">
                                {renderRichCanvasBody()}
                              </div>
                            ) : (
                              <>
                                <div
                                  className={cn(
                                    "mt-1 gap-2",
                                    isTwoColumn ? "grid grid-cols-1 sm:grid-cols-2" : "flex flex-col",
                                  )}
                                >
                                  {indexedBullets.map(({ value, originalIdx }) => (
                                    <div key={originalIdx} className="group flex items-start gap-2">
                                      <span
                                        className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full"
                                        style={{ backgroundColor: effectiveAccent }}
                                      />
                                      <AutoWrapTextarea
                                        ariaLabel={`Slide bullet ${originalIdx + 1}`}
                                        value={value}
                                        onChange={(val) => {
                                          const next = [...bullets];
                                          next[originalIdx] = val;
                                          setBullets(next);
                                          setDirty(true);
                                        }}
                                        className={cn("flex-1", alignClass)}
                                        style={{
                                          color: effectiveBodyColor,
                                          fontSize: `${Math.round(Math.min(22, Math.max(13, effectiveBodySize)) * canvasScale)}px`,
                                        }}
                                      />
                                      {bullets.length > 1 ? (
                                        <button
                                          type="button"
                                          aria-label={`Remove bullet ${originalIdx + 1}`}
                                          onClick={() => {
                                            setBullets((prev) => prev.filter((_, i) => i !== originalIdx));
                                            setDirty(true);
                                          }}
                                          className="mt-1 opacity-0 transition-opacity group-hover:opacity-100"
                                          style={{
                                            color: effectiveSubtitleColor,
                                            fontSize: `${Math.round(effectiveSubtitleSize * canvasScale)}px`,
                                          }}
                                        >
                                          <X className="h-3.5 w-3.5" />
                                        </button>
                                      ) : null}
                                    </div>
                                  ))}
                                </div>

                                <div className="pt-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setBullets((prev) => [...prev, ""]);
                                      setDirty(true);
                                    }}
                                    className="inline-flex items-center gap-1 rounded border border-dashed px-2 py-0.5 text-xs opacity-75 hover:opacity-100"
                                    style={{
                                      color: effectiveBodyColor,
                                      borderColor: effectiveSubtitleColor,
                                    }}
                                  >
                                    <Plus className="h-3 w-3" />
                                    Add bullet
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {bgGalleryOpen && templateLayouts.length > 0 ? (
                  <div
                    role="region"
                    aria-label="Template backgrounds gallery"
                    className="flex max-h-[760px] flex-col rounded-lg border border-blue-200 bg-slate-50 p-2.5 lg:sticky lg:top-20"
                  >
                    <div className="mb-2 flex items-center justify-between gap-1.5">
                      <span className="text-xs font-semibold text-slate-700">
                        {bgGalleryTargetMode === "bulk" && selectedSlideIds.length > 0
                          ? `Selected (${selectedSlideIds.length})`
                          : `Backgrounds (${templateLayouts.length})`}
                      </span>
                      <div className="flex items-center gap-1">
                        {selectedSlideIds.length > 0 ? (
                          <div className="inline-flex items-center rounded border border-slate-200 bg-white p-0.5 text-[10px]">
                            <button
                              type="button"
                              onClick={() => setBgGalleryTargetMode("single")}
                              className={cn(
                                "rounded px-1.5 py-0.5 font-medium",
                                bgGalleryTargetMode === "single"
                                  ? "bg-blue-600 text-white"
                                  : "text-slate-600 hover:text-slate-900",
                              )}
                            >
                              Slide {activeIndex + 1}
                            </button>
                            <button
                              type="button"
                              onClick={() => setBgGalleryTargetMode("bulk")}
                              className={cn(
                                "rounded px-1.5 py-0.5 font-medium",
                                bgGalleryTargetMode === "bulk"
                                  ? "bg-indigo-600 text-white"
                                  : "text-slate-600 hover:text-slate-900",
                              )}
                            >
                              Selected ({selectedSlideIds.length})
                            </button>
                          </div>
                        ) : null}
                        <Button
                          type="button"
                          size="xs"
                          variant="ghost"
                          className="h-6 px-1.5 text-[11px]"
                          onClick={() => setBgGalleryOpen(false)}
                        >
                          Close
                        </Button>
                      </div>
                    </div>

                    <div className="grid min-h-0 flex-1 grid-cols-2 gap-2 overflow-y-auto pr-1">
                      {templateLayouts.map((layout) => {
                        const isCurrent = (layoutKey || activeLayout?.key) === layout.key;
                        const previewUrl = galleryPreviewUrls[layout.key];
                        const bgTypeLabel = formatBackgroundTypeLabel(layout.backgroundType);
                        return (
                          <button
                            key={layout.key}
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              if (style.backgroundColor) {
                                const nextStyle: SlideStyleConfig = { ...style };
                                delete nextStyle.backgroundColor;
                                setStyle(nextStyle);
                              }
                              setLayoutKey(layout.key);
                              if (bgGalleryTargetMode === "bulk" && selectedSlideIds.length > 0) {
                                setBulkLayoutKey(layout.key);
                              } else {
                                setDirty(true);
                              }
                            }}
                            className={cn(
                              "group flex flex-col overflow-hidden rounded-md border bg-white text-left transition-all hover:border-blue-400 hover:shadow-xs",
                              isCurrent
                                ? "border-blue-600 ring-2 ring-blue-600/25"
                                : "border-slate-200",
                            )}
                          >
                            <div
                              className="relative w-full overflow-hidden border-b border-slate-100"
                              style={{
                                aspectRatio,
                                backgroundColor: palette?.backgroundColor || "#F8FAFC",
                              }}
                            >
                              {previewUrl ? (
                                <img
                                  src={previewUrl}
                                  alt={`${layout.name} background`}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center px-1 text-center text-[10px] font-medium text-slate-400">
                                  {layout.key}
                                </div>
                              )}
                            </div>
                            <div className="space-y-0.5 p-1.5">
                              <p className="truncate text-[10px] font-semibold text-slate-800">
                                {layout.name}
                              </p>
                              {layout.visualHint ? (
                                <p className="truncate text-[9px] text-slate-500">
                                  {layout.visualHint}
                                </p>
                              ) : null}
                              <div className="flex flex-wrap items-center gap-1">
                                {bgTypeLabel ? (
                                  <span className="rounded bg-blue-50 px-1 py-0.2 text-[8px] font-medium text-blue-700">
                                    {bgTypeLabel}
                                  </span>
                                ) : null}
                                {layout.recommendedRole && layout.recommendedRole !== "OTHER" ? (
                                  <span className="rounded bg-slate-100 px-1 py-0.2 text-[8px] font-medium text-slate-600">
                                    {layout.recommendedRole}
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-2 flex flex-col gap-1.5 border-t border-slate-200 pt-2">
                      {bgGalleryTargetMode === "bulk" && selectedSlideIds.length > 0 ? (
                        <Button
                          type="button"
                          size="xs"
                          disabled={busy || !(bulkLayoutKey || layoutKey || activeLayout?.key)}
                          onClick={() => {
                            const targetKey = bulkLayoutKey || layoutKey || activeLayout?.key;
                            if (!targetKey) return;
                            void bulkPatchMutation
                              .mutateAsync({
                                expectedVersion: review.activeVersion,
                                slideIds: selectedSlideIds,
                                layoutKey: targetKey,
                              })
                              .then((updated) => {
                                onReviewSynced?.(updated);
                                setDirty(false);
                                toast.success(
                                  `Applied background to ${selectedSlideIds.length} selected slide(s).`,
                                );
                              })
                              .catch((error) => {
                                toast.error(extractApiError(error, "Failed to apply background to selected slides."));
                              });
                          }}
                        >
                          Apply to Selected ({selectedSlideIds.length})
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          size="xs"
                          disabled={busy || !dirty}
                          onClick={() => void handleSaveSlide()}
                        >
                          {patchMutation.isPending ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Save className="h-3.5 w-3.5" />
                          )}
                          Save Background
                        </Button>
                      )}
                      {slides.length > 1 && (layoutKey || activeLayout?.key) ? (
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          disabled={busy}
                          onClick={() => {
                            const targetKey = layoutKey || activeLayout?.key;
                            const contentIds = slides.slice(1).map((s) => s.id);
                            if (!targetKey || contentIds.length === 0) return;
                            void bulkPatchMutation
                              .mutateAsync({
                                expectedVersion: review.activeVersion,
                                slideIds: contentIds,
                                layoutKey: targetKey,
                              })
                              .then((updated) => {
                                onReviewSynced?.(updated);
                                setDirty(false);
                                toast.success(
                                  `Applied "${activeLayout?.name || targetKey}" to all ${contentIds.length} content slides.`,
                                );
                              })
                              .catch((error) => {
                                toast.error(extractApiError(error, "Failed to apply background to content slides."));
                              });
                          }}
                        >
                          Apply Current to All Content Slides
                        </Button>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </div>

              {/* For cover-only layouts (title + subtitle only on canvas), keep bullets editable cleanly below */}
              {hasTemplateGeometry && isCoverOnlyLayout ? (
                <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-700">
                      Cover Slide Talking Points (used if switched to a content layout)
                    </span>
                    <Badge variant="outline" className="text-[10px] text-slate-500">
                      Cover Layout: {activeLayout?.name}
                    </Badge>
                  </div>
                  {renderBulletList(indexedBullets, true)}
                </div>
              ) : null}

              {/* Speaker Notes & Narration Script */}
              <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex items-center justify-between gap-2">
                  <Label
                    htmlFor="direct-slide-narration"
                    className="text-xs font-medium text-slate-700"
                  >
                    Presenter Notes &amp; Narration Script (embedded in .pptx &amp; TTS)
                  </Label>
                  {onPlayNarration ? (
                    <Button
                      type="button"
                      size="xs"
                      variant={speakingSlideId === activeSlide.id ? "destructive" : "outline"}
                      onClick={() => onPlayNarration(activeSlide.id, narrationScript)}
                    >
                      {speakingSlideId === activeSlide.id ? (
                        <>
                          <Square className="h-3 w-3" />
                          Stop Audio
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3.5 w-3.5" />
                          Play Slide Audio
                        </>
                      )}
                    </Button>
                  ) : null}
                </div>
                <Textarea
                  id="direct-slide-narration"
                  rows={3}
                  value={narrationScript}
                  onChange={(e) => {
                    setNarrationScript(e.target.value);
                    setDirty(true);
                  }}
                  className="bg-white text-sm"
                />
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
