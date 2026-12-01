import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Building2, MapPin, Users, GitFork, Calendar, AlignLeft } from "lucide-react";
import type { DepartmentDTO } from "@/features/usermanagement/types";

interface DepartmentDetailModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  department: DepartmentDTO | null;
  onEdit?: (department: DepartmentDTO) => void;
}

export function DepartmentDetailModal({
  open,
  onOpenChange,
  department,
  onEdit,
}: DepartmentDetailModalProps) {
  if (!department) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <div className="flex items-center justify-between pr-6">
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Building2 className="h-5 w-5 text-foreground" />
              <span>{department.name}</span>
            </DialogTitle>
            <Badge
              variant="outline"
              className={
                department.isActive !== false
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800"
                  : "bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-400"
              }
            >
              {department.isActive !== false ? "Active" : "Inactive"}
            </Badge>
          </div>
          <DialogDescription>Mã phòng ban: {department.code}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-3 divide-y divide-border/60">
          <div className="grid grid-cols-2 gap-4 text-sm pt-1">
            <div className="space-y-1">
              <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" /> Địa điểm
              </span>
              <p className="font-medium text-foreground">
                {department.locationName || "Chưa gán địa điểm"}
              </p>
            </div>

            <div className="space-y-1">
              <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                <GitFork className="h-3.5 w-3.5" /> Phòng ban trực thuộc
              </span>
              <p className="font-medium text-foreground">
                {department.parentDepartmentName || "Phòng ban cấp cao nhất"}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 text-sm pt-3">
            <div className="space-y-1">
              <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5" /> Người dùng liên kết
              </span>
              <p className="font-medium text-foreground">
                {department.userCount ?? 0} thành viên
              </p>
            </div>

            <div className="space-y-1">
              <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" /> Ngày tạo
              </span>
              <p className="font-medium text-foreground">
                {department.createdAt
                  ? new Date(department.createdAt).toLocaleDateString("vi-VN")
                  : "N/A"}
              </p>
            </div>
          </div>

          {department.description && (
            <div className="pt-3 text-sm space-y-1">
              <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                <AlignLeft className="h-3.5 w-3.5" /> Mô tả
              </span>
              <p className="text-foreground/90 whitespace-pre-wrap leading-relaxed text-xs bg-muted/30 p-2.5 rounded-lg border">
                {department.description}
              </p>
            </div>
          )}
        </div>

        <DialogFooter className="flex items-center justify-between sm:justify-between">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Đóng
          </Button>

          {onEdit && (
            <Button
              type="button"
              className="bg-primary hover:bg-primary/90 text-primary-foreground"
              onClick={() => {
                onOpenChange(false);
                onEdit(department);
              }}
            >
              Chỉnh sửa
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
