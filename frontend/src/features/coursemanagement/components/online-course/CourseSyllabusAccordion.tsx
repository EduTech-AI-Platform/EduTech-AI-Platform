import { LESSON_TYPE_META } from "@/features/coursemanagement/components/online-course/lesson-type-meta";
import type {
  OnlineLesson,
  OnlineModule,
} from "@/features/coursemanagement/types/online-course.types";
import { Badge } from "@/shared/components/ui/badge";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/components/ui/collapsible";
import { cn } from "@/shared/lib/utils";
import { CheckCircle2, ChevronDown, Circle, Lock } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

interface CourseSyllabusAccordionProps {
  courseId: string;
  modules: OnlineModule[];
  completedLessonIds: string[];
  activeLessonId?: string;
  isEnrolled: boolean;
  variant?: "detail" | "sidebar";
  onSelectLesson?: (lesson: OnlineLesson) => void;
}

export function CourseSyllabusAccordion({
  courseId,
  modules,
  completedLessonIds,
  activeLessonId,
  isEnrolled,
  variant = "detail",
  onSelectLesson,
}: CourseSyllabusAccordionProps) {
  const completedSet = new Set(completedLessonIds);
  const sortedModules = [...modules].sort((a, b) => a.order - b.order);

  const [openModuleIds, setOpenModuleIds] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const mod of sortedModules) {
      const containsActive = mod.lessons.some((lesson) => lesson.id === activeLessonId);
      initial[mod.id] = variant === "sidebar" ? containsActive || mod.order === 1 : true;
    }
    return initial;
  });

  const toggleModule = (moduleId: string, open: boolean) => {
    setOpenModuleIds((prev) => ({ ...prev, [moduleId]: open }));
  };

  return (
    <div className={cn("flex flex-col", variant === "sidebar" ? "gap-2" : "gap-3")}>
      {sortedModules.map((module) => {
        const sortedLessons = [...module.lessons].sort((a, b) => a.order - b.order);
        const completedInModule = sortedLessons.filter((lesson) =>
          completedSet.has(lesson.id),
        ).length;
        const isOpen = openModuleIds[module.id] ?? true;

        return (
          <Collapsible
            key={module.id}
            open={isOpen}
            onOpenChange={(open) => toggleModule(module.id, open)}
            className="overflow-hidden rounded-xl border bg-card"
          >
            <CollapsibleTrigger className="flex w-full items-start justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/40">
              <div className="min-w-0 space-y-1">
                <p
                  className={cn(
                    "font-semibold text-foreground",
                    variant === "sidebar" ? "text-sm leading-snug" : "text-base",
                  )}
                >
                  {module.title}
                </p>
                {variant === "detail" && module.description ? (
                  <p className="text-sm text-muted-foreground">{module.description}</p>
                ) : null}
                <p className="text-xs text-muted-foreground">
                  {completedInModule}/{sortedLessons.length} completed
                </p>
              </div>
              <ChevronDown
                className={cn(
                  "mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform",
                  isOpen && "rotate-180",
                )}
              />
            </CollapsibleTrigger>

            <CollapsibleContent className="border-t divide-y">
              {sortedLessons.map((lesson) => {
                const meta = LESSON_TYPE_META[lesson.type];
                const TypeIcon = meta.icon;
                const isCompleted = completedSet.has(lesson.id);
                const isActive = lesson.id === activeLessonId;
                const lessonHref = `/courses/${courseId}/learn/${lesson.id}`;

                const rowContent = (
                  <div
                    className={cn(
                      "flex items-center gap-3 px-4 py-3 text-left transition-colors",
                      isActive && "bg-blue-50/90 text-blue-900",
                      !isActive && isEnrolled && "hover:bg-muted/50",
                      !isEnrolled && "opacity-85",
                    )}
                  >
                    <span className="shrink-0">
                      {isCompleted ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : isEnrolled ? (
                        <Circle
                          className={cn(
                            "h-4 w-4",
                            isActive ? "text-blue-600" : "text-muted-foreground/60",
                          )}
                        />
                      ) : (
                        <Lock className="h-4 w-4 text-muted-foreground/60" />
                      )}
                    </span>

                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          "text-sm font-medium leading-snug",
                          isActive ? "text-blue-900" : "text-foreground",
                        )}
                      >
                        {lesson.title}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <TypeIcon className="h-3.5 w-3.5" />
                          {meta.label}
                        </span>
                        <span>•</span>
                        <span>{lesson.durationMinutes} min</span>
                      </div>
                    </div>

                    {variant === "detail" ? (
                      <Badge variant="outline" className={cn("shrink-0 text-[11px]", meta.badgeClassName)}>
                        {meta.label}
                      </Badge>
                    ) : null}
                  </div>
                );

                if (onSelectLesson && isEnrolled) {
                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      onClick={() => onSelectLesson(lesson)}
                      className="block w-full text-left"
                    >
                      {rowContent}
                    </button>
                  );
                }

                if (isEnrolled) {
                  return (
                    <Link key={lesson.id} to={lessonHref} className="block">
                      {rowContent}
                    </Link>
                  );
                }

                return <div key={lesson.id}>{rowContent}</div>;
              })}
            </CollapsibleContent>
          </Collapsible>
        );
      })}
    </div>
  );
}
