import { Badge } from "@/shared/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import type { GapSeverity, GapTrend, SkillGapReportPayload } from "../types/learningAssistant";

const severityVariant: Record<GapSeverity, "destructive" | "secondary" | "outline"> = {
  HIGH: "destructive",
  MEDIUM: "secondary",
  OK: "outline",
};

const severityLabel: Record<GapSeverity, string> = {
  HIGH: "Gap cao",
  MEDIUM: "Trung bình",
  OK: "Đạt",
};

const trendLabel: Record<GapTrend, string> = {
  IMPROVED: "Cải thiện",
  DECLINED: "Giảm",
  STABLE: "Ổn định",
  NEW: "Mới",
};

export function SkillGapReportCard({
  report,
  title = "Phân tích kỹ năng",
}: {
  report: SkillGapReportPayload;
  title?: string;
}) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {report.summary && (
          <p className="rounded-md bg-slate-50 p-3 text-sm text-slate-700">{report.summary}</p>
        )}
        {report.gaps.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Chưa có kỹ năng nào được ánh xạ chuẩn trong bài đánh giá này.
          </p>
        ) : (
          <ul className="space-y-2">
            {report.gaps.map((gap) => (
              <li
                key={gap.skillId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-sm"
              >
                <div>
                  <p className="font-semibold text-slate-900">{gap.skillName}</p>
                  <p className="text-xs text-muted-foreground">
                    Điểm trọng số: {gap.weightedScorePercent}% · {gap.correctCount}/{gap.questionCount} câu đúng · Gợi ý mức {gap.recommendedLevel}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{trendLabel[gap.trend]}</Badge>
                  <Badge variant={severityVariant[gap.severity]}>
                    {severityLabel[gap.severity]}
                  </Badge>
                </div>
              </li>
            ))}
          </ul>
        )}
        {report.unmappedSignals.length > 0 && (
          <p className="text-xs text-muted-foreground">
            Có {report.unmappedSignals.length} nhãn câu hỏi chưa được duyệt mapping (
            {report.unmappedSignals.map((u) => u.rawLabel).join(", ")}), đã đưa vào hàng đợi quản trị.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
