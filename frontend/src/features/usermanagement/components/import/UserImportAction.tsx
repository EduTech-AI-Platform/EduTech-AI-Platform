import { Button } from "@/shared/components/ui/button";
import { PermissionGate } from "@/shared/components/PermissionGate";
import { Upload } from "lucide-react";
import { useNavigate } from "react-router-dom";

export function UserImportAction({ departmentId, disabled = false, appearance = "default" }: { departmentId?: number; disabled?: boolean; appearance?: "default" | "toolbar" }) {
  const navigate = useNavigate();
  return (
    <PermissionGate permissions={["USER_IMPORT", "USER_ASSIGN_ROLE"]} requireAll>
      <Button variant={appearance === "toolbar" ? "secondary" : "outline"} size={appearance === "toolbar" ? "default" : "sm"} aria-label="Import users" disabled={disabled} onClick={() => navigate(departmentId ? `/users/import?departmentId=${departmentId}` : "/users/import")}>
        <Upload className={appearance === "toolbar" ? "h-4 w-4" : "mr-2 h-4 w-4"} />
        {appearance === "toolbar" ? "Import" : "Import users"}
      </Button>
    </PermissionGate>
  );
}

