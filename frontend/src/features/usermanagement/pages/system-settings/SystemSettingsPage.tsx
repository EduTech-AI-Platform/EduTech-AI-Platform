import "@/shared/components/form/form-layout.css";
import { PageScaffold } from "@/shared/components/page/PageScaffold";
import { Badge } from "@/shared/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { CvAiSettingsForm } from "@/features/recruitment/components/CvAiSettingsDialog";
import { useLocation } from "react-router-dom";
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
        <TabsList className={canReadAiSettings ? "shrink-0 grid w-full max-w-lg grid-cols-3" : "shrink-0 grid w-full max-w-md grid-cols-2"}>
          <TabsTrigger value="security-controls" className="flex items-center gap-2 cursor-pointer">
            <ShieldAlert className="h-4 w-4" />
            Security &amp; Rate Limits
          </TabsTrigger>
          <TabsTrigger value="password-policy" className="flex items-center gap-2 cursor-pointer">
            <ShieldCheck className="h-4 w-4" />
            Password Policy
          </TabsTrigger>
          {canReadAiSettings && <TabsTrigger value="cv-ai-settings">AI Settings (User &amp; CV)</TabsTrigger>}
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
      </Tabs>
    </PageScaffold>
  );
}
