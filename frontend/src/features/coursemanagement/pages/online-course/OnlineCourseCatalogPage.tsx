import { CourseCard } from "@/features/coursemanagement/components/online-course/CourseCard";
import { COURSE_LEVEL_LABEL } from "@/features/coursemanagement/components/online-course/lesson-type-meta";
import {
  useEnrollOnlineCourseMutation,
  useOnlineCoursesQuery,
} from "@/features/coursemanagement/hooks/useOnlineCourses";
import type { CourseLevel } from "@/features/coursemanagement/types/online-course.types";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Compass, Search, Sparkles, X } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

const LEVELS: Array<CourseLevel | "ALL"> = ["ALL", "BEGINNER", "INTERMEDIATE", "ADVANCED"];

export default function OnlineCourseCatalogPage() {
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [selectedLevel, setSelectedLevel] = useState<CourseLevel | "ALL">("ALL");
  const [enrollmentFilter, setEnrollmentFilter] = useState<"ALL" | "ENROLLED" | "NOT_ENROLLED">("ALL");

  const { data: allCourses = [], isLoading } = useOnlineCoursesQuery();
  const enrollMutation = useEnrollOnlineCourseMutation();

  const categories = useMemo(() => {
    const unique = Array.from(new Set(allCourses.map((course) => course.category)));
    return ["ALL", ...unique];
  }, [allCourses]);

  const filteredCourses = useMemo(() => {
    const query = search.trim().toLowerCase();
    return allCourses.filter((course) => {
      if (selectedCategory !== "ALL" && course.category !== selectedCategory) return false;
      if (selectedLevel !== "ALL" && course.level !== selectedLevel) return false;
      if (enrollmentFilter === "ENROLLED" && !course.isEnrolled) return false;
      if (enrollmentFilter === "NOT_ENROLLED" && course.isEnrolled) return false;
      if (query) {
        const haystack = [
          course.title,
          course.subtitle,
          course.category,
          course.instructor.name,
          ...course.skills,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [allCourses, enrollmentFilter, search, selectedCategory, selectedLevel]);

  const handleEnroll = async (courseId: string) => {
    try {
      const enrolled = await enrollMutation.mutateAsync(courseId);
      toast.success(`Enrolled in "${enrolled.title}"`);
    } catch {
      toast.error("Could not enroll in this course.");
    }
  };

  const resetFilters = () => {
    setSearch("");
    setSelectedCategory("ALL");
    setSelectedLevel("ALL");
    setEnrollmentFilter("ALL");
  };

  return (
    <MainLayout pathName={{ courses: "Explore Courses" }}>
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 pb-12">
        <section className="rounded-2xl border bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-700 p-6 text-white shadow-sm sm:p-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="max-w-2xl space-y-2">
              <Badge className="border-white/25 bg-white/15 text-white">
                <Sparkles className="h-3.5 w-3.5" />
                Course Catalog
              </Badge>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Build in-demand engineering & AI skills
              </h1>
              <p className="text-sm text-blue-100 sm:text-base">
                Browse self-paced courses featuring video lectures, AI-narrated slide decks, structured readings, and hands-on quizzes.
              </p>
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm backdrop-blur-sm">
              <Compass className="h-5 w-5 text-blue-100" />
              <div>
                <p className="font-semibold">{allCourses.length} Published Courses</p>
                <p className="text-xs text-blue-100">Self-enroll anytime</p>
              </div>
            </div>
          </div>
        </section>

        <section className="flex flex-col gap-4 rounded-xl border bg-card p-4 sm:p-5">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search courses, skills, or instructors..."
                className="pl-9"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(["ALL", "ENROLLED", "NOT_ENROLLED"] as const).map((status) => (
                <Button
                  key={status}
                  type="button"
                  size="sm"
                  variant={enrollmentFilter === status ? "default" : "outline"}
                  className={
                    enrollmentFilter === status
                      ? "bg-blue-600 text-white hover:bg-blue-700"
                      : ""
                  }
                  onClick={() => setEnrollmentFilter(status)}
                >
                  {status === "ALL"
                    ? "All Courses"
                    : status === "ENROLLED"
                      ? "My Enrolled"
                      : "Available to Enroll"}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {categories.map((category) => (
                <Button
                  key={category}
                  type="button"
                  size="sm"
                  variant={selectedCategory === category ? "secondary" : "ghost"}
                  className={
                    selectedCategory === category
                      ? "border border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100"
                      : "text-muted-foreground"
                  }
                  onClick={() => setSelectedCategory(category)}
                >
                  {category === "ALL" ? "All Categories" : category}
                </Button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {LEVELS.map((level) => (
                <Button
                  key={level}
                  type="button"
                  size="xs"
                  variant={selectedLevel === level ? "secondary" : "outline"}
                  onClick={() => setSelectedLevel(level)}
                >
                  {level === "ALL" ? "All Levels" : COURSE_LEVEL_LABEL[level]}
                </Button>
              ))}
            </div>
          </div>
        </section>

        {isLoading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <Skeleton key={idx} className="h-96 rounded-xl" />
            ))}
          </div>
        ) : filteredCourses.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed bg-muted/20 px-6 py-14 text-center">
            <Compass className="mb-3 h-10 w-10 text-muted-foreground" />
            <h2 className="text-lg font-semibold text-foreground">No matching courses found</h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Try adjusting your search keywords, category, or level filters.
            </p>
            <Button type="button" variant="outline" size="sm" className="mt-4" onClick={resetFilters}>
              <X className="h-4 w-4" />
              Reset Filters
            </Button>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredCourses.map((course) => (
              <CourseCard
                key={course.id}
                course={course}
                onEnroll={handleEnroll}
                isEnrolling={enrollMutation.isPending && enrollMutation.variables === course.id}
              />
            ))}
          </div>
        )}
      </div>
    </MainLayout>
  );
}
