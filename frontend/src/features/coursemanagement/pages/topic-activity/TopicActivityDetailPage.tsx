import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Loader2, PenSquare } from "lucide-react";
import axiosInstance from "@/shared/api/axios";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { PermissionGate } from "@/shared/components/PermissionGate";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { topicActivityApi } from "../../api/topic-activity.api";
import { getSessionById, topicActivityQueryKeys } from "../../api/topic-activity-lookups.api";
import { formatDuration } from "../../utils/topic-activity.utils";
import type { TopicDetailDTO } from "../../types/topic.types";

function formatDate(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export function TopicActivityDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const validId = /^\d+$/.test(id ?? "") && Number.isSafeInteger(Number(id)) && Number(id) > 0;
  const activity = useQuery({
    queryKey: ["topic-activity-detail", id],
    queryFn: () => topicActivityApi.getById(id!),
    enabled: validId,
  });
  const item = activity.data;
  const session = useQuery({
    queryKey: topicActivityQueryKeys.session(item?.sessionId ?? 0),
    queryFn: () => getSessionById(item!.sessionId),
    enabled: validId && activity.isSuccess && !!item,
  });
  const topicId = session.data?.topicId;
  const topic = useQuery({
    queryKey: ["topic-activity-topic", topicId],
    queryFn: async () => (await axiosInstance.get<TopicDetailDTO>(`/v1/topics/${topicId}`)).data,
    enabled: validId && activity.isSuccess && session.isSuccess && topicId !== undefined,
  });
  const canEdit = validId && activity.isSuccess && session.isSuccess && topic.isSuccess;

  return (
    <MainLayout pathName={{ "topic-activities": "Topic Activities", detail: "Detail" }}>
      <div className="mx-auto w-full max-w-4xl space-y-4 pb-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button variant="ghost" onClick={() => navigate("/topic-activities")}>
            <ArrowLeft className="h-4 w-4" /> Back to Topic Activities
          </Button>
          {canEdit && item && (
            <PermissionGate permission="TOPIC_ACTIVITY_UPDATE">
              <Button asChild><Link to={`/topic-activities/${item.id}/edit`}>
                <PenSquare className="h-4 w-4" /> Edit Activity
              </Link></Button>
            </PermissionGate>
          )}
        </div>
        {!validId ? (
          <Card className="p-6"><p role="alert">Invalid Topic Activity ID.</p></Card>
        ) : activity.isPending ? (
          <p role="status" className="flex items-center gap-2 p-6"><Loader2 className="h-4 w-4 animate-spin" /> Loading activity...</p>
        ) : activity.isError || !item ? (
          <Card className="space-y-3 p-6">
            <p role="alert">Failed to load topic activity.</p>
            <Button variant="outline" onClick={() => void activity.refetch()}>Retry activity</Button>
          </Card>
        ) : (
          <Card className="overflow-hidden border shadow-xs">
            <CardHeader className="space-y-3 border-b bg-muted/10 pb-4">
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline">{item.isActive ? "Active" : "Inactive"}</Badge>
                {topic.data && <Badge variant="outline">{topic.data.status}</Badge>}
              </div>
              <CardTitle className="text-xl"><h1>Topic Activity #{item.id}</h1></CardTitle>
              {session.isError ? (
                <div className="space-y-2">
                  <p role="alert" className="text-sm text-destructive">Failed to load session context. Editing is unavailable.</p>
                  <Button variant="outline" size="sm" onClick={() => void session.refetch()}>Retry session</Button>
                </div>
              ) : session.isPending || topic.isPending ? (
                <p role="status" className="text-sm text-muted-foreground">Loading topic context...</p>
              ) : null}
              {session.isSuccess && topic.isError && (
                <div className="space-y-2">
                  <p role="alert" className="text-sm text-destructive">Failed to load topic status. Editing is unavailable.</p>
                  <Button variant="outline" size="sm" onClick={() => void topic.refetch()}>Retry topic</Button>
                </div>
              )}
            </CardHeader>
            <CardContent className="pt-5">
              <dl className="divide-y rounded-lg border text-sm">
                {[
                  { label: "Topic", value: topic.data ? `${topic.data.code} — ${topic.data.name} (${topic.data.version})` : session.data?.topicName ?? "—" },
                  { label: "Chapter", value: session.data?.chapterName ?? "—" },
                  { label: "Session", value: session.data ? `Session ${session.data.sessionNo} — ${session.data.content}` : `ID ${item.sessionId}` },
                  { label: "Order No", value: item.orderNo },
                  { label: "Content", value: item.content },
                  { label: "Learning Objectives", value: item.learningObjectives || "—" },
                  { label: "Delivery Type", value: `${item.deliveryTypeName} (${item.deliveryTypeCode})` },
                  { label: "Training Format", value: `${item.trainingFormatName} (${item.trainingFormatCode})` },
                  { label: "Duration", value: `${item.durationMinutes} minutes (${formatDuration(item.durationMinutes)})` },
                  { label: "Training Materials / Logistics & General Notes", value: item.materialsNote || "—" },
                  { label: "Status", value: item.isActive ? "Active" : "Inactive" },
                  { label: "Created At", value: formatDate(item.createdAt) },
                  { label: "Updated At", value: formatDate(item.updatedAt) },
                  { label: "Created By", value: item.createdBy ?? "—" },
                  { label: "Updated By", value: item.updatedBy ?? "—" },
                ].map((row) => (
                  <div key={row.label} className="grid grid-cols-1 gap-1 p-3 sm:grid-cols-[180px_1fr] sm:gap-4">
                    <dt className="font-medium text-muted-foreground">{row.label}</dt>
                    <dd className="min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere]">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>
        )}
      </div>
    </MainLayout>
  );
}
