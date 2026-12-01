import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { formatRoleLabel } from "@/shared/utils/rbac.utils";
import { TraineeCurrentCoursesSection } from "./TraineeCurrentCoursesSection";
import { Award, BookOpen, CalendarCheck, CalendarDays } from "lucide-react";
import { Link } from "react-router-dom";
import dayjs from "dayjs";

const greetingFor = (hour: number) =>
  hour < 12 ? "Chào buổi sáng" : hour < 18 ? "Chào buổi chiều" : "Chào buổi tối";

export default function StudentLandingPage() {
  const { user, activeRole } = usePermissions();
  const displayName = [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email;
  const today = dayjs();

  return (
    <MainLayout pathName={{ student: "Overview" }}>
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 pb-10">
        {/* Header aligned with TeacherLandingPage and the overall system UI style */}
        <header className="flex flex-col gap-4 border-b pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1.5">
              <p className="text-sm text-muted-foreground">{today.format("dddd, DD/MM/YYYY")}</p>
              <Badge variant="outline" className="text-xs font-normal">
                {formatRoleLabel(activeRole ?? "TRAINEE")}
              </Badge>
            </div>
            <h1 className="break-words text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {greetingFor(today.hour())}, {displayName}
            </h1>
            <p className="mt-1.5 text-sm sm:text-base text-muted-foreground">
              Theo dõi tiến độ các chủ đề học tập, thông tin lớp đào tạo và lịch học của bạn.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button asChild variant="outline" size="sm" className="gap-2">
              <Link to="/my-calendar">
                <CalendarDays className="h-4 w-4" />
                <span>Lịch học của tôi</span>
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm" className="gap-2">
              <Link to="/my-attendance">
                <CalendarCheck className="h-4 w-4" />
                <span>Điểm danh của tôi</span>
              </Link>
            </Button>
            <Button asChild size="sm" className="gap-2">
              <Link to="/topic-marks">
                <Award className="h-4 w-4" />
                <span>Bảng điểm & Đánh giá</span>
              </Link>
            </Button>
          </div>
        </header>

        {/* Main Topics Section */}
        <div className="w-full">
          <TraineeCurrentCoursesSection />
        </div>

        {/* Quick Help Footer Note */}
        <div className="flex items-center gap-3 rounded-xl border bg-muted/40 p-4 text-sm text-muted-foreground">
          <BookOpen className="h-5 w-5 shrink-0 text-primary" />
          <p>
            Nếu có thắc mắc về điểm danh hoặc lịch học, vui lòng liên hệ Giảng viên hoặc Quản lý lớp học (Class Admin).
          </p>
        </div>
      </div>
    </MainLayout>
  );
}
