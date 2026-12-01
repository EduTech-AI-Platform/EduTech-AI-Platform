import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { toast } from "sonner";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";
import type { ValidationErrorResponse } from "@/shared/types/common/error";
import { TopicActivityForm } from "../../components/TopicActivityForm";
import { topicActivityApi } from "../../api/topic-activity.api";
import { getSessionById, topicActivityQueryKeys } from "../../api/topic-activity-lookups.api";
import type { TopicActivityRequestDTO } from "../../types/topic-activity.types";

export function TopicActivityEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const client = useQueryClient();
  const validId = /^\d+$/.test(id ?? "") && Number.isSafeInteger(Number(id)) && Number(id) > 0;
  const activity = useQuery({
    queryKey: ["topic-activity-edit", id],
    queryFn: () => topicActivityApi.getById(id!),
    enabled: validId,
  });
  const sessionId = activity.data?.sessionId;
  const session = useQuery({
    queryKey: topicActivityQueryKeys.session(sessionId ?? 0),
    queryFn: () => getSessionById(sessionId!),
    enabled: validId && sessionId !== undefined,
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const mutation = useMutation({
    mutationFn: ({ payload }: { payload: TopicActivityRequestDTO; topicId: number }) =>
      topicActivityApi.updateActivity(id!, payload),
    onSuccess: async (_data, { topicId }) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["topic_activity"] }),
        client.invalidateQueries({ queryKey: ["topic-activity-edit", id] }),
        client.invalidateQueries({ queryKey: ["topic-activity-detail", id] }),
        client.invalidateQueries({ queryKey: ["topic-activity-details", topicId] }),
        client.invalidateQueries({ queryKey: ["topic-activity-details", session.data?.topicId] }),
      ]);
      toast.success("Topic activity updated successfully.");
      navigate("/topic-activities");
    },
    onError: (error: unknown) => {
      const body = isAxiosError<ValidationErrorResponse>(error) ? error.response?.data : undefined;
      setFieldErrors(body?.errors ?? {});
      toast.error(body?.message || "Failed to update topic activity.");
    },
  });

  return (
    <MainLayout pathName={{ "topic-activities": "Topic Activities", edit: "Edit" }}>
      <div className="mx-auto w-full max-w-4xl pb-8">
        {!validId ? (
          <Card className="space-y-3 p-6"><p role="alert">Invalid Topic Activity ID.</p>
            <Button variant="outline" onClick={() => navigate("/topic-activities")}>Back to Topic Activities</Button></Card>
        ) : activity.isError || (activity.isSuccess && session.isError) ? (
          <Card className="space-y-3 p-6"><p role="alert">Failed to load activity context.</p>
            <Button variant="outline" onClick={() => void (activity.isError ? activity.refetch() : session.refetch())}>Retry</Button>
            <Button variant="ghost" onClick={() => navigate("/topic-activities")}>Back to Topic Activities</Button></Card>
        ) : !activity.data || !session.data ? (
          <p role="status">Loading activity context...</p>
        ) : (
          <TopicActivityForm key={activity.data.id} initialValues={activity.data} initialSession={session.data}
            pending={mutation.isPending} fieldErrors={fieldErrors}
            onSubmit={(payload, topicId) => mutation.mutate({ payload, topicId })}
            onCancel={() => navigate("/topic-activities")} />
        )}
      </div>
    </MainLayout>
  );
}
