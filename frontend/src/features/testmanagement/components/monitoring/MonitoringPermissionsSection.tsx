import type { MonitoringPermission, MonitoringPermissionForm } from "@/features/testmanagement/types";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Plus, Trash2 } from "lucide-react";

type MonitoringPermissionsSectionProps = {
  permissions: MonitoringPermissionForm[];
  onChange: (permissions: MonitoringPermissionForm[]) => void;
};

const permissionOptions: Array<{ value: MonitoringPermission; description: string }> = [
  { value: "VIEW", description: "View monitoring sessions" },
  { value: "REVIEW", description: "Review flagged attempts" },
  { value: "CONFIGURE", description: "Manage monitoring settings" },
  { value: "DECIDE", description: "Make review decisions" },
];

export function MonitoringPermissionsSection({ permissions, onChange }: MonitoringPermissionsSectionProps) {
  const updatePermission = (index: number, patch: Partial<MonitoringPermissionForm>) => {
    onChange(permissions.map((permission, permissionIndex) =>
      permissionIndex === index ? { ...permission, ...patch } : permission,
    ));
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div className="space-y-2">
          <CardTitle>Staff permissions</CardTitle>
          <CardDescription>Grant monitoring access to specific user IDs. You can also manage this later.</CardDescription>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onChange([...permissions, { userId: "", permission: "VIEW" }])}
        >
          <Plus className="h-4 w-4" /> Add user
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {permissions.length === 0 ? (
          <p className="rounded-lg border border-dashed p-5 text-sm text-muted-foreground">
            No individual permissions added. Access can be assigned later.
          </p>
        ) : permissions.map((permission, index) => (
          <div key={`${permission.userId}-${index}`} className="grid gap-4 rounded-lg border p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
            <div className="space-y-2">
              <Label htmlFor={`monitoring-permission-user-${index}`}>User ID</Label>
              <Input
                id={`monitoring-permission-user-${index}`}
                type="number"
                min="0"
                step="1"
                value={permission.userId}
                onChange={(event) => updatePermission(index, { userId: event.target.value })}
                placeholder="Enter a user ID"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`monitoring-permission-role-${index}`}>Permission</Label>
              <select
                id={`monitoring-permission-role-${index}`}
                value={permission.permission}
                onChange={(event) => updatePermission(index, { permission: event.target.value as MonitoringPermission })}
                className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                {permissionOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.value} — {option.description}</option>
                ))}
              </select>
            </div>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label={`Remove permission row ${index + 1}`}
              onClick={() => onChange(permissions.filter((_, permissionIndex) => permissionIndex !== index))}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
