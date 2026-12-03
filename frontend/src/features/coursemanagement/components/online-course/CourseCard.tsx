import { COURSE_LEVEL_LABEL } from "@/features/coursemanagement/components/online-course/lesson-type-meta";
import type { OnlineCourseWithProgress } from "@/features/coursemanagement/types/online-course.types";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardFooter } from "@/shared/components/ui/card";
import { Progress } from "@/shared/components/ui/progress";
import { BookOpen, CheckCircle2, Clock, Play, Star, Users } from "lucide-react";
import { Link } from "react-router-dom";

interface CourseCardProps {
  course: OnlineCourseWithProgress;
  onEnroll?: (courseId: string) => void;
  isEnrolling?: boolean;
}

export function CourseCard({ course, onEnroll, isEnrolling = false }: CourseCardProps) {
  const resumeHref = course.nextLessonId
    ? `/courses/${course.id}/learn/${course.nextLessonId}`
    : `/courses/${course.id}`;

  return (
    <Card className="group flex h-full flex-col overflow-hidden border-border/80 py-0 transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md">
      <Link to={`/courses/${course.id}`} className="block">
        <div
          className={`relative flex h-36 flex-col justify-between bg-gradient-to-br ${course.thumbnailGradient} p-4 text-white`}
        >
          <div className="flex items-center justify-between gap-2">
            <Badge className="border-white/25 bg-white/15 text-white backdrop-blur-sm hover:bg-white/20">
              {course.category}
            </Badge>
            {course.isCompleted ? (
              <Badge className="border-emerald-300/40 bg-emerald-500/90 text-white">
                <CheckCircle2 className="h-3 w-3" />
                Completed
              </Badge>
            ) : course.isEnrolled ? (
              <Badge className="border-white/25 bg-slate-950/35 text-white">
                Enrolled
              </Badge>
            ) : null}
          </div>

          <div className="flex items-center justify-between text-xs text-white/90">
            <span className="font-medium">{COURSE_LEVEL_LABEL[course.level]}</span>
            <span className="flex items-center gap-1">
              <BookOpen className="h-3.5 w-3.5" />
              {course.totalLessons} lessons
            </span>
          </div>
        </div>
      </Link>

      <CardContent className="flex flex-1 flex-col gap-3 p-5">
        <div className="space-y-1.5">
          <Link
            to={`/courses/${course.id}`}
            className="line-clamp-2 text-base font-semibold leading-snug text-foreground transition-colors group-hover:text-blue-700"
          >
            {course.title}
          </Link>
          <p className="line-clamp-2 text-sm text-muted-foreground">{course.subtitle}</p>
        </div>

        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-100 font-semibold text-blue-800">
            {course.instructor.avatarInitials}
          </span>
          <span className="truncate font-medium text-foreground/80">{course.instructor.name}</span>
        </div>

        <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1 font-medium text-amber-600">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            {course.rating.toFixed(1)}
            <span className="font-normal text-muted-foreground">({course.reviewCount})</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <Users className="h-3.5 w-3.5" />
            {course.enrolledCount.toLocaleString()}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            {course.estimatedHours}h
          </span>
        </div>

        {course.isEnrolled ? (
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-foreground">
                {course.completedCount}/{course.totalLessons} lessons
              </span>
              <span className="font-semibold text-blue-700">{course.progressPercent}%</span>
            </div>
            <Progress value={course.progressPercent} className="h-2 bg-blue-100 [&>[data-slot=progress-indicator]]:bg-blue-600" />
          </div>
        ) : null}
      </CardContent>

      <CardFooter className="flex items-center gap-2 border-t bg-muted/20 px-5 py-3.5">
        {course.isEnrolled ? (
          <>
            <Button asChild size="sm" className="flex-1 bg-blue-600 text-white hover:bg-blue-700">
              <Link to={resumeHref}>
                <Play className="h-3.5 w-3.5" />
                {course.isCompleted ? "Review Course" : "Resume Learning"}
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link to={`/courses/${course.id}`}>Syllabus</Link>
            </Button>
          </>
        ) : (
          <>
            <Button asChild size="sm" variant="outline" className="flex-1">
              <Link to={`/courses/${course.id}`}>View Details</Link>
            </Button>
            {onEnroll ? (
              <Button
                type="button"
                size="sm"
                className="flex-1 bg-blue-600 text-white hover:bg-blue-700"
                disabled={isEnrolling}
                onClick={() => onEnroll(course.id)}
              >
                {isEnrolling ? "Enrolling..." : "Enroll Free"}
              </Button>
            ) : null}
          </>
        )}
      </CardFooter>
    </Card>
  );
}
