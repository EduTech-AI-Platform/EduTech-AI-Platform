import "@/shared/components/form/form-layout.css";
import { PageScaffold } from "@/shared/components/page/PageScaffold";
import { Badge } from "@/shared/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { useLocation } from "react-router-dom";
import { PasswordPolicySettings } from "./components/PasswordPolicySettings";
import { SecurityControlsSettings } from "./components/SecurityControlsSettings";

export default function SystemSettingsPage() {
  const { pathname } = useLocation();
  const defaultTab = pathname === "/password-policies" ? "password-policy" : "security-controls";

  return (
    <PageScaffold fill className="app-form-page um-settings-page um-form"
      title="System Management"
      description="Centralized platform configurations, security controls, API rate limits, and password policies."
      badge={<Badge variant="outline">System Wide</Badge>}
      width="reading"
      pathName={{
        "system-settings": "System Settings",
        "system-management": "System Management",
        "password-policies": "Password Policy",
      }}
    >
      <Tabs key={defaultTab} defaultValue={defaultTab} className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden">
        <TabsList className="shrink-0 grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="security-controls" className="flex items-center gap-2 cursor-pointer">
            <ShieldAlert className="h-4 w-4" />
            Security &amp; Rate Limits
          </TabsTrigger>
          <TabsTrigger value="password-policy" className="flex items-center gap-2 cursor-pointer">
            <ShieldCheck className="h-4 w-4" />
            Password Policy
          </TabsTrigger>
        </TabsList>
        <TabsContent className="min-h-0 flex-1 flex flex-col data-[state=inactive]:hidden" value="security-controls">
          <SecurityControlsSettings />
        </TabsContent>
        <TabsContent className="min-h-0 flex-1 flex flex-col data-[state=inactive]:hidden" value="password-policy">
          <PasswordPolicySettings />
        </TabsContent>
      </Tabs>
    </PageScaffold>
  );
}
