import { myAssessmentApi } from "@/features/testmanagement/api/myAssessment.api";
import type { MyAssessmentDTO } from "@/features/testmanagement/types/myAssessment";
import { getAssessmentErrorMessage } from "@/features/testmanagement/utils/assessment.utils";
import { saveGuestSession } from "@/features/testmanagement/utils/guestSession";
import {
  attemptsText,
  BUTTON_LABEL,
  canOpen,
  durationText,
  myAssessmentState,
  STATE_LABEL,
  windowText,
} from "@/features/testmanagement/utils/myAssessment.utils";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

const REFRESH_MS = 60000;

function AssessmentCard({
  item,
  nowMs,
  opening,
  onBegin,
}: {
  item: MyAssessmentDTO;
  nowMs: number;
  opening: boolean;
  onBegin: () => void;
}) {
  const state = myAssessmentState(item, nowMs);
  return (
    <Card className="gap-3 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold">{item.assessmentTitle}</h2>
          {item.className && (
            <p className="text-sm text-muted-foreground">{item.className}</p>
          )}
        </div>
        <Badge variant={state === "IN_PROGRESS" ? "default" : "outline"}>
          {STATE_LABEL[state]}
        </Badge>
      </div>
      <dl className="grid gap-1 text-sm text-muted-foreground sm:grid-cols-3">
        <div>
          <dt className="sr-only">Time limit</dt>
          <dd>{durationText(item)}</dd>
        </div>
        <div>
          <dt className="sr-only">Open between</dt>
          <dd>{windowText(item)}</dd>
        </div>
        <div>
          <dt className="sr-only">Attempts</dt>
          <dd>{attemptsText(item)}</dd>
        </div>
      </dl>
      <div>
        <Button disabled={!canOpen(state) || opening} onClick={onBegin}>
          {opening ? "Opening..." : BUTTON_LABEL[state]}
        </Button>
      </div>
    </Card>
  );
}

export default function MyAssessmentsPage() {
  const navigate = useNavigate();
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), REFRESH_MS);
    return () => window.clearInterval(timer);
  }, []);

  const listQuery = useQuery({
    queryKey: ["my-assessments"],
    queryFn: myAssessmentApi.list,
    refetchInterval: REFRESH_MS,
  });
  const items = listQuery.data ?? [];

  const begin = useMutation({
    mutationFn: (memberId: string) => myAssessmentApi.begin(memberId),
    onSuccess: (session) => {
      saveGuestSession(session);
      navigate("/exam");
    },
  });

  return (
    <MainLayout pathName={{ "my-assessments": "My assessments" }}>
      <div className="space-y-5 pb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            My assessments
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Assessments your teachers have assigned to you.
          </p>
        </div>

        {begin.isError && (
          <p role="alert" className="text-sm text-destructive">
            {getAssessmentErrorMessage(
              begin.error,
              "Could not open the assessment.",
            )}
          </p>
        )}

        {listQuery.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        ) : listQuery.isError ? (
          <Card className="space-y-3 p-6">
            <p role="alert" className="text-sm text-destructive">
              {getAssessmentErrorMessage(
                listQuery.error,
                "Could not load your assessments.",
              )}
            </p>
            <div>
              <Button variant="outline" onClick={() => listQuery.refetch()}>
                Try again
              </Button>
            </div>
          </Card>
        ) : items.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="font-medium">Nothing is assigned to you yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              When a teacher adds you to an assessment, or you open an
              assessment link while signed in, it appears here.
            </p>
          </Card>
        ) : (
          <div className="space-y-3">
            {items.map((item) => (
              <AssessmentCard
                key={item.memberId}
                item={item}
                nowMs={nowMs}
                opening={begin.isPending && begin.variables === item.memberId}
                onBegin={() => begin.mutate(item.memberId)}
              />
            ))}
          </div>
        )}
      </div>
    </MainLayout>
  );
}
