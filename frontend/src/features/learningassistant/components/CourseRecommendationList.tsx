import { Link } from "react-router-dom";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import type { CourseRecommendationPayload } from "../types/learningAssistant";

const formatVnd = (price: number) =>
  price === 0 ? "Miễn phí" : `${new Intl.NumberFormat("vi-VN").format(price)} đ`;

export function CourseRecommendationList({
  recommendation,
  title = "Khóa học gợi ý cho bạn",
  maxItems,
}: {
  recommendation: CourseRecommendationPayload;
  title?: string;
  maxItems?: number;
}) {
  const items =
    typeof maxItems === "number"
      ? recommendation.recommendations.slice(0, maxItems)
      : recommendation.recommendations;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Hiện chưa có khóa học online đã xuất bản nào khớp trực tiếp với các skill gap này.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {items.map((course) => (
              <div
                key={course.courseId}
                className="flex flex-col justify-between gap-3 rounded-lg border p-3 text-sm"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      #{course.priorityRank} {course.title}
                    </span>
                    {course.enrollmentStatus === "IN_PROGRESS" && (
                      <Badge variant="secondary">Tiếp tục học</Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {course.level} · {course.category} · {formatVnd(course.price)}
                  </p>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {course.matchedGaps.map((g) => (
                      <Badge key={g.skillId} variant="outline" className="text-xs">
                        {g.skillName}
                      </Badge>
                    ))}
                  </div>
                  {course.explanation && (
                    <p className="pt-1 text-xs text-slate-600">{course.explanation}</p>
                  )}
                </div>
                <div className="pt-1">
                  <Button asChild size="sm" variant="outline">
                    <Link to={`/online-courses/${course.courseId}`}>
                      {course.actionLabel === "CONTINUE_LEARNING"
                        ? "Tiếp tục học"
                        : "Xem khóa học"}
                    </Link>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {recommendation.uncoveredGaps.length > 0 && (
          <p className="text-xs text-amber-700">
            Chưa có khóa học nội bộ cho kỹ năng:{" "}
            {recommendation.uncoveredGaps.map((g) => g.skillName).join(", ")}.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
