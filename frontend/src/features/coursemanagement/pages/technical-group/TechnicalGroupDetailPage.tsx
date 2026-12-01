import { useParams, useNavigate, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, PenSquare, Folder, BookOpen, ExternalLink } from "lucide-react";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/shared/components/ui/card";
import { technicalGroupApi } from "../../api/technical-group.api";
import { topicApi } from "../../api/topic.api";
import type { TechnicalGroupDetailDTO } from "../../types/technical-group.types";
import type { TopicSummaryDTO } from "../../types/topic.types";

function formatDate(val?: string): string {
  if (!val) return "—";
  const d = new Date(val);
  return isNaN(d.getTime()) ? val : d.toLocaleString();
}

export function TechnicalGroupDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data: item, isLoading, isError } = useQuery<TechnicalGroupDetailDTO>({
    queryKey: ["technical-group-detail", id],
    queryFn: () => technicalGroupApi.getByIdWithFallback(id as string),
    enabled: !!id,
  });

  // Query associated topics for this technical group
  const { data: relatedTopics } = useQuery<TopicSummaryDTO[]>({
    queryKey: ["topics-by-tech-group", item?.id, item?.code],
    queryFn: async () => {
      const res = await topicApi.getPage({ page: 0, size: 50 }, undefined, {
        technicalGroupId: item?.id,
      });
      return (res?.content || []).filter(
        (t) =>
          String(t.technicalGroupId) === String(item?.id) ||
          t.technicalGroupCode?.toLowerCase() === item?.code?.toLowerCase(),
      );
    },
    enabled: !!item,
  });

  if (!id) {
    return (
      <MainLayout pathName={{ "technical-groups": "Technical Groups", detail: "Detail" }}>
        <div className="max-w-xl mx-auto mt-8 text-center">
          <p className="text-muted-foreground">Missing Technical Group ID</p>
          <Button variant="outline" className="mt-4" onClick={() => navigate("/technical-groups")}>
            <ArrowLeft className="h-4 w-4 mr-2" /> Back to Technical Groups
          </Button>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout
      pathName={{
        "technical-groups": "Technical Groups",
        detail: item?.code || "Detail",
      }}
    >
      <div className="max-w-4xl mx-auto w-full pb-12">
        <div className="flex items-center justify-between mb-6 pt-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/technical-groups")}
            className="gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Technical Groups</span>
          </Button>

          <Button asChild className="gap-2 bg-primary text-primary-foreground font-medium shadow-xs">
            <Link to={`/technical-groups/${id}/edit`}>
              <PenSquare className="h-4 w-4" />
              <span>Edit Group</span>
            </Link>
          </Button>
        </div>

        {isLoading ? (
          <div className="h-48 flex items-center justify-center text-muted-foreground">
            Loading technical group details...
          </div>
        ) : isError || !item ? (
          <Card className="p-8 text-center text-destructive">
            Failed to load technical group details.
          </Card>
        ) : (
          <div className="space-y-6">
            {/* Main Info Card */}
            <Card className="border shadow-xs">
              <CardHeader className="border-b bg-muted/10 pb-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold px-2.5 py-1 rounded bg-primary/10 text-primary">
                        {item.code}
                      </span>
                      <Badge
                        variant="outline"
                        className={
                          item.isActive ?? true
                            ? "bg-emerald-50 text-emerald-600 border-emerald-200"
                            : "bg-rose-50 text-rose-600 border-rose-200"
                        }
                      >
                        {item.isActive ?? true ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                    <CardTitle className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2 pt-1">
                      <Folder className="h-6 w-6 text-primary" />
                      {item.name}
                    </CardTitle>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="p-6">
                <div className="rounded-xl border divide-y bg-muted/10 text-sm">
                  <div className="flex justify-between p-3.5">
                    <span className="text-muted-foreground">Group Code</span>
                    <span className="font-mono font-bold text-foreground">{item.code}</span>
                  </div>

                  <div className="flex justify-between p-3.5">
                    <span className="text-muted-foreground">Group Name</span>
                    <span className="font-medium text-foreground">{item.name}</span>
                  </div>

                  <div className="flex justify-between p-3.5">
                    <span className="text-muted-foreground">Availability</span>
                    <span className="font-medium text-foreground">
                      {item.isActive ?? true
                        ? "Active (Available for curriculum assignment)"
                        : "Inactive"}
                    </span>
                  </div>

                  <div className="flex justify-between p-3.5">
                    <span className="text-muted-foreground">Created At</span>
                    <span className="font-medium text-foreground">{formatDate(item.createdAt)}</span>
                  </div>

                  <div className="flex justify-between p-3.5">
                    <span className="text-muted-foreground">Last Updated At</span>
                    <span className="font-medium text-foreground">{formatDate(item.updatedAt)}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Related Topics in this Technical Group */}
            <Card className="border shadow-xs">
              <CardHeader className="border-b bg-muted/10 pb-4 flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base font-bold flex items-center gap-2">
                    <BookOpen className="h-5 w-5 text-primary" />
                    Curriculum Topics in this Group ({relatedTopics?.length || 0})
                  </CardTitle>
                  <CardDescription className="text-xs">
                    All course topics associated with the {item.name} specialization
                  </CardDescription>
                </div>
              </CardHeader>

              <CardContent className="p-4 sm:p-6">
                {!relatedTopics || relatedTopics.length === 0 ? (
                  <div className="text-center py-8 text-xs text-muted-foreground">
                    No topics currently mapped to this technical group.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {relatedTopics.map((topic) => (
                      <div
                        key={topic.id}
                        className="flex items-center justify-between p-3 rounded-lg border bg-card hover:border-primary/40 transition-colors gap-3"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-muted">
                              {topic.code}
                            </span>
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 font-normal">
                              v{topic.version}
                            </Badge>
                          </div>
                          <Link
                            to={`/topics/${topic.id}/detail`}
                            className="text-xs font-semibold text-foreground hover:text-primary transition-colors block mt-1"
                          >
                            {topic.name}
                          </Link>
                        </div>

                        <Button asChild variant="ghost" size="sm" className="h-8 text-xs shrink-0">
                          <Link to={`/topics/${topic.id}/detail`}>
                            View <ExternalLink className="h-3 w-3 ml-1" />
                          </Link>
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </MainLayout>
  );
}
