import { candidatePaths } from "@/features/testmanagement/utils/candidatePaths";
import { Navigate, useParams } from "react-router-dom";

export function LegacyLinkRedirect() {
  const { id = "", linkId = "" } = useParams<{ id: string; linkId: string }>();
  return <Navigate replace to={candidatePaths.link(id, linkId)} />;
}

export function LegacyAttemptRedirect() {
  const {
    id = "",
    linkId = "",
    attemptId = "",
  } = useParams<{ id: string; linkId: string; attemptId: string }>();
  return (
    <Navigate replace to={candidatePaths.attempt(id, linkId, attemptId)} />
  );
}

export function AttemptsParentRedirect() {
  const { assessmentId = "", linkId = "" } = useParams<{
    assessmentId: string;
    linkId: string;
  }>();
  return <Navigate replace to={candidatePaths.link(assessmentId, linkId)} />;
}
