import { useFormValidation } from "@/shared/validation/useFormValidation";
import { FormValidationSummary } from "@/shared/validation/FormValidationSummary";
import { getServerFieldErrors } from "@/shared/validation/form-validation";
import { getApiErrorMessage } from "@/shared/utils/api-error.utils";
import { FieldError } from "@/shared/components/datatable/modal/form/FieldError";
import { departmentRules } from "../../../validation/organization.validation";
import type { DepartmentDTO, LocationDTO } from "@/features/usermanagement/types";
import { FormActions, FormBody, FormFrame } from "@/shared/components/form/FormLayout";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, } from "@/shared/components/ui/select";
import { Textarea } from "@/shared/components/ui/textarea";
import { buildTreeHierarchy, formatTreeOptionLabel, getDescendantIds, } from "@/shared/utils/tree.utils";
import React, { useEffect, useState } from "react";

interface DepartmentModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  department?: DepartmentDTO | null;
  locations: LocationDTO[];
  departments: DepartmentDTO[];
  defaultLocationId?: number | null;
  onSubmit: (data: DepartmentDTO) => Promise<void>;
  loading?: boolean;
}

export function DepartmentModal({
  open,
  onOpenChange,
  department,
  locations,
  departments,
  defaultLocationId,
  onSubmit,
  loading = false,
}: DepartmentModalProps) {
  const isEdit = !!department?.id;

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [locationId, setLocationId] = useState<string>("");
  const [parentDepartmentId, setParentDepartmentId] = useState<string>("");
  const validation = useFormValidation();
  const { setErrors } = validation;

  useEffect(() => {
    if (open) {
      if (department) {
        setCode(department.code ?? "");
        setName(department.name ?? "");
        setDescription(department.description ?? "");
        setLocationId(department.locationId ? String(department.locationId) : "");
        setParentDepartmentId(
          department.parentDepartmentId ? String(department.parentDepartmentId) : "",
        );
      } else {
        setCode("");
        setName("");
        setDescription("");
        setLocationId(defaultLocationId ? String(defaultLocationId) : "");
        setParentDepartmentId("");
      }
      setErrors({});
    }
  }, [open, department, defaultLocationId, setErrors]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const root = e.currentTarget as HTMLFormElement;
    if (loading || !validation.check({ code, name, description, locationId, parentDepartmentId }, departmentRules, root)) return;

    try {
    await onSubmit({
      ...(department ?? {}),
      code: code.trim(),
      name: name.trim(),
      description: description.trim(),
      locationId: locationId ? Number(locationId) : null,
      parentDepartmentId: parentDepartmentId ? Number(parentDepartmentId) : null,
      isActive: department?.isActive ?? true,
    });
    } catch (error) {
      const fields = getServerFieldErrors(error);
      validation.setErrors(Object.keys(fields).length ? fields : { _form: [getApiErrorMessage(error, "Could not save. Please retry.")] });
    }
  };

  // Build tree and exclude self & descendants from parent candidates to prevent circular references
  const { flattenedNodes, nodeMap } = buildTreeHierarchy(departments, "id", "name");
  const cyclicIds = department?.id ? getDescendantIds(department.id, nodeMap) : new Set<string>();
  if (department?.id) cyclicIds.add(String(department.id));

  const parentCandidates = flattenedNodes
    .filter((n) => !cyclicIds.has(String(n.id)))
    .map((n) => ({
      id: n.id,
      label: formatTreeOptionLabel(n.label, n.depth),
    }));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg um-form app-form-dialog">
        <FormFrame onSubmit={handleSubmit}><DialogHeader>
            <DialogTitle>{isEdit ? "Chỉnh sửa phòng ban" : "Thêm mới phòng ban"}</DialogTitle>
            <DialogDescription>
              {isEdit
                ? "Cập nhật thông tin phòng ban trong hệ thống"
                : "Điền thông tin bên dưới để tạo phòng ban mới"}
            </DialogDescription>
          </DialogHeader><FormBody tabIndex={-1} className="px-1"><FormValidationSummary errors={validation.errors} />

          <div className="space-y-4 py-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="code" className="text-sm font-medium">
                  Mã phòng ban <span className="text-destructive">*</span>
                </Label>
                <Input name="code" aria-invalid={!!validation.errors["code"]?.length} aria-describedby={validation.errors["code"]?.length ? "code-error" : undefined} maxLength={departmentRules["code"]?.maxLength}
                  id="code"
                  placeholder="VD: IT-HN, JAVA, REACT..."
                  value={code}
                  onChange={(e) => { setCode(e.target.value); validation.clear("code"); }}
                  disabled={loading}
                /><FieldError id="code-error" errors={validation.errors["code"]} />

              </div>

              <div className="space-y-1.5">
                <Label htmlFor="name" className="text-sm font-medium">
                  Tên phòng ban <span className="text-destructive">*</span>
                </Label>
                <Input name="name" aria-invalid={!!validation.errors["name"]?.length} aria-describedby={validation.errors["name"]?.length ? "name-error" : undefined} maxLength={departmentRules["name"]?.maxLength}
                  id="name"
                  placeholder="VD: Information Technology..."
                  value={name}
                  onChange={(e) => { setName(e.target.value); validation.clear("name"); }}
                  disabled={loading}
                /><FieldError id="name-error" errors={validation.errors["name"]} />

              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="location" className="text-sm font-medium">
                  Location (Địa điểm)
                </Label>
                <Select name="locationId"
                  value={locationId}
                  onValueChange={(val) => setLocationId(val === "none" ? "" : val)}
                  disabled={loading}
                >
                  <SelectTrigger id="location" className="w-full">
                    <SelectValue placeholder="Chọn địa điểm" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">-- Không chọn --</SelectItem>
                    {locations.map((loc) => (
                      <SelectItem key={loc.id} value={String(loc.id)}>
                        {loc.locationName || loc.locationCode}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select><FieldError id="locationId-error" errors={validation.errors["locationId"]} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="parentDept" className="text-sm font-medium">
                  Phòng ban cha
                </Label>
                <Select name="parentDepartmentId"
                  value={parentDepartmentId}
                  onValueChange={(val) => setParentDepartmentId(val === "none" ? "" : val)}
                  disabled={loading}
                >
                  <SelectTrigger id="parentDept" className="w-full">
                    <SelectValue placeholder="Chọn phòng ban cha" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">-- Không có (Phòng ban cấp cao nhất / Root) --</SelectItem>
                    {parentCandidates.map((d) => (
                      <SelectItem key={d.id} value={String(d.id)}>
                        {d.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select><FieldError id="parentDepartmentId-error" errors={validation.errors["parentDepartmentId"]} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="description" className="text-sm font-medium">
                Mô tả
              </Label>
              <Textarea name="description" aria-invalid={!!validation.errors["description"]?.length} aria-describedby={validation.errors["description"]?.length ? "description-error" : undefined} maxLength={departmentRules["description"]?.maxLength}
                id="description"
                placeholder="Mô tả chức năng, nhiệm vụ phòng ban..."
                value={description}
                onChange={(e) => { setDescription(e.target.value); validation.clear("description"); }}
                disabled={loading}
                rows={3}
              /><FieldError id="description-error" errors={validation.errors["description"]} />
            </div>
          </div>

          </FormBody><FormActions>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              className="bg-primary hover:bg-primary/90 text-primary-foreground"
              disabled={loading}
            >
              {loading ? "Đang lưu..." : isEdit ? "Lưu thay đổi" : "Tạo phòng ban"}
            </Button>
          </FormActions></FormFrame>
      </DialogContent>
    </Dialog>
  );
}
