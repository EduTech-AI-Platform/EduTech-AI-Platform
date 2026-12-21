import "@/shared/components/form/form-layout.css";
import { PageScaffold } from "@/shared/components/page/PageScaffold";
import { Badge } from "@/shared/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import { Bot, ShieldAlert, ShieldCheck } from "lucide-react";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { CvAiSettingsForm } from "@/features/recruitment/components/CvAiSettingsDialog";
import { useLocation } from "react-router-dom";
import { CopilotPolicySettings } from "./components/CopilotPolicySettings";
import { PasswordPolicySettings } from "./components/PasswordPolicySettings";
import { SecurityControlsSettings } from "./components/SecurityControlsSettings";

export default function SystemSettingsPage() {
  const { pathname } = useLocation();
  const { hasGlobalPermission } = usePermissions();
  const canReadAiSettings = hasGlobalPermission("CV_AI_SETTINGS_READ");
  const defaultTab = pathname === "/password-policies" ? "password-policy" : "security-controls";

  return (
    <PageScaffold fill className="app-form-page um-settings-page um-form"
      title="System Management"
      description="Manage platform security and shared AI settings for CV, AI Copilot, Voice, and Dashboard."
      badge={<Badge variant="outline">System Wide</Badge>}
      width="reading"
      pathName={{
        "system-settings": "System Settings",
        "system-management": "System Management",
        "password-policies": "Password Policy",
      }}
    >
      <Tabs key={defaultTab} defaultValue={defaultTab} className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden">
        <TabsList className="shrink-0 flex h-auto min-h-9 w-full max-w-3xl justify-start overflow-x-auto">
          <TabsTrigger value="security-controls" className="flex-none items-center gap-2 cursor-pointer">
            <ShieldAlert className="h-4 w-4" />
            Security &amp; Rate Limits
          </TabsTrigger>
          <TabsTrigger value="password-policy" className="flex-none items-center gap-2 cursor-pointer">
            <ShieldCheck className="h-4 w-4" />
            Password Policy
          </TabsTrigger>
          {canReadAiSettings && <TabsTrigger value="cv-ai-settings" className="flex-none">AI Settings (User &amp; CV)</TabsTrigger>}
          {canReadAiSettings && <TabsTrigger value="copilot-policy" className="flex-none"><Bot className="h-4 w-4" />AI Copilot Policy</TabsTrigger>}
        </TabsList>
        <TabsContent className="min-h-0 flex-1 flex flex-col data-[state=inactive]:hidden" value="security-controls">
          <SecurityControlsSettings />
        </TabsContent>
        <TabsContent className="min-h-0 flex-1 flex flex-col data-[state=inactive]:hidden" value="password-policy">
          <PasswordPolicySettings />
        </TabsContent>
        {canReadAiSettings && (
          <TabsContent className="min-h-0 flex-1 overflow-y-auto pr-1 data-[state=inactive]:hidden" value="cv-ai-settings">
            <CvAiSettingsForm canUpdate={hasGlobalPermission("CV_AI_SETTINGS_UPDATE")} />
          </TabsContent>
        )}
        {canReadAiSettings && (
          <TabsContent className="min-h-0 flex-1 overflow-y-auto pr-1 data-[state=inactive]:hidden" value="copilot-policy">
            <CopilotPolicySettings canUpdate={hasGlobalPermission("CV_AI_SETTINGS_UPDATE")} />
          </TabsContent>
        )}
      </Tabs>
    </PageScaffold>
  );
}
