import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useState, useMemo, useEffect } from "react";
import {
  BookOpen,
  Calendar,
  ChevronDown,
  Clock,
  ExternalLink,
  GraduationCap,
  Layers,
  Loader2,
  RefreshCw,
  School,
  Sparkles,
  User,
  Users,
} from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import axiosInstance from "@/shared/api/axios";
import { traineeApi } from "@/features/coursemanagement/api/trainee.api";
import { trainingClassApi } from "@/features/coursemanagement/api/training-class.api";
import { trainingProgramApi } from "@/features/coursemanagement/api/training-program.api";
import type { TrainingHistoryItem } from "@/features/coursemanagement/types/trainee.types";
import type { TrainingClassDetailDTO } from "@/features/coursemanagement/types/training-class.types";
import type { TrainingProgramDetailDTO } from "@/features/coursemanagement/types/training-program.types";

interface Props {
  userId: number | string;
  defaultExpanded?: boolean;
  className?: string;
  currentClassName?: string;
}

interface LearningTopicItem {
  id?: number;
  code?: string;
  name?: string;
  sequence?: number;
  sessions?: number;
}

const statusBadgeStyles: Record<string, string> = {
  ACTIVE: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-300",
  ENROLLED: "bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border-blue-300",
  ONGOING: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-300",
  DEFERRED: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-300",
  DROPPED_OUT: "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border-rose-300",
  PASSED: "bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300 border-teal-300",
  COMPLETED: "bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300 border-teal-300",
  FAILED: "bg-destructive/10 text-destructive border-destructive/30",
  REJECTED: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300 border-gray-300",
  TRANSFERRED: "bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300 border-purple-300",
  DRAFT: "bg-muted text-muted-foreground border-border",
  CANCELLED: "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border-rose-300",
};


async function fetchTraineeCourseEnrollments(traineeId: number): Promise<TrainingHistoryItem[]> {
  try {
    const res = await axiosInstance.get<TrainingHistoryItem[]>(`/course-trainees/${traineeId}/history`);
    if (Array.isArray(res.data) && res.data.length > 0) {
      return res.data;
    }
  } catch {
    /* try next fallback endpoint */
  }

  try {
    const history = await traineeApi.getTraineeTrainingHistory(traineeId);
    if (Array.isArray(history) && history.length > 0) {
      return history;
    }
  } catch {
    /* try next fallback endpoint */
  }

  try {
    const res = await axiosInstance.get<any>("/v1/enrollment", {
      params: { traineeId, size: 50 },
    });
    const items = res.data?.content || res.data?.items || [];
    return items.map((item: any) => ({
      id: item.id,
      enrollmentId: item.id,
      trainingClassId: item.trainingClassId,
      trainingClassCode: item.trainingClassCode || item.classCode || "—",
      trainingClassName: item.trainingClassName || item.className || "—",
      status: item.status || "ACTIVE",
      enrolledDate: item.enrolledDate,
      endedDate: item.endedDate,
      statusReason: item.statusReason,
    }));
  } catch {
    return [];
  }
}

export function TraineeCourseEnrollmentSection({
  userId,
  defaultExpanded = false,
  className = "",
  currentClassName,
}: Props) {
  const numericId = Number(userId);
  const [isExpanded, setIsExpanded] = useState<boolean>(defaultExpanded);
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);

  useEffect(() => {
    setIsExpanded(defaultExpanded);
    setSelectedClassId(null);
  }, [userId, defaultExpanded]);

  const historyQuery = useQuery({
    queryKey: ["trainee-course-enrollments", numericId],
    queryFn: () => fetchTraineeCourseEnrollments(numericId),
    enabled: !isNaN(numericId) && numericId > 0,
    staleTime: 60_000,
  });

  const enrollments = useMemo(() => historyQuery.data || [], [historyQuery.data]);

  const activeEnrollment = useMemo(() => {
    if (selectedClassId) {
      return enrollments.find((e) => e.trainingClassId === selectedClassId) || enrollments[0];
    }
    const ongoing = enrollments.find(
      (e) => e.status === "ACTIVE" || e.status === "ENROLLED" || e.status === "ONGOING"
    );
    return ongoing || enrollments[0];
  }, [enrollments, selectedClassId]);

  const targetClassId = activeEnrollment?.trainingClassId;

  const classDetailQuery = useQuery<TrainingClassDetailDTO>({
    queryKey: ["trainee-course-class-detail", targetClassId],
    queryFn: () => trainingClassApi.getById(targetClassId!),
    enabled: !!targetClassId && isExpanded,
    staleTime: 60_000,
  });

  const classDetail = classDetailQuery.data;

  const programId = classDetail?.programId;
  const programDetailQuery = useQuery<TrainingProgramDetailDTO>({
    queryKey: ["trainee-course-program-detail", programId],
    queryFn: () => trainingProgramApi.getById(programId!),
    enabled: !!programId && isExpanded,
    staleTime: 60_000,
  });

  const programDetail = programDetailQuery.data;

  const topicsList: LearningTopicItem[] = useMemo(() => {
    const rawClassTopics = (classDetail as any)?.classTopics;
    if (Array.isArray(rawClassTopics) && rawClassTopics.length > 0) {
      return rawClassTopics.map((ct: any) => ({
        id: ct.id || ct.topicId,
        code: ct.topicCode,
        name: ct.topicName,
        sequence: ct.sequenceNo,
        sessions: ct.totalSessions,
      }));
    }
    if (programDetail?.programTopics && programDetail.programTopics.length > 0) {
      return programDetail.programTopics.map((pt) => ({
        id: pt.id || pt.topicId,
        code: pt.topicCode,
        name: pt.topicName,
        sequence: pt.displayOrder,
        sessions: pt.totalSessions,
      }));
    }
    return [];
  }, [classDetail, programDetail]);

  const toggleExpand = () => setIsExpanded((prev) => !prev);

  return (
    <div
      className={`rounded-xl border border-border bg-white shadow-xs transition-all dark:border-border dark:bg-card ${className}`}
    >
      <div
        role="button"
        tabIndex={0}
        onClick={toggleExpand}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            toggleExpand();
          }
        }}
        aria-expanded={isExpanded}
        className="flex cursor-pointer items-center justify-between p-4 sm:p-5 select-none hover:bg-muted/40 transition-colors rounded-xl"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                <span>Course & Class Learning Details</span>
              </h3>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Which class the trainee belongs to, curriculum topics being learned, and schedule.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {historyQuery.isLoading ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            </span>
          ) : activeEnrollment ? (
            <div className="hidden sm:flex items-center gap-1.5 text-xs">
              <Badge variant="outline" className="border-border bg-muted/60 text-foreground font-mono">
                {activeEnrollment.trainingClassCode}
              </Badge>
              <Badge
                variant="outline"
                className={`font-semibold border ${
                  statusBadgeStyles[activeEnrollment.status] || "border-border"
                }`}
              >
                {activeEnrollment.status}
              </Badge>
            </div>
          ) : currentClassName ? (
            <Badge variant="outline" className="border-border text-foreground">
              Class: {currentClassName}
            </Badge>
          ) : (
            <Badge variant="secondary" className="text-xs">
              No class enrolled
            </Badge>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleExpand();
            }}
            title={isExpanded ? "Collapse section" : "Expand course details"}
            aria-label={isExpanded ? "Collapse course details" : "Expand course details"}
            className="flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground shadow-2xs hover:bg-muted transition-all"
          >
            <span className="hidden md:inline">{isExpanded ? "Collapse" : "Expand"}</span>
            <ChevronDown
              className={`h-4 w-4 text-muted-foreground transition-transform duration-300 ease-in-out ${
                isExpanded ? "rotate-180" : "rotate-0"
              }`}
            />
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="border-t border-border p-4 sm:p-6 space-y-6 animate-in fade-in-50 duration-200">
          {historyQuery.isLoading ? (
            <div className="flex h-32 items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
            </div>
          ) : historyQuery.isError ? (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive flex items-center justify-between">
              <span>Could not load course enrollment history for this trainee.</span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void historyQuery.refetch()}
                className="h-7 text-xs"
              >
                <RefreshCw className="mr-1 h-3 w-3" /> Retry
              </Button>
            </div>
          ) : enrollments.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/20 p-6 text-center space-y-3">
              <School className="h-10 w-10 mx-auto text-muted-foreground/50" />
              <div className="space-y-1">
                <h4 className="text-sm font-semibold text-foreground">
                  No Enrolled Classes Found
                </h4>
                <p className="text-xs text-muted-foreground max-w-md mx-auto">
                  {currentClassName
                    ? `Current class is set to "${currentClassName}", but no official enrollment record was found in Course Management.`
                    : "This trainee currently has no enrollment records in Course Management."}
                </p>
              </div>
              <div className="flex justify-center gap-2 pt-1">
                <Button variant="outline" size="sm" asChild className="h-8 gap-1.5 text-xs">
                  <Link to="/classes">
                    <span>View Classes</span>
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void historyQuery.refetch()}
                  className="h-8 gap-1.5 text-xs"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Refresh</span>
                </Button>
              </div>
            </div>
          ) : (
            <>
              {enrollments.length > 1 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground uppercase tracking-wider flex items-center gap-1.5">
                      <Layers className="h-3.5 w-3.5" />
                      <span>Enrolled Classes ({enrollments.length}):</span>
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {enrollments.map((item) => {
                      const isSelected = item.trainingClassId === targetClassId;
                      return (
                        <button
                          key={item.enrollmentId || item.id || item.trainingClassId}
                          type="button"
                          onClick={() => setSelectedClassId(item.trainingClassId)}
                          className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all ${
                            isSelected
                              ? "border-primary bg-primary text-primary-foreground shadow-xs"
                              : "border-border bg-white hover:bg-muted text-foreground dark:bg-card"
                          }`}
                        >
                          <span className="font-semibold">{item.trainingClassCode}</span>
                          <span className="opacity-80 text-[11px] truncate max-w-[140px]">
                            {item.trainingClassName}
                          </span>
                          <Badge
                            variant={isSelected ? "secondary" : "outline"}
                            className="text-[10px] px-1 py-0 h-4"
                          >
                            {item.status}
                          </Badge>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeEnrollment && (
                <div className="rounded-xl border border-border bg-white p-5 shadow-xs space-y-5 dark:bg-card">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Current / Selected Class
                        </span>
                        <Badge
                          variant="outline"
                          className={`font-semibold text-xs border ${
                            statusBadgeStyles[activeEnrollment.status] || "border-border"
                          }`}
                        >
                          Enrollment: {activeEnrollment.status}
                        </Badge>
                        {classDetail?.status && (
                          <Badge
                            variant="outline"
                            className={`font-semibold text-xs border ${
                              statusBadgeStyles[classDetail.status] || "border-border"
                            }`}
                          >
                            Class: {classDetail.status}
                          </Badge>
                        )}
                      </div>
                      <h4 className="text-lg font-bold text-foreground flex items-center gap-2">
                        <span className="text-primary font-mono">{activeEnrollment.trainingClassCode}</span>
                        <span className="text-muted-foreground font-normal">|</span>
                        <span>{activeEnrollment.trainingClassName || classDetail?.name || "Class"}</span>
                      </h4>
                    </div>

                    {activeEnrollment.trainingClassId && (
                      <Button
                        variant="outline"
                        size="sm"
                        asChild
                        className="h-8 gap-1.5 text-xs shrink-0 self-start sm:self-auto border-border hover:bg-muted"
                      >
                        <Link to={`/classes/${activeEnrollment.trainingClassId}/detail`} target="_blank">
                          <span>View Class Details</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                      </Button>
                    )}
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="rounded-lg border border-border bg-muted/30 p-4 space-y-2 dark:bg-muted/10">
                      <div className="flex items-center gap-2 text-foreground font-semibold text-xs uppercase tracking-wider">
                        <BookOpen className="h-4 w-4 text-primary" />
                        <span>Training Program</span>
                      </div>
                      {classDetailQuery.isLoading ? (
                        <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        </div>
                      ) : classDetail?.programName || classDetail?.programCode ? (
                        <div className="space-y-1">
                          <p className="text-sm font-bold text-foreground">
                            {classDetail.programName || "—"}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            <span className="font-mono bg-background px-2 py-0.5 rounded border border-border">
                              Code: {classDetail.programCode || "—"}
                            </span>
                            {classDetail.programVersion && (
                              <Badge variant="outline" className="text-[11px] h-5">
                                Version: v{classDetail.programVersion}
                              </Badge>
                            )}
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground italic">
                          No training program assigned to this class.
                        </p>
                      )}
                    </div>

                    <div className="rounded-lg border border-border bg-muted/30 p-4 space-y-2 dark:bg-muted/10">
                      <div className="flex items-center gap-2 text-foreground font-semibold text-xs uppercase tracking-wider">
                        <Calendar className="h-4 w-4 text-primary" />
                        <span>Schedule & Training Format</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <span className="text-muted-foreground block text-[11px]">Enrolled Date:</span>
                          <span className="font-semibold text-foreground">
                            {activeEnrollment.enrolledDate || "—"}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground block text-[11px]">Ended Date:</span>
                          <span className="font-semibold text-foreground">
                            {activeEnrollment.endedDate || (
                              <span className="text-emerald-600 dark:text-emerald-400 font-medium">Ongoing</span>
                            )}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground block text-[11px]">Expected Duration:</span>
                          <span className="text-foreground">
                            {classDetail?.expectedStartDate
                              ? `${classDetail.expectedStartDate} → ${classDetail.expectedEndDate || "?"}`
                              : "—"}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground block text-[11px]">Format / Location:</span>
                          <span className="text-foreground truncate block">
                            {classDetail?.trainingFormatName || "Offline"} ({classDetail?.location || "Campus"})
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3 pt-1">
                    <div className="flex items-center justify-between">
                      <h5 className="text-xs font-semibold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                        <span>Curriculum Topics / Subjects ({topicsList.length}):</span>
                      </h5>
                      <span className="text-[11px] text-muted-foreground">
                        Syllabus topics for this class
                      </span>
                    </div>

                    {topicsList.length > 0 ? (
                      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                        {topicsList.map((topic: LearningTopicItem, idx: number) => (
                          <div
                            key={topic.id || topic.code || idx}
                            className="flex items-start gap-2.5 rounded-lg border border-border bg-card p-3 shadow-2xs hover:border-primary/40 transition-colors"
                          >
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-muted text-[11px] font-bold text-foreground">
                              #{topic.sequence || idx + 1}
                            </span>
                            <div className="space-y-0.5 min-w-0 flex-1">
                              <p className="text-xs font-semibold text-foreground truncate" title={topic.name}>
                                {topic.name || topic.code}
                              </p>
                              <div className="flex items-center gap-2 text-[11px] text-muted-foreground font-mono">
                                <span>{topic.code}</span>
                                {topic.sessions ? (
                                  <>
                                    <span>•</span>
                                    <span className="flex items-center gap-0.5">
                                      <Clock className="h-3 w-3" />
                                      {topic.sessions} {topic.sessions === 1 ? "session" : "sessions"}
                                    </span>
                                  </>
                                ) : null}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="rounded-lg border border-border bg-card/60 p-4 text-center text-xs text-muted-foreground">
                        {classDetailQuery.isLoading || programDetailQuery.isLoading ? (
                          <span className="inline-flex items-center gap-1.5">
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          </span>
                        ) : (
                          "No specific topics or subjects configured for this class program."
                        )}
                      </div>
                    )}
                  </div>

                  {classDetail?.classStaffs && classDetail.classStaffs.length > 0 && (
                    <div className="space-y-2 pt-1 border-t border-border">
                      <h5 className="text-xs font-semibold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5" />
                        <span>Instructors & Class Staff:</span>
                      </h5>
                      <div className="flex flex-wrap gap-2">
                        {classDetail.classStaffs.map((staff, idx) => (
                          <div
                            key={staff.id || idx}
                            className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-1.5 text-xs"
                          >
                            <User className="h-3.5 w-3.5 text-muted-foreground" />
                            <span className="font-semibold text-foreground">
                              {staff.userFullName || staff.userEmail || `Staff #${staff.userId}`}
                            </span>
                            {staff.roleName && (
                              <Badge variant="secondary" className="text-[10px] h-4 px-1.5">
                                {staff.roleName}
                              </Badge>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeEnrollment.statusReason && (
                    <div className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground border border-border/60">
                      <strong className="text-foreground">Enrollment Note: </strong>
                      {activeEnrollment.statusReason}
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between">
                  <h5 className="text-xs font-semibold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>Enrollment History:</span>
                  </h5>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void historyQuery.refetch()}
                    className="h-6 text-xs px-2 text-muted-foreground hover:text-foreground"
                  >
                    <RefreshCw className="h-3 w-3 mr-1" />
                    Refresh
                  </Button>
                </div>

                <div className="overflow-x-auto rounded-lg border border-border bg-card">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-muted/60 border-b text-muted-foreground font-semibold">
                      <tr>
                        <th className="px-3 py-2 w-10 text-center">#</th>
                        <th className="px-3 py-2">Class Code</th>
                        <th className="px-3 py-2">Class Name</th>
                        <th className="px-3 py-2">Enrolled Date</th>
                        <th className="px-3 py-2">Ended Date</th>
                        <th className="px-3 py-2 text-center">Status</th>
                        <th className="px-3 py-2">Remarks</th>
                        <th className="px-3 py-2 text-center w-20">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {enrollments.map((item, idx) => (
                        <tr
                          key={item.enrollmentId || item.id || item.trainingClassId}
                          className={`hover:bg-muted/40 transition-colors ${
                            item.trainingClassId === targetClassId ? "bg-muted/50 font-medium" : ""
                          }`}
                        >
                          <td className="px-3 py-2 text-center text-muted-foreground">{idx + 1}</td>
                          <td className="px-3 py-2 font-mono font-semibold text-primary">
                            {item.trainingClassCode}
                          </td>
                          <td className="px-3 py-2 text-foreground">{item.trainingClassName || "—"}</td>
                          <td className="px-3 py-2 text-muted-foreground">{item.enrolledDate || "—"}</td>
                          <td className="px-3 py-2 text-muted-foreground">
                            {item.endedDate || (
                              <span className="text-emerald-600 dark:text-emerald-400 font-medium">Ongoing</span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-center">
                            <Badge
                              variant="outline"
                              className={`text-[10px] font-semibold border ${
                                statusBadgeStyles[item.status] || ""
                              }`}
                            >
                              {item.status}
                            </Badge>
                          </td>
                          <td className="px-3 py-2 text-muted-foreground max-w-xs truncate">
                            {item.statusReason || item.note || "—"}
                          </td>
                          <td className="px-3 py-2 text-center">
                            {item.trainingClassId ? (
                              <Button variant="ghost" size="sm" asChild className="h-6 px-2 text-[11px]">
                                <Link
                                  to={`/classes/${item.trainingClassId}/detail`}
                                  className="flex items-center gap-1 text-primary"
                                >
                                  <span>View Class</span>
                                  <ExternalLink className="h-2.5 w-2.5" />
                                </Link>
                              </Button>
                            ) : (
                              "—"
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
