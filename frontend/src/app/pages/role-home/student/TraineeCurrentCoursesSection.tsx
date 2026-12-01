import { useMemo, useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  BookOpen,
  Calendar,
  Clock,
  ExternalLink,
  GraduationCap,
  Layers,
  MapPin,
  Search,
  Users,
  X,
} from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Skeleton } from "@/shared/components/ui/skeleton";
import axiosInstance from "@/shared/api/axios";
import { profileApi } from "@/features/usermanagement/api/profile.api";
import { trainingClassApi } from "@/features/coursemanagement/api/training-class.api";
import { topicMarkApi } from "@/features/coursemanagement/api/topic-mark.api";
import { trainingProgramApi } from "@/features/coursemanagement/api/training-program.api";
import type { TrainingHistoryItem } from "@/features/coursemanagement/types/trainee.types";
import type { TrainingClassDetailDTO } from "@/features/coursemanagement/types/training-class.types";
import type { ClassTopicSummaryDTO } from "@/features/coursemanagement/types/topic-mark.types";
import type { TrainingProgramTopicDTO } from "@/features/coursemanagement/types/training-program.types";

export interface TraineeTopicItem {
  id: string;
  classTopicId?: number;
  topicId?: number;
  topicCode: string;
  topicName: string;
  topicVersion?: string | number;
  sequenceNo: number;
  totalSessions?: number;
  totalDurationMinutes?: number;
  classId: number;
  classCode: string;
  className: string;
  classStatus: string;
  programName?: string;
  programCode?: string;
  programVersion?: string;
  instructors?: { name: string; role?: string }[];
  location?: string;
  trainingFormatName?: string;
  expectedStartDate?: string;
  expectedEndDate?: string;
}

async function fetchTraineeEnrollments(traineeId: number): Promise<TrainingHistoryItem[]> {
  try {
    const res = await axiosInstance.get<TrainingHistoryItem[]>(`/course-trainees/${traineeId}/history`);
    if (Array.isArray(res.data) && res.data.length > 0) {
      return res.data;
    }
  } catch {
    // Fallback below
  }

  try {
    const res = await axiosInstance.get<any>("/enrollment", {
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

function TopicCard({
  topic,
  onOpenDetails,
}: {
  topic: TraineeTopicItem;
  onOpenDetails: (topic: TraineeTopicItem) => void;
}) {
  return (
    <Card
      onClick={() => onOpenDetails(topic)}
      className="group relative flex flex-col justify-between overflow-hidden rounded-xl border border-border bg-card shadow-xs transition-all duration-200 hover:shadow-md hover:-translate-y-0.5 cursor-pointer py-4 gap-4"
    >
      <CardContent className="px-5 py-0 space-y-3.5">
        {/* Top Header: Topic Sequence & Class Code */}
        <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-2.5">
          <Badge
            variant="secondary"
            className="text-[11px] font-semibold text-primary bg-primary/10 hover:bg-primary/15 border border-primary/20"
          >
            Chủ đề #{topic.sequenceNo}
          </Badge>
          <Badge
            variant="outline"
            className="text-[11px] font-mono text-muted-foreground bg-muted/50"
            title={`Lớp: ${topic.classCode}`}
          >
            {topic.classCode}
          </Badge>
        </div>

        {/* Topic Title & Code */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-xs font-bold text-foreground">
              {topic.topicCode}
            </span>
            {topic.topicVersion && (
              <span className="text-[11px] text-muted-foreground font-mono">
                v{topic.topicVersion}
              </span>
            )}
          </div>
          <h4
            className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors line-clamp-2 leading-snug min-h-[2.5rem]"
            title={topic.topicName}
          >
            {topic.topicName}
          </h4>
        </div>

        {/* Program info */}
        {topic.programName && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground truncate">
            <BookOpen className="h-3.5 w-3.5 shrink-0 text-muted-foreground/70" />
            <span className="truncate">{topic.programName}</span>
          </div>
        )}

        {/* Sessions & Duration */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground pt-1 border-t border-border/40">
          {topic.totalSessions ? (
            <span className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-primary" />
              <span>
                {topic.totalSessions} {topic.totalSessions === 1 ? "buổi học" : "buổi học"}
              </span>
            </span>
          ) : null}

          {topic.totalDurationMinutes ? (
            <span className="text-muted-foreground">
              • {Math.round(topic.totalDurationMinutes / 60)}h ({topic.totalDurationMinutes}m)
            </span>
          ) : null}
        </div>

        {/* Instructors */}
        {topic.instructors && topic.instructors.length > 0 && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground truncate">
            <Users className="h-3.5 w-3.5 shrink-0 text-muted-foreground/70" />
            <span className="truncate">
              {topic.instructors.map((ins) => ins.name).join(", ")}
            </span>
          </div>
        )}
      </CardContent>

      <div className="px-5 pt-0">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full h-8 text-xs font-semibold gap-1.5 rounded-lg border-border hover:bg-muted"
          onClick={(e) => {
            e.stopPropagation();
            onOpenDetails(topic);
          }}
        >
          <span>Chi tiết chủ đề</span>
          <ExternalLink className="h-3 w-3" />
        </Button>
      </div>
    </Card>
  );
}

function ClassSummaryBanner({ classDetail }: { classDetail?: TrainingClassDetailDTO }) {
  if (!classDetail) return null;

  return (
    <div className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-3 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="font-mono text-xs font-semibold">
              {classDetail.code}
            </Badge>
            <Badge
              variant="secondary"
              className={
                classDetail.status === "ONGOING"
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800"
                  : ""
              }
            >
              Trạng thái lớp: {classDetail.status}
            </Badge>
          </div>
          <h3 className="text-base font-bold text-foreground">
            {classDetail.name} {classDetail.programName ? `— ${classDetail.programName}` : ""}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {classDetail.id && (
            <>
              <Button variant="outline" size="sm" asChild className="h-8 gap-1.5 text-xs">
                <Link to={`/students/calendars?class=${classDetail.id}`}>
                  <Calendar className="h-3 w-3" />
                  <span>Lịch học</span>
                </Link>
              </Button>
              <Button variant="outline" size="sm" asChild className="h-8 gap-1.5 text-xs">
                <Link to={`/classes/${classDetail.id}/detail`} target="_blank">
                  <span>Thông tin lớp</span>
                  <ExternalLink className="h-3 w-3" />
                </Link>
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Calendar className="h-3.5 w-3.5 text-primary shrink-0" />
          <span>
            {classDetail.expectedStartDate} → {classDetail.expectedEndDate || "Chưa xác định"}
          </span>
        </div>
        <div className="flex items-center gap-2 text-muted-foreground">
          <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
          <span className="truncate">
            {classDetail.trainingFormatName || "Trực tiếp"} ({classDetail.location || "Campus"})
          </span>
        </div>
        <div className="flex items-center gap-2 text-muted-foreground">
          <BookOpen className="h-3.5 w-3.5 text-primary shrink-0" />
          <span className="truncate">
            Chương trình: {classDetail.programCode || "v" + (classDetail.programVersion || "1.0")}
          </span>
        </div>
        <div className="flex items-center gap-2 text-muted-foreground">
          <Users className="h-3.5 w-3.5 text-primary shrink-0" />
          <span className="truncate">
            Giảng viên:{" "}
            {classDetail.classStaffs && classDetail.classStaffs.length > 0
              ? classDetail.classStaffs.map((s) => s.userFullName || s.roleName).join(", ")
              : "Đội ngũ đào tạo"}
          </span>
        </div>
      </div>
    </div>
  );
}

export function TraineeCurrentCoursesSection() {
  const [selectedClassId, setSelectedClassId] = useState<number | "ALL">("ALL");
  const [searchFilter, setSearchFilter] = useState("");
  const [activeTopicModal, setActiveTopicModal] = useState<TraineeTopicItem | null>(null);

  const profileQuery = useQuery({
    queryKey: ["current-trainee-profile"],
    queryFn: () => profileApi.getProfile(),
    staleTime: 60_000,
  });

  const traineeId = profileQuery.data?.id ? Number(profileQuery.data.id) : null;

  const enrollmentsQuery = useQuery({
    queryKey: ["trainee-enrolled-classes", traineeId],
    queryFn: () => (traineeId ? fetchTraineeEnrollments(traineeId) : Promise.resolve([])),
    enabled: !!traineeId,
    staleTime: 60_000,
  });

  const enrollments = useMemo(() => enrollmentsQuery.data || [], [enrollmentsQuery.data]);

  const classDetailQueries = useQueries({
    queries: enrollments.map((enr) => ({
      queryKey: ["training-class-detail", enr.trainingClassId],
      queryFn: () => trainingClassApi.getById(enr.trainingClassId),
      enabled: !!enr.trainingClassId,
      staleTime: 60_000,
    })),
  });

  const classTopicsQueries = useQueries({
    queries: enrollments.map((enr) => ({
      queryKey: ["training-class-topics", enr.trainingClassId],
      queryFn: () => topicMarkApi.getClassTopics(enr.trainingClassId),
      enabled: !!enr.trainingClassId,
      staleTime: 60_000,
    })),
  });

  const programIds = useMemo(() => {
    const set = new Set<number>();
    classDetailQueries.forEach((q) => {
      const pId = q.data?.programId;
      if (pId) set.add(pId);
    });
    return Array.from(set);
  }, [classDetailQueries]);

  const programQueries = useQueries({
    queries: programIds.map((pId) => ({
      queryKey: ["training-program-detail", pId],
      queryFn: () => trainingProgramApi.getById(pId),
      enabled: !!pId,
      staleTime: 60_000,
    })),
  });

  const allTopics: TraineeTopicItem[] = useMemo(() => {
    const list: TraineeTopicItem[] = [];

    enrollments.forEach((enr, classIdx) => {
      const classDetail = classDetailQueries[classIdx]?.data;
      const classTopics = classTopicsQueries[classIdx]?.data as ClassTopicSummaryDTO[] | undefined;
      const programDetail = programQueries.find((pq) => pq.data?.id === classDetail?.programId)?.data;

      const programTopicsMap = new Map<string, TrainingProgramTopicDTO>();
      if (programDetail?.programTopics && Array.isArray(programDetail.programTopics)) {
        programDetail.programTopics.forEach((pt) => {
          if (pt.topicCode) programTopicsMap.set(pt.topicCode, pt);
        });
      }

      const baseClassFields = {
        classId: enr.trainingClassId,
        classCode: enr.trainingClassCode,
        className: enr.trainingClassName,
        classStatus: enr.status,
        programName: classDetail?.programName,
        programCode: classDetail?.programCode,
        programVersion: classDetail?.programVersion,
        instructors: classDetail?.classStaffs?.map((s) => ({
          name: s.userFullName || s.userEmail || `Giảng viên #${s.userId}`,
          role: s.roleName || undefined,
        })),
        location: classDetail?.location || undefined,
        trainingFormatName: classDetail?.trainingFormatName || undefined,
        expectedStartDate: classDetail?.expectedStartDate,
        expectedEndDate: classDetail?.expectedEndDate,
      };

      if (Array.isArray(classTopics) && classTopics.length > 0) {
        classTopics.forEach((ct, topicIdx) => {
          const pt = programTopicsMap.get(ct.topicCode);
          list.push({
            ...baseClassFields,
            id: `class-${enr.trainingClassId}-topic-${ct.topicId || ct.classTopicId || topicIdx}`,
            classTopicId: ct.classTopicId,
            topicId: ct.topicId,
            topicCode: ct.topicCode,
            topicName: ct.topicName || ct.topicCode,
            topicVersion: ct.topicVersion || pt?.topicVersion,
            sequenceNo: ct.sequenceNo || pt?.displayOrder || topicIdx + 1,
            totalSessions: pt?.totalSessions,
            totalDurationMinutes: pt?.totalDurationMinutes,
          });
        });
      } else if (programDetail?.programTopics && Array.isArray(programDetail.programTopics)) {
        programDetail.programTopics.forEach((pt, topicIdx) => {
          list.push({
            ...baseClassFields,
            id: `class-${enr.trainingClassId}-prog-topic-${pt.topicId || topicIdx}`,
            topicId: pt.topicId,
            topicCode: pt.topicCode,
            topicName: pt.topicName || pt.topicCode,
            topicVersion: pt.topicVersion,
            sequenceNo: pt.displayOrder || topicIdx + 1,
            totalSessions: pt.totalSessions,
            totalDurationMinutes: pt.totalDurationMinutes,
          });
        });
      }
    });

    return list;
  }, [enrollments, classDetailQueries, classTopicsQueries, programQueries]);

  const topicsForSelectedClass = useMemo(() => {
    if (selectedClassId === "ALL") return allTopics;
    return allTopics.filter((c) => c.classId === selectedClassId);
  }, [allTopics, selectedClassId]);

  const filteredTopics = useMemo(() => {
    if (!searchFilter.trim()) return topicsForSelectedClass;
    const q = searchFilter.toLowerCase();
    return topicsForSelectedClass.filter(
      (c) =>
        c.topicName.toLowerCase().includes(q) ||
        c.topicCode.toLowerCase().includes(q) ||
        c.classCode.toLowerCase().includes(q)
    );
  }, [topicsForSelectedClass, searchFilter]);

  const topicsByClass = useMemo(() => {
    const map = new Map<number, { classInfo: TrainingHistoryItem; topics: TraineeTopicItem[] }>();

    for (const topic of filteredTopics) {
      const enr =
        enrollments.find((e) => e.trainingClassId === topic.classId) || {
          trainingClassId: topic.classId,
          trainingClassCode: topic.classCode,
          trainingClassName: topic.className,
          status: topic.classStatus || "ACTIVE",
        };

      if (!map.has(topic.classId)) {
        map.set(topic.classId, { classInfo: enr as TrainingHistoryItem, topics: [] });
      }
      map.get(topic.classId)!.topics.push(topic);
    }

    return Array.from(map.values());
  }, [filteredTopics, enrollments]);

  const activeClassDetail = useMemo(() => {
    if (selectedClassId === "ALL") return undefined;
    const idx = enrollments.findIndex((e) => e.trainingClassId === selectedClassId);
    return idx >= 0 ? classDetailQueries[idx]?.data : undefined;
  }, [selectedClassId, enrollments, classDetailQueries]);

  const isLoading =
    profileQuery.isLoading ||
    enrollmentsQuery.isLoading ||
    classDetailQueries.some((q) => q.isLoading) ||
    classTopicsQueries.some((q) => q.isLoading);

  // Overall statistics
  const totalClassesCount = enrollments.length;
  const totalTopicsCount = allTopics.length;
  const totalSessionsCount = allTopics.reduce((sum, t) => sum + (t.totalSessions || 0), 0);
  const totalHoursCount = Math.round(allTopics.reduce((sum, t) => sum + (t.totalDurationMinutes || 0), 0) / 60);

  return (
    <section className="space-y-6">
     

      {/* Header controls: Title & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div className="space-y-1">
          <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-foreground">
            Chủ đề học tập theo chương trình
          </h2>
          <p className="text-xs text-muted-foreground">
            Danh sách các chủ đề (topics) trong chương trình đào tạo của lớp bạn.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Tìm theo tên hoặc mã chủ đề..."
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            className="h-9 pl-8 pr-8 text-xs rounded-lg"
          />
          {searchFilter && (
            <button
              type="button"
              onClick={() => setSearchFilter("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label="Xóa tìm kiếm"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Class filter pills */}
      {enrollments.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mr-1 flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5" />
            <span>Chọn lớp:</span>
          </span>

          <button
            type="button"
            onClick={() => setSelectedClassId("ALL")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
              selectedClassId === "ALL"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "bg-card hover:bg-muted text-muted-foreground border border-border"
            }`}
          >
            <span>Tất cả lớp</span>
            <Badge
              variant={selectedClassId === "ALL" ? "secondary" : "outline"}
              className="text-[10px] h-4 px-1"
            >
              {allTopics.length}
            </Badge>
          </button>

          {enrollments.map((enr) => {
            const isSelected = selectedClassId === enr.trainingClassId;
            const classTopicCount = allTopics.filter((c) => c.classId === enr.trainingClassId).length;
            return (
              <button
                key={enr.trainingClassId || enr.enrollmentId}
                type="button"
                onClick={() => setSelectedClassId(enr.trainingClassId)}
                className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  isSelected
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "bg-card hover:bg-muted text-muted-foreground border border-border"
                }`}
              >
                <span className="font-mono">{enr.trainingClassCode}</span>
                <span className="opacity-80 font-normal truncate max-w-[120px]">
                  {enr.trainingClassName}
                </span>
                <Badge
                  variant={isSelected ? "secondary" : "outline"}
                  className="text-[9px] h-3.5 px-1 uppercase"
                >
                  {classTopicCount}
                </Badge>
              </button>
            );
          })}
        </div>
      )}

      {/* Selected Class Summary Banner */}
      {selectedClassId !== "ALL" && activeClassDetail && (
        <ClassSummaryBanner classDetail={activeClassDetail} />
      )}

      {/* Topics Content Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((idx) => (
            <Card key={idx} className="p-4 space-y-3">
              <div className="flex justify-between">
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-4 w-20" />
              </div>
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-8 w-full mt-4" />
            </Card>
          ))}
        </div>
      ) : filteredTopics.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card/60 p-10 text-center space-y-2">
          <BookOpen className="h-10 w-10 mx-auto text-muted-foreground/60" />
          <h4 className="text-sm font-semibold text-foreground">
            Không tìm thấy chủ đề nào
          </h4>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            {searchFilter
              ? `Không tìm thấy chủ đề phù hợp với từ khóa "${searchFilter}". Hãy thử tìm kiếm với từ khóa khác.`
              : enrollments.length === 0
              ? "Bạn hiện chưa được ghi danh vào lớp đào tạo nào."
              : "Lớp học này chưa được cấu hình các chủ đề đào tạo."}
          </p>
        </div>
      ) : selectedClassId === "ALL" && topicsByClass.length > 1 ? (
        <div className="space-y-8">
          {topicsByClass.map(({ classInfo, topics }) => (
            <div key={classInfo.trainingClassId} className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-l-4 border-primary pl-3 py-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-foreground font-mono">
                    {classInfo.trainingClassCode}
                  </span>
                  <span className="text-xs text-muted-foreground">•</span>
                  <span className="text-xs text-muted-foreground font-medium">
                    {classInfo.trainingClassName}
                  </span>
                  <Badge variant="outline" className="text-[10px] uppercase font-semibold">
                    {classInfo.status}
                  </Badge>
                </div>

                <Button variant="ghost" size="sm" asChild className="h-7 text-xs text-primary gap-1">
                  <Link to={`/classes/${classInfo.trainingClassId}/detail`} target="_blank">
                    <span>Xem lớp</span>
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                </Button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {topics.map((topic) => (
                  <TopicCard
                    key={topic.id}
                    topic={topic}
                    onOpenDetails={(t) => setActiveTopicModal(t)}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filteredTopics.map((topic) => (
            <TopicCard
              key={topic.id}
              topic={topic}
              onOpenDetails={(t) => setActiveTopicModal(t)}
            />
          ))}
        </div>
      )}

      {/* Topic Detail Modal */}
      <Dialog
        open={!!activeTopicModal}
        onOpenChange={(open) => !open && setActiveTopicModal(null)}
      >
        <DialogContent className="sm:max-w-lg">
          {activeTopicModal && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2 mb-1">
                  <Badge variant="secondary" className="text-xs font-semibold">
                    Chủ đề #{activeTopicModal.sequenceNo}
                  </Badge>
                  <Badge variant="outline" className="font-mono text-xs">
                    {activeTopicModal.classCode}
                  </Badge>
                </div>
                <DialogTitle className="text-base font-bold leading-snug">
                  {activeTopicModal.topicName}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  Mã chủ đề: <span className="font-mono font-medium text-foreground">{activeTopicModal.topicCode}</span>
                  {activeTopicModal.topicVersion ? ` • Phiên bản: v${activeTopicModal.topicVersion}` : ""}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 py-2 text-xs">
                {activeTopicModal.programName && (
                  <div className="rounded-lg bg-muted/50 p-3 space-y-1 border border-border">
                    <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                      Chương trình đào tạo
                    </span>
                    <p className="font-semibold text-foreground">
                      {activeTopicModal.programName}{" "}
                      {activeTopicModal.programCode ? `(${activeTopicModal.programCode})` : ""}
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <GraduationCap className="h-4 w-4 text-primary shrink-0" />
                    <span className="truncate">Lớp: {activeTopicModal.className}</span>
                  </div>

                  {activeTopicModal.totalSessions ? (
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-primary shrink-0" />
                      <span>{activeTopicModal.totalSessions} buổi học</span>
                    </div>
                  ) : null}

                  {activeTopicModal.totalDurationMinutes ? (
                    <div className="flex items-center gap-2">
                      <Layers className="h-4 w-4 text-primary shrink-0" />
                      <span>
                        {Math.round(activeTopicModal.totalDurationMinutes / 60)} giờ ({activeTopicModal.totalDurationMinutes} phút)
                      </span>
                    </div>
                  ) : null}

                  {activeTopicModal.expectedStartDate ? (
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-primary shrink-0" />
                      <span>
                        {activeTopicModal.expectedStartDate} → {activeTopicModal.expectedEndDate || "TBD"}
                      </span>
                    </div>
                  ) : null}

                  {activeTopicModal.trainingFormatName ? (
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-primary shrink-0" />
                      <span>
                        {activeTopicModal.trainingFormatName} {activeTopicModal.location ? `(${activeTopicModal.location})` : ""}
                      </span>
                    </div>
                  ) : null}
                </div>

                {activeTopicModal.instructors && activeTopicModal.instructors.length > 0 && (
                  <div className="border-t border-border pt-3 space-y-1.5">
                    <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5" />
                      <span>Giảng viên / Người hướng dẫn:</span>
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {activeTopicModal.instructors.map((ins, idx) => (
                        <Badge key={idx} variant="outline" className="text-xs font-normal">
                          {ins.name} {ins.role ? `(${ins.role})` : ""}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <DialogFooter className="gap-2 sm:gap-0">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveTopicModal(null)}
                  className="text-xs"
                >
                  Đóng
                </Button>
                {activeTopicModal.classId && (
                  <>
                    <Button variant="outline" size="sm" asChild className="text-xs gap-1.5">
                      <Link to={`/students/calendars?class=${activeTopicModal.classId}`}>
                        <Calendar className="h-3.5 w-3.5" />
                        <span>Xem lịch lớp</span>
                      </Link>
                    </Button>
                    <Button size="sm" asChild className="text-xs gap-1.5">
                      <Link to={`/classes/${activeTopicModal.classId}/detail`} target="_blank">
                        <span>Chi tiết lớp</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  </>
                )}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
