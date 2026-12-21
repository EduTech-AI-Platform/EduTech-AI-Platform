import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Button } from "@/shared/components/ui/button";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { PolicyRuleCatalogEditor } from "../../components/PolicyRuleCatalogEditor";
import { usePolicyRuleCatalog } from "../../hooks/usePolicyRuleCatalog";
import { canManagePolicyRules } from "../../utils/policy-context.utils";
import { examPolicyApi } from "../../api/exam-policy.api";

export default function PolicyRuleSettingsPage() {
  const { access, hasGlobalPermission } = usePermissions();
  const catalog = usePolicyRuleCatalog();
  const client = useQueryClient();
  const allowed = canManagePolicyRules(access, hasGlobalPermission);
  return <MainLayout pathName={{ "policy-settings": "Policy Settings", rules: "Rules" }}>
    <Card><CardHeader><CardTitle>Policy Rule Settings</CardTitle></CardHeader><CardContent>
      {!allowed ? <p role="alert">Administrator and global Policy update permission are required.</p>
        : catalog.isPending ? <p role="status">Loading rule catalog...</p>
        : catalog.isError || !catalog.data ? <div role="alert">Unable to load rule catalog.<Button onClick={() => catalog.refetch()}>Retry</Button></div>
        : <PolicyRuleCatalogEditor key={catalog.data.version} initial={catalog.data}
            onReload={() => { void catalog.refetch(); }}
            onSave={async (request) => {
              const result = await examPolicyApi.updateRuleCatalog(request);
              client.setQueryData(["policy-rule-catalog"], result);
              toast.success("Rule catalog saved.");
              return result;
            }} />}
    </CardContent></Card>
  </MainLayout>;
}
