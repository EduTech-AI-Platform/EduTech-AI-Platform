import type { PermissionModuleDTO } from "@/features/usermanagement/types/permission-module";
import { AssignModulePermissionsModal } from "@/features/usermanagement/components/permission-module/AssignModulePermissionsModal";
import { PermissionModuleStatusActions } from "@/features/usermanagement/components/permission-module/PermissionModuleStatusActions";
import { Button } from "@/shared/components/ui/button";
import { useCurrentAccess } from "@/shared/hooks/useCurrentAccess";
import { KeyRound } from "lucide-react";
import { useState } from "react";

export function PermissionModuleRowActions({ module }: { module: PermissionModuleDTO }) {
  const { data: access } = useCurrentAccess();
  const [open, setOpen] = useState(false);
  const canUpdate = access?.globalPermissionCodes.includes("PERMISSION_UPDATE") ?? false;
  const active = module.isActive !== false;

  return (
    <div className="flex items-center justify-end gap-1.5">
      {canUpdate && module.id != null && (
        <Button
          type="button"
          size="icon"
          variant="outline"
          title={active ? "Manage permissions" : "Reactivate this module to manage permissions"}
          aria-label={`Manage permissions: ${module.code}`}
          disabled={!active}
          onClick={(event) => {
            event.stopPropagation();
            setOpen(true);
          }}
        >
          <KeyRound className="size-4" aria-hidden="true" />
        </Button>
      )}
      <PermissionModuleStatusActions module={module} />
      {canUpdate && module.id != null && (
        <AssignModulePermissionsModal module={module} open={open} onOpenChange={setOpen} />
      )}
    </div>
  );
}
