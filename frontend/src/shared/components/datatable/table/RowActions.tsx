import { Eye, Pen, Trash2 } from "lucide-react";
import ActionButton from "../common/ActionButton";
import { PermissionGate } from "@/shared/components/PermissionGate";

interface RowActionsProps {
  row: any;
  onView: (row: any) => void;
  onEdit: (row: any) => void;
  onDelete: (row: any) => void;
  canView?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  viewPermission?: string;
  editPermission?: string;
  deletePermission?: string;
}

export function RowActions({
  row,
  onView,
  onEdit,
  onDelete,
  canView = true,
  canEdit = true,
  canDelete = true,
  viewPermission,
  editPermission,
  deletePermission,
}: RowActionsProps) {
  return (
    <>
      {canView && (
        <PermissionGate permission={viewPermission}>
          <ActionButton
            onClick={() => onView(row)}
            tooltip="View detail"
            icon={<Eye size={10} className="text-gray-500" />}
          />
        </PermissionGate>
      )}
      {canEdit && (
        <PermissionGate permission={editPermission}>
          <ActionButton
            onClick={() => onEdit(row)}
            tooltip="Edit"
            icon={<Pen size={10} className="text-gray-500" />}
          />
        </PermissionGate>
      )}
      {canDelete && (
        <PermissionGate permission={deletePermission}>
          <ActionButton
            onClick={() => onDelete(row)}
            tooltip="Delete"
            icon={<Trash2 size={10} className="text-red-500" />}
          />
        </PermissionGate>
      )}
    </>
  );
}