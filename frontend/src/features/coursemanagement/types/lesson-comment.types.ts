export type LessonCommentSort = "newest" | "top";

export interface LessonComment {
  id: string;
  lessonId: string;
  courseId: string;
  parentCommentId: string | null;
  authorUserId: number;
  authorName: string;
  authorAvatarUrl: string | null;
  authorRole: string;
  isMentor: boolean;
  content: string;
  pinned: boolean;
  edited: boolean;
  likeCount: number;
  likedByMe: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canPin: boolean;
  createdAt: string | null;
  updatedAt: string | null;
  replies: LessonComment[];
}

export interface LessonCommentThread {
  totalCount: number;
  comments: LessonComment[];
}

export interface CreateLessonCommentInput {
  content: string;
  parentCommentId?: number | null;
}

export interface UpdateLessonCommentInput {
  content: string;
}

export type LessonCommentEventType =
  | "CREATED"
  | "UPDATED"
  | "DELETED"
  | "LIKE_UPDATED"
  | "PIN_UPDATED";

export interface LessonCommentRealtimeEvent {
  eventType: LessonCommentEventType;
  courseId: number;
  courseTitle?: string | null;
  lessonId: number;
  lessonTitle?: string | null;
  commentId: number;
  parentCommentId?: number | null;
  parentAuthorUserId?: number | null;
  actorUserId: number;
  actorName?: string | null;
  likeCount?: number | null;
  pinned?: boolean | null;
  comment?: LessonComment | null;
  occurredAt?: string;
}
