import type { OnlineCourse } from "../../types/online-course.types";
import { Button } from "@/shared/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu";
import { MoreHorizontal } from "lucide-react";
import { Link } from "react-router-dom";
import { copy } from "./video-studio.copy";

export function StudioHeader({ courses, course, lessonId, onCourseChange }: {
  courses: OnlineCourse[];
  course?: OnlineCourse;
  lessonId?: string;
  onCourseChange: (id: string) => void;
}) {
  const slideUrl = { pathname: "/ai-slide-studio", search: course
    ? new URLSearchParams({ courseId: course.id, ...(lessonId && { lessonId }) }).toString() : "" };
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">{copy.studio}</h1>
      <div className="flex min-w-0 items-center gap-3">
        {courses.length > 0 && <select aria-label={copy.course} value={course?.id ?? ""}
          onChange={event => onCourseChange(event.target.value)}
          className="h-9 min-w-0 max-w-full rounded-md border border-slate-200 bg-white px-3 text-sm sm:max-w-80">
          {!course && <option value="" disabled>{copy.course}</option>}
          {courses.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
        </select>}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="outline" size="icon" aria-label={copy.courseActions}><MoreHorizontal /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild><Link to={slideUrl}>{copy.openSlides}</Link></DropdownMenuItem>
            {course && <DropdownMenuItem asChild><Link to={`/manage-courses/${course.id}`}>{copy.courseBuilder}</Link></DropdownMenuItem>}
            {course?.published && lessonId && <DropdownMenuItem asChild>
              <Link to={`/courses/${course.id}/learn/${lessonId}`}>{copy.learnerView}</Link>
            </DropdownMenuItem>}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
