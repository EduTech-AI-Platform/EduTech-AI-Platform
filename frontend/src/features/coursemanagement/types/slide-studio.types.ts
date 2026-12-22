export type DeckReviewStatus = "DRAFT" | "IN_REVIEW" | "APPROVED" | "CHANGES_REQUESTED";

export type SlideAspectRatio = "LANDSCAPE_16_9" | "PORTRAIT_9_16" | "PORTRAIT_4_5";

export type SlideTextAlign = "LEFT" | "CENTER" | "RIGHT";

export type OutlineUsageMode = "STRICT_DOCX" | "GUIDE_AND_RESEARCH";

export type NarrationLanguage = "EN" | "VI";

export type SlideElementKind =
  | "CARD"
  | "CALLOUT"
  | "CODE_BLOCK"
  | "TABLE"
  | "STAT_TILE"
  | "ARROW"
  | "VISUAL_SLOT";

export interface LayoutElement {
  id: string;
  kind: SlideElementKind | string;
  x: number;
  y: number;
  w: number;
  h: number;
  fill?: string | null;
  border?: string | null;
  accent?: string | null;
  badge?: string | null;
  metric?: string | null;
  heading?: string | null;
  body?: string | null;
  footer?: string | null;
  code?: string | null;
  language?: string | null;
  direction?: "RIGHT" | "DOWN" | "LEFT" | "UP" | string | null;
  headers?: string[] | null;
  rows?: string[][] | null;
  visualPrompt?: string | null;
  visualTitle?: string | null;
  visualType?: "MATH_GRAPH" | "DATA_CHART" | "GEOMETRY_PHYSICS" | "ARCH_DIAGRAM" | string | null;
  chartSpec?: Record<string, unknown> | null;
}

export interface SlideLayoutSpec {
  layoutRationale?: string | null;
  elements: LayoutElement[];
}

export type SlideVisualMode =
  | "COVER"
  | "SPLIT_CARDS_CODE"
  | "SPLIT_CARDS_DIAGRAM"
  | "TOP_CARDS_BOTTOM_PIPELINE"
  | "PROCESS_TIMELINE"
  | "COMPARISON_CARDS"
  | "BENTO_GRID_CARDS"
  | "VISUAL_HERO"
  | "CLASSIC";

export interface PlaceholderBox {
  xPct: number;
  yPct: number;
  widthPct: number;
  heightPct: number;
}

export interface TemplateLayoutDescriptor {
  key: string;
  name: string;
  layoutType: string;
  placeholders: string[];
  hasTitle: boolean;
  hasSubtitle: boolean;
  hasBody: boolean;
  bodyPlaceholderCount: number;
  recommendedRole?: string | null;
  titleBox?: PlaceholderBox | null;
  subtitleBox?: PlaceholderBox | null;
  bodyBoxes?: PlaceholderBox[] | null;
  previewImageUrl?: string | null;
  sourceSlideIndex?: number | null;
  visualHint?: string | null;
  backgroundType?: string | null;
}

export interface TemplateThemePalette {
  backgroundColor: string;
  accentColor: string;
  titleColor: string;
  subtitleColor: string;
  bodyColor: string;
  fontFamily: string;
}

export interface SlideTemplate {
  id: string;
  courseId?: number | null;
  name: string;
  originalFilename: string;
  sizeBytes: number;
  pageWidth: number;
  pageHeight: number;
  layouts: TemplateLayoutDescriptor[];
  themePalette: TemplateThemePalette;
  createdBy?: string | null;
  createdAt: string;
}

export interface OutlineSection {
  heading: string;
  level: number;
  points: string[];
}

export interface LessonOutline {
  id: string;
  courseId: number;
  lessonId: number | null;
  originalFilename: string;
  sizeBytes: number;
  documentTitle: string;
  sections: OutlineSection[];
  extractedText: string;
  wordCount: number;
  suggestedSlideCount: number;
  createdBy?: string | null;
  createdAt: string;
}

export interface SlideStyleConfig {
  fontFamily?: string | null;
  titleFontSize?: number | null;
  subtitleFontSize?: number | null;
  bodyFontSize?: number | null;
  titleColor?: string | null;
  subtitleColor?: string | null;
  bodyColor?: string | null;
  backgroundColor?: string | null;
  textAlign?: SlideTextAlign | null;
}

export interface ReviewSlideItem {
  id: string;
  order: number;
  version: number;
  title: string;
  subtitle?: string | null;
  bullets: string[];
  narrationScript: string;
  visualHint?: string | null;
  visualMode?: SlideVisualMode | null;
  visualTitle?: string | null;
  keyTakeaway?: string | null;
  visualCodeSnippet?: string | null;
  layoutSpec?: SlideLayoutSpec | null;
  layoutKey?: string | null;
  style?: SlideStyleConfig | null;
  imageReady: boolean;
  imageUrl?: string | null;
  visualImageUrl?: string | null;
  overflowCheckPassed: boolean;
  audioReady: boolean;
  audioUrl?: string | null;
  audioDurationSeconds?: number | null;
}

export interface DeckReview {
  deckId: string;
  courseId: number;
  lessonId: number;
  title: string;
  activeVersion: number;
  reviewStatus: DeckReviewStatus;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  reviewNote?: string | null;
  pptxFilename?: string | null;
  pptxSizeBytes?: number | null;
  templateId?: string | null;
  template?: SlideTemplate | null;
  outlineId?: string | null;
  aspectRatio?: SlideAspectRatio;
  pageWidth?: number;
  pageHeight?: number;
  slides: ReviewSlideItem[];
  updatedAt: string;
}

export interface PatchSlideInput {
  expectedVersion?: number;
  title?: string;
  subtitle?: string;
  bullets?: string[];
  narrationScript?: string;
  visualHint?: string;
  visualMode?: SlideVisualMode;
  visualTitle?: string;
  keyTakeaway?: string;
  visualCodeSnippet?: string;
  layoutSpec?: SlideLayoutSpec;
  layoutKey?: string;
  style?: SlideStyleConfig;
  clearLayoutSpec?: boolean;
}

export interface AddSlideInput {
  expectedVersion?: number;
  insertAtIndex?: number;
  duplicateFromSlideId?: string;
  title?: string;
  subtitle?: string;
  bullets?: string[];
  narrationScript?: string;
  visualHint?: string;
  visualMode?: SlideVisualMode;
  visualTitle?: string;
  keyTakeaway?: string;
  visualCodeSnippet?: string;
  layoutSpec?: SlideLayoutSpec;
  layoutKey?: string;
  style?: SlideStyleConfig;
  clearLayoutSpec?: boolean;
}

export interface ReorderSlidesInput {
  expectedVersion?: number;
  slideIds: string[];
}

export interface RegenerateSlideInput {
  expectedVersion?: number;
  instruction: string;
}

export interface ReviewDeckInput {
  status: DeckReviewStatus;
  reviewNote?: string;
}

export interface BulkPatchSlidesInput {
  expectedVersion?: number;
  slideIds: string[];
  layoutKey?: string;
  visualMode?: SlideVisualMode;
  clearLayoutSpec?: boolean;
  stylePatch?: SlideStyleConfig;
  resetStyle?: boolean;
}

export interface UpdateDeckTemplateInput {
  expectedVersion?: number;
  templateId: string | null;
  resetSlideLayouts?: boolean;
}

export interface BulkDeleteSlidesInput {
  expectedVersion?: number;
  slideIds: string[];
}
