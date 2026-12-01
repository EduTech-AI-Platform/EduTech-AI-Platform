import { useParams, useNavigate, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, PenSquare, ClipboardCheck, Loader2 } from "lucide-react";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card";
import { topicAssessmentApi } from "../../api/topic-assessment.api";
import type { TopicAssessmentDTO } from "../../types/topic-assessment.types";

function formatDate(val?: string): string {
  if (!val) return "—";
  const d = new Date(val);
  return isNaN(d.getTime()) ? val : d.toLocaleString();
}

export function TopicAssessmentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const {
    data: item,
    isLoading,
    isError,
  } = useQuery<TopicAssessmentDTO>({
    queryKey: ["topic-assessment-detail", id],
    queryFn: () => topicAssessmentApi.getById(id!),
    enabled: !!id,
  });

  if (isLoading) {
    return (
      <MainLayout pathName={{ "topic-assessments": "Topic Assessments", detail: "Detail" }}>
        <div className="h-64 flex items-center justify-center text-muted-foreground gap-2">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>Loading topic assessment details...</span>
        </div>
      </MainLayout>
    );
  }

  if (isError || !item) {
    return (
      <MainLayout pathName={{ "topic-assessments": "Topic Assessments", detail: "Detail" }}>
        <Card className="max-w-xl mx-auto mt-8">
          <CardHeader>
            <CardTitle className="text-destructive">Assessment Not Found</CardTitle>
          </CardHeader>
          <CardFooter>
            <Button variant="outline" onClick={() => navigate("/topic-assessments")}>
              <ArrowLeft className="h-4 w-4 mr-2" /> Back to Assessments
            </Button>
          </CardFooter>
        </Card>
      </MainLayout>
    );
  }

  const displayName = item.assessmentTypeName || item.assessmentTypeCode || "Assessment";

  return (
    <MainLayout
      pathName={{
        "topic-assessments": "Topic Assessments",
        [id!]: displayName,
      }}
    >
      <div className="max-w-3xl mx-auto w-full pb-8">
        <div className="flex items-center justify-between mb-4">
          <Button variant="outline" size="sm" onClick={() => navigate("/topic-assessments")}>
            <ArrowLeft className="h-4 w-4 mr-2" /> Back
          </Button>

          <Link to={`/topic-assessments/${id}/edit`} state={{ row: item, assessment: item }}>
            <Button size="sm" className="bg-primary text-primary-foreground gap-2">
              <PenSquare className="h-4 w-4" /> Edit Assessment
            </Button>
          </Link>
        </div>

        <Card className="border shadow-xs">
          <CardHeader className="border-b bg-muted/10 pb-4">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-xl font-bold flex items-center gap-2">
                  <ClipboardCheck className="h-5 w-5 text-primary" />
                  {displayName} (Order #{item.orderNo})
                </CardTitle>
                <p className="text-sm text-muted-foreground mt-0.5">
                  Assessment Scheme component configuration details.
                </p>
              </div>

              <Badge
                variant="outline"
                className={
                  item.isActive
                    ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                    : "border-slate-300 bg-slate-50 text-slate-600"
                }
              >
                {item.isActive ? "Active" : "Inactive"}
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="divide-y p-0">
            <div className="grid grid-cols-[160px_1fr] sm:grid-cols-[200px_1fr] py-3 px-6">
              <div className="text-sm font-medium text-muted-foreground">Topic Code</div>
              <div className="text-sm font-semibold text-foreground">
                {item.topicCode || `Topic #${item.topicId}`}
              </div>
            </div>

            <div className="grid grid-cols-[160px_1fr] sm:grid-cols-[200px_1fr] py-3 px-6">
              <div className="text-sm font-medium text-muted-foreground">Topic Name</div>
              <div className="text-sm text-foreground">{item.topicName || "—"}</div>
            </div>

            <div className="grid grid-cols-[160px_1fr] sm:grid-cols-[200px_1fr] py-3 px-6">
              <div className="text-sm font-medium text-muted-foreground">Topic Version</div>
              <div className="text-sm text-foreground">{item.topicVersion || "1.0"}</div>
            </div>

            <div className="grid grid-cols-[160px_1fr] sm:grid-cols-[200px_1fr] py-3 px-6">
              <div className="text-sm font-medium text-muted-foreground">Assessment Type</div>
              <div className="text-sm font-medium text-blue-600 dark:text-blue-400">
                {item.assessmentTypeName || item.assessmentTypeCode}
              </div>
            </div>

            <div className="grid grid-cols-[160px_1fr] sm:grid-cols-[200px_1fr] py-3 px-6">
              <div className="text-sm font-medium text-muted-foreground">Quantity</div>
              <div className="text-sm text-foreground">{item.quantity}</div>
            </div>

            <div className="grid grid-cols-[160px_1fr] sm:grid-cols-[200px_1fr] py-3 px-6">
              <div className="text-sm font-medium text-muted-foreground">Weight Percent</div>
              <div className="text-sm font-semibold text-foreground">
                {item.weightPercent}%
              </div>
            </div>

            <div className="grid grid-cols-[160px_1fr] sm:grid-cols-[200px_1fr] py-3 px-6">
              <div className="text-sm font-medium text-muted-foreground">Order No</div>
              <div className="text-sm text-foreground">{item.orderNo}</div>
            </div>

            <div className="grid grid-cols-[160px_1fr] sm:grid-cols-[200px_1fr] py-3 px-6">
              <div className="text-sm font-medium text-muted-foreground">Note</div>
              <div className="text-sm text-foreground whitespace-pre-line leading-relaxed">
                {item.note || "—"}
              </div>
            </div>

            {(item as any).createdAt && (
              <div className="grid grid-cols-[160px_1fr] sm:grid-cols-[200px_1fr] py-3 px-6 bg-muted/10">
                <div className="text-xs text-muted-foreground">Created At</div>
                <div className="text-xs text-muted-foreground">
                  {formatDate((item as any).createdAt)}
                </div>
              </div>
            )}

            {(item as any).updatedAt && (
              <div className="grid grid-cols-[160px_1fr] sm:grid-cols-[200px_1fr] py-3 px-6 bg-muted/10">
                <div className="text-xs text-muted-foreground">Last Updated</div>
                <div className="text-xs text-muted-foreground">
                  {formatDate((item as any).updatedAt)}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}
