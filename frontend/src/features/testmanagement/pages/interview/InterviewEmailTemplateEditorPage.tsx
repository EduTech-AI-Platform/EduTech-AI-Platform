import { useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { interviewEmailTemplateApi } from "@/features/testmanagement/api/interview-email-template.api";
import { PageScaffold } from "@/shared/components/page/PageScaffold";
import { InterviewEmailTemplates } from "./InterviewEmailTemplates";

export default function InterviewEmailTemplateEditorPage() {
  const { variant: rawVariant, version: rawVersion } = useParams();
  const editing = !!rawVariant && !!rawVersion;
  const variant = Number(rawVariant), version = Number(rawVersion);
  const navigate = useNavigate();
  const query = useQuery({ queryKey: ["email-template-edit", variant, version], queryFn: async () => {
    const versions = await interviewEmailTemplateApi.versions(variant);
    const selected = versions.find(item => item.version === version);
    if (!selected) throw new Error("Template not found");
    return selected;
  }, enabled: editing && (variant === 1 || variant === 2) && version > 0, retry: false });
  return <PageScaffold title={editing ? "Edit email template" : "Create email template"} description="Save a draft and review it before applying." pathName={{ "interview-email-templates": "Email templates" }}>
    {editing && query.isLoading ? <p>Loading template…</p> : editing && (!query.data || query.isError) ? <p role="alert">Could not load this template.</p> : <InterviewEmailTemplates initial={query.data ? { variant, subject: query.data.subject, body: query.data.body } : undefined} onBack={() => navigate("/interview-email-templates")} onSaved={(kind, savedVersion) => navigate(`/interview-email-templates/${kind}/${savedVersion}`)} />}
  </PageScaffold>;
}
