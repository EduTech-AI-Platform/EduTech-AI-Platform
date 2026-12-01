import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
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

export function TopicActivityCreatePage() {
  const navigate = useNavigate();
  const client = useQueryClient();
  const [params] = useSearchParams();
  const sessionId = params.get("sessionId");
  const validSessionId = sessionId !== null && /^\d+$/.test(sessionId) &&
    Number.isSafeInteger(Number(sessionId)) && Number(sessionId) > 0;
  const session = useQuery({
    queryKey: topicActivityQueryKeys.session(Number(sessionId)),
    queryFn: () => getSessionById(sessionId!),
    enabled: validSessionId,
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const mutation = useMutation({
    mutationFn: ({ payload }: { payload: TopicActivityRequestDTO; topicId: number }) =>
      topicActivityApi.createActivity(payload),
    onSuccess: async (_data, { topicId }) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["topic_activity"] }),
        client.invalidateQueries({ queryKey: ["topic-activity-details", topicId] }),
      ]);
      toast.success("Topic activity created successfully.");
      navigate("/topic-activities");
    },
    onError: (error: unknown) => {
      const body = isAxiosError<ValidationErrorResponse>(error) ? error.response?.data : undefined;
      setFieldErrors(body?.errors ?? {});
      toast.error(body?.message || "Failed to create topic activity.");
    },
  });

  return (
    <MainLayout pathName={{ "topic-activities": "Topic Activities", create: "Create" }}>
      <div className="mx-auto w-full max-w-4xl pb-8">
        {sessionId !== null && !validSessionId ? (
          <Card className="space-y-3 p-6"><p role="alert">Invalid Session ID.</p>
            <Button variant="outline" onClick={() => navigate("/topic-activities")}>Back to Topic Activities</Button></Card>
        ) : validSessionId && session.isPending ? (
          <p role="status">Loading session context...</p>
        ) : validSessionId && (session.isError || !session.data) ? (
          <Card className="space-y-3 p-6"><p role="alert">Failed to load session context.</p>
            <Button variant="outline" onClick={() => void session.refetch()}>Retry session</Button>
            <Button variant="ghost" onClick={() => navigate("/topic-activities")}>Back to Topic Activities</Button></Card>
        ) : (
          <TopicActivityForm key={sessionId ?? "new"} initialSession={session.data}
            pending={mutation.isPending} fieldErrors={fieldErrors}
            onSubmit={(payload, topicId) => mutation.mutate({ payload, topicId })}
            onCancel={() => navigate("/topic-activities")} />
        )}
      </div>
    </MainLayout>
  );
}
