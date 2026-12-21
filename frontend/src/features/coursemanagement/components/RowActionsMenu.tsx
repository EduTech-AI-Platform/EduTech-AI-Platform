import { useState, memo } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { ConfirmDialog } from "@/shared/components/ui/confirmdialog";
import { Button } from "@/shared/components/ui/button";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";

interface RowActionsMenuProps {
  level: "chapter" | "session" | "activity";
  title?: string;
  itemCountInfo?: string;
  onEdit?: () => void;
  onDelete?: () => void;
  disabled?: boolean;
}

function RowActionsMenuComponent({
  level,
  title,
  itemCountInfo,
  onEdit,
  onDelete,
  disabled = false,
}: RowActionsMenuProps) {
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  if (disabled) {
    return null;
  }

  const getConfirmTitle = () => {
    switch (level) {
      case "chapter":
        return `Delete Chapter "${title ?? ""}"?`;
      case "session":
        return `Delete Session ${title ?? ""}?`;
      case "activity":
        return `Delete Activity?`;
    }
  };

  const getConfirmDescription = () => {
    switch (level) {
      case "chapter":
        return itemCountInfo
          ? `This chapter contains ${itemCountInfo}. Deleting this chapter will permanently delete all sessions and activities inside it.`
          : "Are you sure you want to delete this chapter? This action cannot be undone.";
      case "session":
        return itemCountInfo
          ? `This session contains ${itemCountInfo}. Deleting this session will permanently delete all activities inside it.`
          : "Are you sure you want to delete this session? This action cannot be undone.";
      case "activity":
        return "Are you sure you want to delete this activity? This action cannot be undone.";
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-muted-foreground hover:text-foreground focus-visible:ring-1"
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <MoreHorizontal className="h-4 w-4" />
            <span className="sr-only">Actions</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="w-44"
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {level !== "session" && onEdit && (
            <DropdownMenuItem
              onClick={(e) => {
                e.stopPropagation();
                onEdit();
              }}
              className="cursor-pointer gap-2"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Edit {level === "chapter" ? "Chapter" : "Activity"}</span>
            </DropdownMenuItem>
          )}

          {level !== "session" && onEdit && onDelete && <DropdownMenuSeparator />}

          {onDelete && (
            <DropdownMenuItem
              onClick={(e) => {
                e.stopPropagation();
                setDeleteConfirmOpen(true);
              }}
              className="cursor-pointer gap-2 text-destructive focus:text-destructive focus:bg-destructive/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete {level === "chapter" ? "Chapter" : level === "session" ? "Session" : "Activity"}</span>
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <ConfirmDialog
        open={deleteConfirmOpen}
        title={getConfirmTitle()}
        description={getConfirmDescription()}
        confirmLabel="Delete"
        onConfirm={() => {
          onDelete?.();
          setDeleteConfirmOpen(false);
        }}
        onCancel={() => setDeleteConfirmOpen(false)}
      />
    </>
  );
}

export const RowActionsMenu = memo(RowActionsMenuComponent);
