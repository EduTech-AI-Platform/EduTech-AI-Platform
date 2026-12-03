import type { CourseLevel, LessonType } from "@/features/coursemanagement/types/online-course.types";
import {
  FileText,
  HelpCircle,
  PlayCircle,
  Presentation,
  type LucideIcon,
} from "lucide-react";

export const LESSON_TYPE_META: Record<
  LessonType,
  {
    label: string;
    icon: LucideIcon;
    badgeClassName: string;
  }
> = {
  VIDEO: {
    label: "Video",
    icon: PlayCircle,
    badgeClassName: "border-blue-200 bg-blue-50 text-blue-700",
  },
  SLIDE: {
    label: "Slides",
    icon: Presentation,
    badgeClassName: "border-indigo-200 bg-indigo-50 text-indigo-700",
  },
  READING: {
    label: "Reading",
    icon: FileText,
    badgeClassName: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  QUIZ: {
    label: "Quiz",
    icon: HelpCircle,
    badgeClassName: "border-amber-200 bg-amber-50 text-amber-700",
  },
};

export const COURSE_LEVEL_LABEL: Record<CourseLevel, string> = {
  BEGINNER: "Beginner",
  INTERMEDIATE: "Intermediate",
  ADVANCED: "Advanced",
};
