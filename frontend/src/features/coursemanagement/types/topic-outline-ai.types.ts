export interface TopicOutlineActivityPreviewDTO {
  content: string;
  learningObjectives?: string | null;
  deliveryTypeCode: string;
  trainingFormatCode: string;
  durationMinutes: number;
  materialsNote?: string | null;
}

export interface TopicOutlineSessionPreviewDTO {
  content: string;
  note?: string | null;
  activities: TopicOutlineActivityPreviewDTO[];
}

export interface TopicOutlineChapterPreviewDTO {
  name: string;
  sessions: TopicOutlineSessionPreviewDTO[];
}

export interface TopicOutlinePreviewRequest {
  specialRequest?: string;
  targetTotalMinutes?: number | null;
}

export interface TopicOutlinePreviewResponse {
  topicId: number;
  topicCode: string;
  topicName: string;
  totalDurationMinutes: number;
  chapterCount: number;
  sessionCount: number;
  activityCount: number;
  chapters: TopicOutlineChapterPreviewDTO[];
  warnings?: string[];
}

export interface TopicOutlineApplyRequest {
  chapters: TopicOutlineChapterPreviewDTO[];
}

export interface TopicOutlineApplyResponse {
  topicId: number;
  createdChapterCount: number;
  createdSessionCount: number;
  createdActivityCount: number;
  chapters: unknown[];
}

