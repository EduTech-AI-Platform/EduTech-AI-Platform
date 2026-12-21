import type { PermissionModuleDTO } from "@/features/usermanagement/types/permission-module";
import { permissionModuleApi } from "@/features/usermanagement/api/permission-module.api";
import { Button } from "@/shared/components/ui/button";
import { useCurrentAccess } from "@/shared/hooks/useCurrentAccess";
import { getApiErrorMessage } from "@/shared/utils/api-error.utils";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Power, PowerOff } from "lucide-react";
import { toast } from "sonner";

export function PermissionModuleStatusActions({ module }: { module: PermissionModuleDTO }) {
  const { data: access } = useCurrentAccess();
  const cache = useQueryClient();
  const active = module.isActive !== false;
  const permission = active ? "PERMISSION_MODULE_DEACTIVATE" : "PERMISSION_MODULE_UPDATE";
  const allowed = access?.globalPermissionCodes.includes(permission) ?? false;

  const mutation = useMutation({
    mutationFn: () => active
      ? permissionModuleApi.deactivate(module.id as number)
      : permissionModuleApi.reactivate(module.id as number),
    onSuccess: async () => {
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["permission-module"] }),
        cache.invalidateQueries({ queryKey: ["permission-catalog"] }),
        cache.invalidateQueries({ queryKey: ["permissions"] }),
      ]);
      toast.success(active ? "Permission module deactivated." : "Permission module reactivated.");
    },
    onError: (error) => toast.error(getApiErrorMessage(error, "Could not update the permission module.")),
  });

  if (!allowed || module.id == null) return null;
  const label = active ? "Deactivate module" : "Reactivate module";

  return (
    <Button
      type="button"
      size="icon"
      variant="outline"
      title={label}
      aria-label={`${label}: ${module.code}`}
      disabled={mutation.isPending}
      onClick={(event) => {
        event.stopPropagation();
        const confirmation = active
          ? `Deactivate ${module.name}? Existing role permissions will remain effective.`
          : `Reactivate ${module.name}?`;
        if (window.confirm(confirmation)) mutation.mutate();
      }}
    >
      {active ? <PowerOff className="size-4 text-destructive" /> : <Power className="size-4" />}
    </Button>
  );
}
