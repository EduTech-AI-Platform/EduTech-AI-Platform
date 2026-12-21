import { useLocation, useNavigate, useParams } from "react-router-dom";
import { attemptApi } from "@/features/testmanagement/api/attempt.api";
import AttemptRunner from "@/features/testmanagement/components/AttemptRunner";

export default function AttemptTakePage() {
  const { assessmentId } = useParams<{ assessmentId: string }>();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  if (!assessmentId) {
    return (
      <main className="p-8">The assessment id is missing from the link.</main>
    );
  }

  const returnPath = pathname.startsWith("/learning-assistant/")
    ? "/learning-assistant"
    : "/my-assessments";

  return <AttemptRunner assessmentId={assessmentId} api={attemptApi}
    onReturn={() => navigate(returnPath, { replace: true })} />;
}
