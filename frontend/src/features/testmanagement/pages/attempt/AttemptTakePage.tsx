import { useParams } from "react-router-dom";
import { attemptApi } from "@/features/testmanagement/api/attempt.api";
import AttemptRunner from "@/features/testmanagement/components/AttemptRunner";

export default function AttemptTakePage() {
  const { assessmentId } = useParams<{ assessmentId: string }>();

  if (!assessmentId) {
    return (
      <main className="p-8">The assessment id is missing from the link.</main>
    );
  }

  return <AttemptRunner assessmentId={assessmentId} api={attemptApi} />;
}
