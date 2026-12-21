import { COURSE_LEVEL_LABEL } from "@/features/coursemanagement/components/online-course/lesson-type-meta";
import type { OnlineCourseWithProgress } from "@/features/coursemanagement/types/online-course.types";
import { formatVnd } from "@/features/usermanagement/api/payment.api";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardFooter } from "@/shared/components/ui/card";
import { Progress } from "@/shared/components/ui/progress";
import { Award, BookOpen, CheckCircle2, Clock, Play, Star, Users } from "lucide-react";
import { Link } from "react-router-dom";

interface CourseCardProps {
  course: OnlineCourseWithProgress;
  onEnroll?: (courseId: string) => void;
  isEnrolling?: boolean;
  isMentorView?: boolean;
}

export function CourseCard({
  course,
  onEnroll,
  isEnrolling = false,
  isMentorView = false,
}: CourseCardProps) {
  const resumeHref = course.nextLessonId
    ? `/courses/${course.id}/learn/${course.nextLessonId}`
    : `/courses/${course.id}`;
  const price = course.price ?? 0;
  const isPaidCourse = price > 0;

  return (
    <Card className="group flex h-full flex-col overflow-hidden rounded-lg border-slate-200 bg-white py-0 transition-colors hover:border-slate-300">
      <Link to={`/courses/${course.id}`} className="block border-b border-slate-200 bg-slate-50">
        <div className="h-1.5 w-full bg-blue-700" />
        <div className="flex flex-col justify-between gap-4 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="outline" className="border-slate-200 bg-white text-slate-700">
                {course.category}
              </Badge>
              {course.versionNumber ? (
                <Badge variant="outline" className="border-slate-200 bg-white text-slate-500">
                  v{course.versionNumber}
                </Badge>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge
                variant="outline"
                className={
                  isPaidCourse
                    ? "border-emerald-200 bg-emerald-50 font-semibold text-emerald-700"
                    : "border-slate-200 bg-white text-slate-600"
                }
              >
                {isPaidCourse ? formatVnd(price) : "Free"}
              </Badge>
              {course.certificateCode ? (
                <Badge className="bg-amber-600 text-white hover:bg-amber-600">
                  <Award className="h-3 w-3" />
                  Certified
                </Badge>
              ) : course.isCompleted ? (
                <Badge className="bg-emerald-600 text-white">
                  <CheckCircle2 className="h-3 w-3" />
                  Completed
                </Badge>
              ) : course.isEnrolled ? (
                <Badge variant="outline" className="border-blue-200 bg-blue-50 text-blue-700">
                  Enrolled
                </Badge>
              ) : null}
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-medium text-slate-700">{COURSE_LEVEL_LABEL[course.level]}</span>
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
            className="line-clamp-2 text-base font-semibold leading-snug text-slate-900 transition-colors group-hover:text-blue-700"
          >
            {course.title}
          </Link>
          <p className="line-clamp-2 text-sm text-slate-600">{course.subtitle}</p>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-600">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 font-semibold text-slate-700">
            {course.instructor.avatarInitials}
          </span>
          <span className="truncate font-medium text-slate-700">{course.instructor.name}</span>
        </div>

        <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 tabular-nums">
          <span className="inline-flex items-center gap-1 font-medium text-slate-700">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            {course.rating.toFixed(1)}
            <span className="font-normal text-slate-500">({course.reviewCount})</span>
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
              <span className="font-medium text-slate-700">
                {course.completedCount}/{course.totalLessons} lessons
              </span>
              <span className="font-semibold text-blue-700 tabular-nums">{course.progressPercent}%</span>
            </div>
            <Progress value={course.progressPercent} className="h-1.5 bg-slate-100 [&>[data-slot=progress-indicator]]:bg-blue-700" />
          </div>
        ) : null}
      </CardContent>

      <CardFooter className="flex items-center gap-2 border-t border-slate-200 bg-slate-50/60 px-5 py-3.5">
        {course.isEnrolled ? (
          <>
            <Button asChild size="sm" className="flex-1 bg-blue-700 text-white hover:bg-blue-800">
              <Link to={resumeHref}>
                <Play className="h-3.5 w-3.5" />
                {course.isCompleted ? "Review Course" : "Resume Learning"}
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link to={`/courses/${course.id}`}>Syllabus</Link>
            </Button>
          </>
        ) : isMentorView ? (
          <>
            <Button asChild size="sm" variant="outline" className="flex-1">
              <Link to={`/courses/${course.id}`}>View Details</Link>
            </Button>
            <Button asChild size="sm" className="flex-1 bg-blue-700 text-white hover:bg-blue-800">
              <Link to={resumeHref}>
                <Play className="h-3.5 w-3.5" />
                Open &amp; Q&amp;A
              </Link>
            </Button>
          </>
        ) : (
          <>
            <Button asChild size="sm" variant="outline" className="flex-1">
              <Link to={`/courses/${course.id}`}>View Details</Link>
            </Button>
            {isPaidCourse ? (
              <Button asChild size="sm" className="flex-1 bg-blue-700 text-white hover:bg-blue-800">
                <Link to={`/courses/${course.id}`}>Buy Course</Link>
              </Button>
            ) : onEnroll ? (
              <Button
                type="button"
                size="sm"
                className="flex-1 bg-blue-700 text-white hover:bg-blue-800"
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
