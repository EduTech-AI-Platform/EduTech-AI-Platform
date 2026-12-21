export interface TopicActivitySummaryDTO {
  id: number;
  sessionId: number;
  orderNo: number;
  content: string;
  learningObjectives?: string | null;
  deliveryTypeId: number;
  deliveryTypeCode: string;
  deliveryTypeName: string;
  trainingFormatId: number;
  trainingFormatCode: string;
  trainingFormatName: string;
  durationMinutes: number;
  materialsNote?: string | null;
  isActive?: boolean;
  updatedAt?: string | null;
  updatedBy?: number | null;
}

export interface TopicActivityFilterDTO {
  sessionId?: number;
  deliveryTypeId?: number;
  trainingFormatId?: number;
  ids?: number[];
  isActive?: boolean;
  createdRange?: string[];
  updatedRange?: string[];
  createdBy?: number;
  updatedBy?: number;
}

export interface TopicSessionTreeDTO {
  id: number;
  chapterId: number;
  chapterName: string;
  topicId: number;
  topicName: string;
  sessionNo: number;
  content: string;
  note?: string | null;
  isActive?: boolean;
  activities?: TopicActivitySummaryDTO[];
}

export interface TopicChapterTreeDTO {
  id: number;
  topicId: number;
  topicName: string;
  orderNo: number;
  name: string;
  isActive?: boolean;
  sessions: TopicSessionTreeDTO[];
}

export interface TopicOutlineSession extends TopicSessionTreeDTO {
  activities: TopicActivitySummaryDTO[];
}

export interface TopicOutlineChapter extends Omit<TopicChapterTreeDTO, "sessions"> {
  sessions: TopicOutlineSession[];
}

export interface TopicTimeAllocationItem {
  deliveryTypeId: number;
  deliveryTypeCode: string;
  deliveryTypeName: string;
  durationMinutes: number;
}

export interface TopicActivityDetailsData {
  chapters: TopicOutlineChapter[];
  totalSessions: number;
  totalDurationMinutes: number;
  allocation: TopicTimeAllocationItem[];
}

export interface TopicActivityDetailDTO extends TopicActivitySummaryDTO {
  createdAt?: string | null;
  createdBy?: number | null;
}

export interface TopicActivityRequestDTO {
  sessionId: number;
  orderNo?: number;
  content: string;
  learningObjectives?: string;
  deliveryTypeId: number;
  trainingFormatId: number;
  durationMinutes: number;
  materialsNote?: string;
  isActive: boolean;
}

export interface TopicSessionDetailDTO extends TopicSessionTreeDTO {
  createdAt?: string | null;
  updatedAt?: string | null;
  createdBy?: number | null;
  updatedBy?: number | null;
}

export interface TopicSessionFilterDTO {
  chapterId?: number;
  topicId?: number;
  content?: string;
  isActive?: boolean;
}

export interface TopicSessionOptionDTO extends TopicSessionTreeDTO {
  label: string;
}
