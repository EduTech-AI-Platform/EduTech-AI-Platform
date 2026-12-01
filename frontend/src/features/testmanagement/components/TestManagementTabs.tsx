import { useNavigate } from "react-router-dom";
import { Tabs, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";

export function TestManagementTabs({ value }: { value: "assessments" | "policies" }) {
  const navigate = useNavigate();
  return <Tabs value={value} onValueChange={(tab) => navigate(tab === "policies" ? "/exam-policies" : "/assessments")}>
    <TabsList aria-label="Test Management"><TabsTrigger value="assessments">Assessments</TabsTrigger><TabsTrigger value="policies">Exam Policies</TabsTrigger></TabsList>
  </Tabs>;
}
