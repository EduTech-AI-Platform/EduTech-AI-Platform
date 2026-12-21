import { useQuery } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { getAttemptInsights } from "../api/learningAssistant.api";
import { CourseRecommendationList } from "./CourseRecommendationList";
import { SkillGapReportCard } from "./SkillGapReportCard";

export function AttemptSkillInsightsCard({ attemptId }: { attemptId: string }) {
  const insightsQuery = useQuery({
    queryKey: ["attempt-skill-insights", attemptId],
    queryFn: () => getAttemptInsights(attemptId),
    enabled: Boolean(attemptId),
    retry: false,
  });

  if (insightsQuery.isLoading || insightsQuery.isError || !insightsQuery.data) {
    return null;
  }

  const { skillGapReport, courseRecommendation } = insightsQuery.data;
  if (!skillGapReport && !courseRecommendation) {
    return null;
  }

  return (
    <Card className="border-blue-200 bg-blue-50/40">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
        <CardTitle className="flex items-center gap-2 text-lg text-blue-950">
          <Sparkles className="size-5 text-blue-600" />
          Phân tích kỹ năng & gợi ý khóa học
        </CardTitle>
        <Button asChild size="sm" variant="default">
          <Link to="/learning-assistant">Thảo luận với trợ lý học tập</Link>
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {skillGapReport && <SkillGapReportCard report={skillGapReport.payload} />}
        {courseRecommendation && (
          <CourseRecommendationList
            recommendation={courseRecommendation.payload}
            maxItems={3}
          />
        )}
      </CardContent>
    </Card>
  );
}
