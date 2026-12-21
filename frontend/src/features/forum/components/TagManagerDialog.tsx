import { useState } from "react";
import { Check, Pencil, Plus, Tags, Trash2, X } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Badge } from "@/shared/components/ui/badge";
import type { TagResponse } from "../types/forum.types";

interface TagManagerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tags: TagResponse[];
  isCreating: boolean;
  isUpdating?: boolean;
  isDeleting?: boolean;
  onCreateTag: (name: string) => Promise<void>;
  onUpdateTag: (id: number, name: string) => Promise<void>;
  onDeleteTag: (id: number) => Promise<void>;
}

export function TagManagerDialog({
  open,
  onOpenChange,
  tags,
  isCreating,
  isUpdating = false,
  isDeleting = false,
  onCreateTag,
  onUpdateTag,
  onDeleteTag,
}: TagManagerDialogProps) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [editingTagId, setEditingTagId] = useState<number | null>(null);
  const [editingName, setEditingName] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Vui lòng nhập tên tag.");
      return;
    }
    if (trimmed.length > 50) {
      setError("Tên tag tối đa 50 ký tự.");
      return;
    }
    setError(null);
    try {
      await onCreateTag(trimmed);
      setName("");
    } catch {
      // Error toast is already handled by createTagMutation.onError
    }
  };

  const handleSaveEdit = async (tagId: number) => {
    const trimmed = editingName.trim();
    if (!trimmed) {
      setError("Tên tag không được để trống.");
      return;
    }
    if (trimmed.length > 50) {
      setError("Tên tag tối đa 50 ký tự.");
      return;
    }
    setError(null);
    try {
      await onUpdateTag(tagId, trimmed);
      setEditingTagId(null);
      setEditingName("");
    } catch {
      // Error toast is already handled by updateTagMutation.onError
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Tags className="h-5 w-5 text-blue-600" />
            Quản lý danh mục Tag
          </DialogTitle>
          <DialogDescription>
            Thêm, sửa hoặc xóa mềm tag cho diễn đàn. Hệ thống tự chuẩn hóa slug không dấu cho URL.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="flex gap-2">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ví dụ: Spring Boot, PostgreSQL, Docker..."
              maxLength={50}
              disabled={isCreating}
            />
            <Button type="submit" disabled={isCreating}>
              <Plus className="mr-1 h-4 w-4" />
              {isCreating ? "Đang tạo..." : "Thêm tag"}
            </Button>
          </div>
          {error && <p className="text-xs text-destructive">{error}</p>}
        </form>

        <div className="mt-2 space-y-2">
          <p className="text-xs font-medium text-muted-foreground">
            Danh sách hiện có ({tags.length})
          </p>
          {tags.length === 0 ? (
            <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">
              Chưa có tag nào.
            </p>
          ) : (
            <div className="max-h-72 space-y-1.5 overflow-y-auto rounded-md border p-2.5">
              {tags.map((tag) => {
                const isEditing = editingTagId === tag.id;
                return (
                  <div
                    key={tag.id}
                    className="flex items-center justify-between gap-2 rounded-md bg-muted/40 px-3 py-1.5 text-sm"
                  >
                    {isEditing ? (
                      <div className="flex flex-1 items-center gap-1.5">
                        <Input
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          maxLength={50}
                          disabled={isUpdating}
                          className="h-8 text-xs"
                        />
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-emerald-600"
                          disabled={isUpdating}
                          onClick={() => handleSaveEdit(tag.id)}
                          title="Lưu"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          disabled={isUpdating}
                          onClick={() => {
                            setEditingTagId(null);
                            setEditingName("");
                          }}
                          title="Hủy"
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ) : (
                      <>
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="truncate font-medium">{tag.name}</span>
                          <Badge variant="outline" className="shrink-0 font-mono text-[11px]">
                            #{tag.slug}
                          </Badge>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-muted-foreground hover:text-foreground"
                            disabled={isUpdating || isDeleting}
                            onClick={() => {
                              setError(null);
                              setEditingTagId(tag.id);
                              setEditingName(tag.name);
                            }}
                            title="Sửa tag"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-destructive hover:bg-destructive/10 hover:text-destructive"
                            disabled={isUpdating || isDeleting}
                            onClick={() => {
                              if (window.confirm(`Xóa mềm tag "${tag.name}"?`)) {
                                void onDeleteTag(tag.id);
                              }
                            }}
                            title="Xóa tag"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
