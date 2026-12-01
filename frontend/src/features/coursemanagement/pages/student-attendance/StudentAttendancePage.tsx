import { useState, useMemo } from "react";
import { useSearchParams, Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  Clock,
  XCircle,
  HelpCircle,
  RefreshCw,
  Search,
  Filter,
  ArrowLeft,
  Calendar,
  AlertCircle,
} from "lucide-react";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Input } from "@/shared/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { Progress } from "@/shared/components/ui/progress";
import {
  attendanceApi,
  attendanceQueryKeys,
  type MySessionAttendance,
} from "../../api/attendance.api";

function formatDateDisplay(dateStr: string): string {
  try {
    const d = new Date(dateStr + "T00:00:00");
    return d.toLocaleDateString("vi-VN", {
      weekday: "short",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
  } catch {
    return dateStr;
  }
}

function formatTimeSpan(fromTime: string | null, toTime: string | null): string {
  if (!fromTime && !toTime) return "";
  const from = fromTime ? fromTime.substring(0, 5) : "--:--";
  const to = toTime ? toTime.substring(0, 5) : "--:--";
  return `(${from} - ${to})`;
}

export function StudentAttendancePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const classIdParam = searchParams.get("classId");
  const selectedClassId = classIdParam && /^\d+$/.test(classIdParam) ? Number(classIdParam) : undefined;

  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const {
    data,
    isLoading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: attendanceQueryKeys.myAttendance(selectedClassId),
    queryFn: () => attendanceApi.getMyAttendance(selectedClassId),
  });

  const availableClasses = data?.availableClasses ?? [];
  const currentClassId = data?.classId;
  const summary = data?.summary;
  const sessions = data?.sessions ?? [];

  const handleClassChange = (newClassIdStr: string) => {
    setSearchParams((prev) => {
      const updated = new URLSearchParams(prev);
      updated.set("classId", newClassIdStr);
      return updated;
    });
  };

  const filteredSessions = useMemo(() => {
    return sessions.filter((s: MySessionAttendance) => {
      // Filter by status
      if (statusFilter !== "ALL") {
        if (statusFilter === "UNRECORDED") {
          if (s.status !== null) return false;
        } else if (s.status !== statusFilter) {
          return false;
        }
      }

      // Filter by search query (date or note)
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const dateMatch = s.date.toLowerCase().includes(query);
        const noteMatch = (s.note || "").toLowerCase().includes(query);
        if (!dateMatch && !noteMatch) return false;
      }

      return true;
    });
  }, [sessions, statusFilter, searchQuery]);

  const rateColor = useMemo(() => {
    const rate = summary?.attendanceRate ?? 100;
    if (rate >= 80) return "text-emerald-600 dark:text-emerald-400";
    if (rate >= 70) return "text-amber-600 dark:text-amber-400";
    return "text-rose-600 dark:text-rose-400";
  }, [summary?.attendanceRate]);

  const rateBadgeVariant = useMemo(() => {
    const rate = summary?.attendanceRate ?? 100;
    if (rate >= 80) return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800";
    if (rate >= 70) return "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800";
    return "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800";
  }, [summary?.attendanceRate]);

  return (
    <MainLayout pathName={{ "my-attendance": "My Attendance" }}>
      <div className="w-full space-y-6 pb-12">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate("/my-calendar")}
                className="gap-1.5 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 p-0 h-auto cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Về lịch học cá nhân
              </Button>
            </div>
            <div className="flex items-center gap-3">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2.5">
                <CalendarCheck className="w-6 h-6 text-indigo-600" />
                Điểm danh của tôi (My Attendance)
              </h1>
              {data?.classCode && (
                <Badge variant="outline" className="font-mono text-xs bg-slate-50 dark:bg-slate-800">
                  {data.classCode}
                </Badge>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Theo dõi lịch sử có mặt, đi muộn, nghỉ phép và tỷ lệ chuyên cần theo từng lớp học.
            </p>
          </div>

          {/* Action & Class Selector */}
          <div className="flex items-center gap-3">
            {availableClasses.length > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-slate-500 hidden sm:inline">Lớp:</span>
                <Select
                  value={currentClassId ? String(currentClassId) : undefined}
                  onValueChange={handleClassChange}
                >
                  <SelectTrigger className="w-48 sm:w-56 h-9 text-xs rounded-xl border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
                    <SelectValue placeholder="Chọn lớp học..." />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    {availableClasses.map((c) => (
                      <SelectItem key={c.classId} value={String(c.classId)} className="text-xs">
                        <span className="font-semibold">{c.classCode}</span> - {c.className}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={isFetching}
              className="h-9 gap-1.5 text-xs rounded-xl"
              title="Tải lại dữ liệu"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Làm mới</span>
            </Button>
          </div>
        </div>

        {/* Loading State */}
        {isLoading ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="h-24 rounded-2xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
              ))}
            </div>
            <div className="h-64 rounded-2xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
          </div>
        ) : availableClasses.length === 0 ? (
          /* Empty State: No Trainee Profile or No Classes */
          <div className="p-12 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
            <div className="w-12 h-12 mx-auto rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
              <CalendarDays className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Chưa có lớp học được liên kết
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Tài khoản của bạn hiện chưa được phân công vào lớp học đang hoạt động nào. Vui lòng liên hệ điều phối viên hoặc quản trị viên để được hỗ trợ.
              </p>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link to="/my-calendar">Xem lịch học chung</Link>
            </Button>
          </div>
        ) : (
          <>
            {/* Summary Statistics Dashboard */}
            {summary && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  {/* Attendance Rate Card */}
                  <div className="col-span-2 sm:col-span-3 lg:col-span-2 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                        Tỷ lệ chuyên cần
                      </span>
                      <Badge variant="outline" className={`text-[11px] font-semibold ${rateBadgeVariant}`}>
                        {summary.attendanceRate >= 80 ? "Đạt chuẩn (≥80%)" : "Cảnh báo (<80%)"}
                      </Badge>
                    </div>

                    <div className="my-2 flex items-baseline gap-3">
                      <span className={`text-3xl font-extrabold font-mono tracking-tight ${rateColor}`}>
                        {summary.attendanceRate.toFixed(1)}%
                      </span>
                      <span className="text-xs text-slate-400">
                        ({summary.presentCount + summary.lateCount}/{summary.applicableSlots} buổi)
                      </span>
                    </div>

                    <div className="space-y-1">
                      <Progress value={Math.min(summary.attendanceRate, 100)} className="h-2 rounded-full" />
                      <p className="text-[11px] text-slate-400 flex items-center gap-1 pt-1">
                        <AlertCircle className="w-3 h-3 text-slate-400" />
                        Tiêu chuẩn qua môn: Chuyên cần tối thiểu 80% tổng số buổi.
                      </p>
                    </div>
                  </div>

                  {/* Present Count */}
                  <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs flex flex-col justify-between">
                    <div className="flex items-center justify-between text-slate-500">
                      <span className="text-xs font-semibold">Có mặt (P)</span>
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    </div>
                    <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-2">
                      {summary.presentCount}
                    </div>
                    <span className="text-[10px] text-slate-400">Buổi đi học đúng giờ</span>
                  </div>

                  {/* Late Count */}
                  <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs flex flex-col justify-between">
                    <div className="flex items-center justify-between text-slate-500">
                      <span className="text-xs font-semibold">Đi muộn (L)</span>
                      <Clock className="w-4 h-4 text-amber-500" />
                    </div>
                    <div className="text-2xl font-bold font-mono text-amber-600 dark:text-amber-400 mt-2">
                      {summary.lateCount}
                    </div>
                    <span className="text-[10px] text-slate-400">Buổi vào lớp trễ</span>
                  </div>

                  {/* Leave Count */}
                  <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs flex flex-col justify-between">
                    <div className="flex items-center justify-between text-slate-500">
                      <span className="text-xs font-semibold">Nghỉ phép (LV)</span>
                      <Calendar className="w-4 h-4 text-sky-500" />
                    </div>
                    <div className="text-2xl font-bold font-mono text-sky-600 dark:text-sky-400 mt-2">
                      {summary.leaveCount}
                    </div>
                    <span className="text-[10px] text-slate-400">Có phép duyệt trước</span>
                  </div>

                  {/* Absent Count */}
                  <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs flex flex-col justify-between">
                    <div className="flex items-center justify-between text-slate-500">
                      <span className="text-xs font-semibold">Vắng mặt (A)</span>
                      <XCircle className="w-4 h-4 text-rose-500" />
                    </div>
                    <div className="text-2xl font-bold font-mono text-rose-600 dark:text-rose-400 mt-2">
                      {summary.absentCount}
                    </div>
                    <span className="text-[10px] text-slate-400">Vắng không phép</span>
                  </div>
                </div>
              </div>
            )}

            {/* Filter and Search Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
              <div className="relative flex-1 min-w-[220px] max-w-sm">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <Input
                  placeholder="Tìm kiếm theo ngày (YYYY-MM-DD) hoặc ghi chú..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 h-9 text-xs rounded-xl border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40"
                />
              </div>

              <div className="flex items-center gap-2">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-xs text-slate-500">Trạng thái:</span>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-40 h-9 text-xs rounded-xl border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
                    <SelectValue placeholder="Tất cả" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="ALL">Tất cả ({sessions.length})</SelectItem>
                    <SelectItem value="PRESENT">Có mặt (P)</SelectItem>
                    <SelectItem value="LATE">Đi muộn (L)</SelectItem>
                    <SelectItem value="LEAVE">Nghỉ phép (LV)</SelectItem>
                    <SelectItem value="ABSENT">Vắng mặt (A)</SelectItem>
                    <SelectItem value="UNRECORDED">Chưa điểm danh (—)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Sessions Detail Table */}
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
              <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-indigo-600" />
                  Chi tiết từng ca học ({filteredSessions.length} buổi)
                </h3>
                <span className="text-xs text-slate-400 font-mono">
                  Lịch học: v{data?.calendarVersion ?? "1.0"}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50/80 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                    <tr>
                      <th className="w-12 py-3 px-4 font-semibold text-center">#</th>
                      <th className="py-3 px-4 font-semibold">Ngày học</th>
                      <th className="py-3 px-4 font-semibold">Ca học</th>
                      <th className="py-3 px-4 font-semibold">Khung giờ</th>
                      <th className="py-3 px-4 font-semibold">Trạng thái điểm danh</th>
                      <th className="py-3 px-4 font-semibold">Ghi chú từ Giảng viên</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                    {filteredSessions.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-slate-400">
                          <div className="flex flex-col items-center justify-center gap-2">
                            <Search className="w-6 h-6 stroke-1" />
                            <p className="text-xs font-medium">Không tìm thấy ca học nào phù hợp với bộ lọc</p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      filteredSessions.map((s: MySessionAttendance, idx: number) => {
                        const isNotApplicable = !s.applicable;
                        return (
                          <tr
                            key={`${s.date}_${s.sectionNo}`}
                            className={`transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40 ${
                              s.status === "ABSENT"
                                ? "bg-rose-50/20 dark:bg-rose-950/10"
                                : s.status === "LATE"
                                ? "bg-amber-50/20 dark:bg-amber-950/10"
                                : ""
                            }`}
                          >
                            {/* # */}
                            <td className="py-3 px-4 text-center font-mono text-slate-400">
                              {idx + 1}
                            </td>

                            {/* Date */}
                            <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                              {formatDateDisplay(s.date)}
                              <span className="block text-[10px] font-mono text-slate-400 font-normal">
                                {s.date}
                              </span>
                            </td>

                            {/* Section */}
                            <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              Ca {s.sectionNo}
                            </td>

                            {/* Time span */}
                            <td className="py-3 px-4 text-slate-500 dark:text-slate-400 font-mono text-[11px] whitespace-nowrap">
                              {formatTimeSpan(s.fromTime, s.toTime) || "Theo lịch"}
                            </td>

                            {/* Status Badge */}
                            <td className="py-3 px-4 whitespace-nowrap">
                              {isNotApplicable ? (
                                <Badge variant="outline" className="text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-400 border-dashed">
                                  N/A (Chưa nhập học)
                                </Badge>
                              ) : s.status === "PRESENT" ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-100 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                  Có mặt (P)
                                </span>
                              ) : s.status === "LATE" ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300">
                                  <Clock className="w-3.5 h-3.5 text-amber-600" />
                                  Đi muộn (L)
                                </span>
                              ) : s.status === "LEAVE" ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-sky-100 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300">
                                  <Calendar className="w-3.5 h-3.5 text-sky-600" />
                                  Nghỉ có phép (LV)
                                </span>
                              ) : s.status === "ABSENT" ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-100 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300">
                                  <XCircle className="w-3.5 h-3.5 text-rose-600" />
                                  Vắng mặt (A)
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                                  <HelpCircle className="w-3.5 h-3.5 text-slate-400" />
                                  Chưa điểm danh (—)
                                </span>
                              )}
                            </td>

                            {/* Note */}
                            <td className="py-3 px-4 text-slate-500 dark:text-slate-400 text-[11px]">
                              {s.note ? (
                                <span className="italic">{s.note}</span>
                              ) : (
                                <span className="text-slate-300 dark:text-slate-600">-</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </MainLayout>
  );
}

export default StudentAttendancePage;
