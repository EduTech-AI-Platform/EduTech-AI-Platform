import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { resolveInstructorGradingAssignment } from "@/features/testmanagement/api/peer_review_http.api";
import { candidatePaths } from "@/features/testmanagement/utils/candidatePaths";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";

/** Opens an existing session allocation without creating a grading request. */
export default function AttemptRubricGradingRedirect() {
  const { assessmentId = "", linkId = "", attemptId = "" } = useParams();
  const navigate = useNavigate();
  const resolver = useQuery({
    queryKey: ["instructor-grading-assignment", assessmentId, linkId, attemptId],
    queryFn: () => resolveInstructorGradingAssignment(assessmentId, attemptId, linkId),
    enabled: Boolean(assessmentId && linkId && attemptId),
    retry: false,
    gcTime: 0,
  });

  useEffect(() => {
    if (!resolver.data) return;
    const returnTo = candidatePaths.link(assessmentId, linkId);
    navigate(`/peer-reviews/instructor/${encodeURIComponent(resolver.data)}?${new URLSearchParams({ returnTo })}`, { replace: true });
  }, [resolver.data, assessmentId, linkId, navigate]);

  return (
    <MainLayout pathName={{ candidates: "Candidates", attempts: "Attempt review", grade: "Instructor grading" }}>
      <Card className="mx-auto mt-6 max-w-xl">
        <CardContent className="space-y-4 pt-6">
          {resolver.isError ? (
            <>
              <p role="alert" className="text-sm text-destructive">
                Could not open instructor grading: {resolver.error.message}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => void resolver.refetch()}>Try again</Button>
                <Button variant="ghost" asChild>
                  <Link to={candidatePaths.link(assessmentId, linkId)}>Back to candidates</Link>
                </Button>
              </div>
            </>
          ) : (
            <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Preparing instructor grading…
            </p>
          )}
        </CardContent>
      </Card>
    </MainLayout>
  );
}
