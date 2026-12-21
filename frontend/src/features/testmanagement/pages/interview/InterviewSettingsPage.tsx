import AiSettingsPage from "@/features/interviewmanagement/pages/AiSettingsPage";
import { Bot, Mail } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Link } from "react-router-dom";
import { MainLayout } from "@/shared/components/layout/MainLayout";

export default function InterviewSettingsPage() {
  return (
    <MainLayout pathName={{ "interview-settings": "Interview settings" }}>
      <div className="app-page space-y-5">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Interview settings sections">
          <Button type="button" aria-pressed="true"><Bot />AI settings</Button>
          <Button variant="outline" asChild><Link to="/interview-email-templates"><Mail />Email templates</Link></Button>
        </div>
        <AiSettingsPage />
      </div>
    </MainLayout>
  );
}
