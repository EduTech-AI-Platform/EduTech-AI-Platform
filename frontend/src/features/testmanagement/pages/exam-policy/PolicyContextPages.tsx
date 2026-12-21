import { Navigate, useLocation, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/shared/components/ui/button";
import { examPolicyApi } from "../../api/exam-policy.api";
import { policyContexts } from "../../utils/policy-context.utils";
import ExamPolicyListPage from "./ExamPolicyListPage";
import ExamPolicyEditorPage from "./ExamPolicyEditorPage";

export function InterviewPolicyListPage() { return <ExamPolicyListPage targetType="INTERVIEW" />; }
export function InterviewPolicyEditorPage() { return <ExamPolicyEditorPage targetType="INTERVIEW" />; }

export function LegacyPolicyRedirect() {
  const { id } = useParams();
  const location = useLocation();
  const query = useQuery({ queryKey: ["exam-policies", "detail", id],
    queryFn: () => examPolicyApi.getById(id!), enabled: !!id, retry: false });
  if (id && query.isPending) return <p role="status">Loading policy...</p>;
  if (id && query.isError) return <div role="alert">Unable to load policy.<Button onClick={() => query.refetch()}>Retry</Button></div>;
  const target = query.data?.targetType ?? "QUIZ";
  const suffix = id ? "/" + id : location.pathname.endsWith("/create") ? "/create" : "";
  return <Navigate replace to={policyContexts[target].basePath + suffix + location.search} />;
}
