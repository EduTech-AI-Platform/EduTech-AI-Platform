import { CertificatePreviewDialog } from "@/features/coursemanagement/components/certificate/CertificatePreviewDialog";
import { CourseSyllabusAccordion } from "@/features/coursemanagement/components/online-course/CourseSyllabusAccordion";
import { COURSE_LEVEL_LABEL } from "@/features/coursemanagement/components/online-course/lesson-type-meta";
import {
  useClaimCertificateMutation,
  useDownloadCertificatePdfMutation,
  useMyCourseCertificateQuery,
} from "@/features/coursemanagement/hooks/useCertificates";
import {
  useCreateCourseCheckoutMutation,
  useEnrollOnlineCourseMutation,
  useOnlineCourseDetailQuery,
} from "@/features/coursemanagement/hooks/useOnlineCourses";
import { formatVnd } from "@/features/usermanagement/api/payment.api";
import type { CertificateResponse } from "@/features/coursemanagement/types/certificate.types";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { usePermissions } from "@/shared/hooks/usePermissions";
import {
  INSTRUCTOR_DASHBOARD_PERMISSION,
  normalizeRole,
  STUDENT_ROLE,
  TRAINEE_ROLE,
} from "@/shared/utils/rbac.utils";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Progress } from "@/shared/components/ui/progress";
import { Skeleton } from "@/shared/components/ui/skeleton";
import {
  ArrowLeft,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Download,
  GraduationCap,
  Play,
  Star,
  Users,
} from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";

export default function OnlineCourseDetailPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  const { activeRole, hasPermission } = usePermissions();
  const isMentorOrStaff =
    ![TRAINEE_ROLE, STUDENT_ROLE].includes(normalizeRole(activeRole)) &&
    (hasPermission(INSTRUCTOR_DASHBOARD_PERMISSION) || hasPermission("CERTIFICATE_READ"));
  const { data: course, isLoading, isError } = useOnlineCourseDetailQuery(courseId);
  const enrollMutation = useEnrollOnlineCourseMutation();
  const checkoutMutation = useCreateCourseCheckoutMutation();
  const claimCertificateMutation = useClaimCertificateMutation();
  const downloadPdfMutation = useDownloadCertificatePdfMutation();
  const [certDialogOpen, setCertDialogOpen] = useState(false);
  const [claimedCert, setClaimedCert] = useState<CertificateResponse | null>(null);

  const { data: fetchedCert } = useMyCourseCertificateQuery(
    course?.id,
    Boolean(course?.isCompleted && course?.certificateCode),
  );
  const activeCertificate = claimedCert ?? fetchedCert ?? null;

  const handleOpenOrClaimCertificate = async () => {
    if (!course) return;
    if (activeCertificate) {
      setCertDialogOpen(true);
      return;
    }
    try {
      const cert = await claimCertificateMutation.mutateAsync(course.id);
      setClaimedCert(cert);
      setCertDialogOpen(true);
      toast.success("Certificate ready!");
    } catch {
      toast.error("Unable to load certificate. Ensure course progress is 100%.");
    }
  };

  const handleDownloadCertificate = async () => {
    const code = activeCertificate?.certificateCode ?? course?.certificateCode;
    if (!code) return;
    try {
      await downloadPdfMutation.mutateAsync(code);
      toast.success("Certificate PDF downloaded");
    } catch {
      toast.error("Failed to download certificate PDF.");
    }
  };

  const handleEnrollAndStart = async () => {
    if (!course) return;
    try {
      const enrolled = await enrollMutation.mutateAsync(course.id);
      toast.success(`Enrolled in "${enrolled.title}"`);
      if (enrolled.nextLessonId) {
        navigate(`/courses/${enrolled.id}/learn/${enrolled.nextLessonId}`);
      }
    } catch {
      toast.error("Failed to enroll in this course.");
    }
  };

  const handleCheckout = async () => {
    if (!course) return;
    try {
      const session = await checkoutMutation.mutateAsync(course.id);
      if (session.checkoutUrl) {
        window.location.assign(session.checkoutUrl);
      } else {
        toast.error("Payment checkout URL is unavailable.");
      }
    } catch {
      toast.error("Failed to start payment checkout.");
    }
  };

  if (isLoading) {
    return (
      <MainLayout pathName={{ courses: "Explore Courses" }}>
        <div className="mx-auto w-full max-w-6xl space-y-6">
          <Skeleton className="h-56 rounded-lg" />
          <Skeleton className="h-96 rounded-lg" />
        </div>
      </MainLayout>
    );
  }

  if (isError || !course) {
    return (
      <MainLayout pathName={{ courses: "Explore Courses" }}>
        <div className="mx-auto flex max-w-lg flex-col items-center justify-center rounded-lg border border-slate-200 bg-white p-10 text-center">
          <h1 className="text-xl font-semibold text-slate-900">Course not found</h1>
          <p className="mt-2 text-sm text-slate-600">
            The course you requested may be unpublished or unavailable.
          </p>
          <Button asChild className="mt-5 bg-blue-700 text-white hover:bg-blue-800">
            <Link to="/courses">Browse Course Catalog</Link>
          </Button>
        </div>
      </MainLayout>
    );
  }

  const resumeLessonId = course.nextLessonId ?? course.lastLessonId;
  const resumeHref = resumeLessonId
    ? `/courses/${course.id}/learn/${resumeLessonId}`
    : `/courses/${course.id}/learn`;

  return (
    <MainLayout
      pathName={{
        courses: "Explore Courses",
        [course.id]: course.title,
      }}
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 pb-12">
        <div>
          <Button asChild variant="ghost" size="sm" className="-ml-2 text-slate-600">
            <Link to="/courses">
              <ArrowLeft className="h-4 w-4" />
              Back to Catalog
            </Link>
          </Button>
        </div>

        <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="h-1.5 w-full bg-blue-700" />
          <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[1fr_320px] lg:items-center">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="border-slate-200 text-slate-700">
                  {course.category}
                </Badge>
                <Badge variant="outline" className="border-slate-200 text-slate-600">
                  {COURSE_LEVEL_LABEL[course.level]}
                </Badge>
                {course.versionNumber ? (
                  <Badge variant="outline" className="border-slate-200 text-slate-600">
                    v{course.versionNumber}
                  </Badge>
                ) : null}
                {course.status === "INACTIVE" ? (
                  <Badge variant="secondary">Archived Version</Badge>
                ) : null}
                {course.isCompleted ? (
                  <Badge className="bg-emerald-600 text-white">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Completed
                  </Badge>
                ) : null}
              </div>

              <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                {course.title}
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
                {course.description}
              </p>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-600">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">
                    {course.instructor.avatarInitials}
                  </span>
                  <div>
                    <p className="font-medium leading-none text-slate-900">{course.instructor.name}</p>
                    <p className="text-xs text-slate-500">{course.instructor.title}</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 font-medium text-slate-800 tabular-nums">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                  {course.rating.toFixed(1)} ({course.reviewCount} reviews)
                </span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Users className="h-4 w-4" />
                  {course.enrolledCount.toLocaleString()} learners
                </span>
              </div>
            </div>

            <Card className="rounded-lg border-slate-200 bg-slate-50/70 py-5 shadow-none">
              <CardHeader className="pb-2">
                <CardTitle className="text-base text-slate-900">
                  {course.isEnrolled
                    ? "Your Course Progress"
                    : isMentorOrStaff
                      ? "Mentor / Instructor Access"
                      : "Start Learning"}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3 text-xs text-slate-600">
                  <div className="rounded-md border border-slate-200 bg-white p-2.5">
                    <p className="text-slate-500">Duration</p>
                    <p className="mt-0.5 flex items-center gap-1 font-semibold text-slate-900">
                      <Clock className="h-3.5 w-3.5 text-blue-700" />
                      ~{course.estimatedHours} hours
                    </p>
                  </div>
                  <div className="rounded-md border border-slate-200 bg-white p-2.5">
                    <p className="text-slate-500">Curriculum</p>
                    <p className="mt-0.5 flex items-center gap-1 font-semibold text-slate-900">
                      <BookOpen className="h-3.5 w-3.5 text-blue-700" />
                      {course.totalLessons} lessons
                    </p>
                  </div>
                </div>

                {course.isEnrolled ? (
                  <>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-600">
                          {course.completedCount} of {course.totalLessons} lessons completed
                        </span>
                        <span className="font-semibold text-blue-700 tabular-nums">
                          {course.progressPercent}%
                        </span>
                      </div>
                      <Progress
                        value={course.progressPercent}
                        className="h-2 bg-slate-200 [&>[data-slot=progress-indicator]]:bg-blue-700"
                      />
                    </div>
                    <Button
                      asChild
                      className="w-full bg-blue-700 text-white hover:bg-blue-800"
                    >
                      <Link to={resumeHref}>
                        <Play className="h-4 w-4" />
                        {course.completedCount === 0
                          ? "Start Course"
                          : course.isCompleted
                            ? "Review Course"
                            : "Continue Learning"}
                      </Link>
                    </Button>

                    {course.isCompleted ? (
                      <div className="space-y-2 rounded-md border border-emerald-200 bg-emerald-50/70 p-3">
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                          <Award className="h-4 w-4" />
                          {course.certificateCode
                            ? "Certificate Earned"
                            : "100% Completed — Claim Your Certificate"}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="flex-1 bg-white"
                            disabled={claimCertificateMutation.isPending}
                            onClick={handleOpenOrClaimCertificate}
                          >
                            <Award className="h-3.5 w-3.5" />
                            {claimCertificateMutation.isPending
                              ? "Loading..."
                              : course.certificateCode
                                ? "View Certificate"
                                : "Claim Certificate"}
                          </Button>
                          {course.certificateCode ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="bg-white"
                              disabled={downloadPdfMutation.isPending}
                              onClick={handleDownloadCertificate}
                              aria-label="Download certificate PDF"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </Button>
                          ) : null}
                        </div>
                      </div>
                    ) : (
                      <p className="flex items-center gap-1.5 text-xs text-slate-500">
                        <Award className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                        Complete 100% of lessons to earn your verified certificate.
                      </p>
                    )}
                  </>
                ) : isMentorOrStaff ? (
                  <div className="space-y-2">
                    <Button
                      asChild
                      className="w-full bg-blue-700 text-white hover:bg-blue-800"
                    >
                      <Link to={resumeHref}>
                        <Play className="h-4 w-4" />
                        Open Lessons &amp; Q&amp;A
                      </Link>
                    </Button>
                    <Button asChild variant="outline" className="w-full bg-white">
                      <Link to={`/manage-courses/${course.id}`}>
                        Manage in Studio
                      </Link>
                    </Button>
                  </div>
                ) : (course.price ?? 0) > 0 ? (
                  <div className="space-y-3">
                    <div className="flex items-baseline justify-between rounded-md border border-emerald-200 bg-emerald-50/70 px-3 py-2">
                      <span className="text-xs font-medium text-emerald-800">Course Price</span>
                      <span className="text-lg font-bold text-emerald-700 tabular-nums">
                        {formatVnd(course.price ?? 0)}
                      </span>
                    </div>
                    <Button
                      type="button"
                      className="w-full bg-blue-700 text-white hover:bg-blue-800"
                      disabled={checkoutMutation.isPending}
                      onClick={handleCheckout}
                    >
                      <GraduationCap className="h-4 w-4" />
                      {checkoutMutation.isPending ? "Redirecting to Checkout..." : "Buy Course"}
                    </Button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    className="w-full bg-blue-700 text-white hover:bg-blue-800"
                    disabled={enrollMutation.isPending}
                    onClick={handleEnrollAndStart}
                  >
                    <GraduationCap className="h-4 w-4" />
                    {enrollMutation.isPending ? "Enrolling..." : "Enroll for Free"}
                  </Button>
                )}
              </CardContent>
            </Card>
          </div>
        </section>

        <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
          <div className="space-y-8">
            <Card className="rounded-lg border-slate-200 py-5 shadow-none">
              <CardHeader className="pb-2">
                <CardTitle className="text-lg">What you will learn</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-2">
                {course.learningOutcomes.map((outcome, idx) => (
                  <div key={idx} className="flex items-start gap-2.5 text-sm text-slate-700">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
                    <span>{outcome}</span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-xl font-semibold text-slate-900">Course Syllabus</h2>
                  <p className="text-sm text-slate-600">
                    {course.modules.length} modules • {course.totalLessons} lessons
                  </p>
                </div>
                {!course.isEnrolled && !isMentorOrStaff ? (
                  <span className="text-xs text-slate-500">
                    Enroll to unlock interactive lessons & progress tracking
                  </span>
                ) : null}
              </div>

              <CourseSyllabusAccordion
                courseId={course.id}
                modules={course.modules}
                completedLessonIds={course.completedLessonIds}
                isEnrolled={course.isEnrolled || isMentorOrStaff}
                variant="detail"
              />
            </section>
          </div>

          <aside className="space-y-4">
            <Card className="rounded-lg border-slate-200 py-5 shadow-none">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Skills you will gain</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {course.skills.map((skill) => (
                  <Badge key={skill} variant="secondary" className="font-normal">
                    {skill}
                  </Badge>
                ))}
              </CardContent>
            </Card>
          </aside>
        </div>
      </div>

      <CertificatePreviewDialog
        certificate={activeCertificate}
        open={certDialogOpen}
        onOpenChange={setCertDialogOpen}
      />
    </MainLayout>
  );
}
