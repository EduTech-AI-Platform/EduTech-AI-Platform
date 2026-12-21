import { useNavigate } from "react-router-dom";
import { Tabs, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";

export function TestManagementTabs({ value }: { value: "assessments" | "policies" }) {
  const navigate = useNavigate();
  return <Tabs className="w-fit max-w-full" value={value} onValueChange={(tab) => navigate(tab === "policies" ? "/quiz-policies" : "/assessments")}>
    <TabsList aria-label="Test Management" className="w-fit max-w-full self-start">
      <TabsTrigger value="assessments" className="flex-none">Assessments</TabsTrigger>
      <TabsTrigger value="policies" className="flex-none">Assessment Policies</TabsTrigger>
    </TabsList>
  </Tabs>;
}
