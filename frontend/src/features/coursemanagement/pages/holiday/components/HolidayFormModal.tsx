import React, { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { CalendarX, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Switch } from "@/shared/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import type {
  HolidayDetailDTO,
  HolidayRequestDTO,
  HolidaySummaryDTO,
} from "../../../types/holiday.types";
import { holidayApi, holidayQueryKeys } from "../../../api/holiday.api";
import { academyBrandApi } from "../../../api/academy-brand.api";

interface HolidayFormModalProps {
  open: boolean;
  onClose: () => void;
  initialData?: HolidaySummaryDTO | HolidayDetailDTO | null;
  onSuccess: () => void;
}

export const HolidayFormModal: React.FC<HolidayFormModalProps> = ({
  open,
  onClose,
  initialData,
  onSuccess,
}) => {
  const queryClient = useQueryClient();
  const isEdit = !!initialData;

  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [academyBrandId, setAcademyBrandId] = useState<number | null>(null);
  const [isActive, setIsActive] = useState(true);

  const [errors, setErrors] = useState<{
    name?: string;
    date?: string;
  }>({});

  // Lookups: Academy Brands
  const { data: brandPage } = useQuery({
    queryKey: ["academy-brands-lookup"],
    queryFn: () => academyBrandApi.getPage({ page: 0, size: 100 }),
    enabled: open,
  });

  const brands = brandPage?.content || [];

  // Reset or Populate form when modal opens
  useEffect(() => {
    if (!open) {
      setErrors({});
      return;
    }

    if (initialData) {
      setName(initialData.name || "");
      setDate(initialData.date || "");
      setAcademyBrandId(initialData.academyBrandId ?? null);
      setIsActive(initialData.isActive ?? true);
    } else {
      setName("");
      // Default date to today in YYYY-MM-DD
      const today = new Date().toISOString().split("T")[0];
      setDate(today);
      setAcademyBrandId(null);
      setIsActive(true);
    }
    setErrors({});
  }, [open, initialData]);

  const validate = (): boolean => {
    const errs: { name?: string; date?: string } = {};

    if (!name.trim()) {
      errs.name = "Holiday name is required.";
    } else if (name.trim().length > 255) {
      errs.name = "Holiday name must not exceed 255 characters.";
    }

    if (!date) {
      errs.date = "Holiday date is required.";
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const mutation = useMutation({
    mutationFn: async (payload: HolidayRequestDTO) => {
      if (isEdit && initialData?.id) {
        return await holidayApi.update(initialData.id, payload);
      }
      return await holidayApi.create(payload);
    },
    onSuccess: (saved) => {
      toast.success(
        isEdit
          ? `Holiday "${saved.name}" updated successfully.`
          : `Holiday "${saved.name}" created successfully.`
      );
      void queryClient.invalidateQueries({ queryKey: holidayQueryKeys.all });
      onSuccess();
      onClose();
    },
    onError: (err: unknown) => {
      let message = "Failed to save holiday.";
      if (isAxiosError(err)) {
        const body = err.response?.data as
          | {
              message?: string;
              data?: Record<string, string | string[]>;
              errors?: Record<string, string | string[]>;
            }
          | undefined;

        if (body?.data && typeof body.data === "object") {
          const firstVal = Object.values(body.data)[0];
          if (Array.isArray(firstVal) && firstVal.length > 0) message = firstVal[0];
          else if (typeof firstVal === "string") message = firstVal;
        } else if (body?.message) {
          message = body.message;
        } else if (body?.errors && typeof body.errors === "object") {
          const firstVal = Object.values(body.errors)[0];
          if (Array.isArray(firstVal) && firstVal.length > 0) message = firstVal[0];
          else if (typeof firstVal === "string") message = firstVal;
        }
      }
      toast.error(message);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mutation.isPending) return;

    if (!validate()) {
      return;
    }

    mutation.mutate({
      name: name.trim(),
      date,
      academyBrandId,
      isActive,
    });
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="sm:max-w-md p-0 gap-0 overflow-hidden">
        {/* Header */}
        <DialogHeader className="p-6 border-b bg-muted/20">
          <div className="flex items-center gap-2 text-primary">
            <CalendarX className="h-5 w-5" />
            <DialogTitle className="text-lg font-bold text-foreground">
              {isEdit ? "Edit Holiday" : "Add Holiday"}
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-foreground mt-1">
            {isEdit
              ? "Update holiday date, applicable campus scope, or active status."
              : "Define a public holiday or non-teaching date to exclude from class schedules."}
          </DialogDescription>
        </DialogHeader>

        {/* Form Body */}
        <form
          id="holiday-form"
          onSubmit={handleSubmit}
          noValidate
          className="p-6 space-y-4"
        >
          {/* Holiday Name */}
          <div className="space-y-1.5">
            <Label htmlFor="holiday-name" className="text-xs font-semibold">
              Holiday Name <span className="text-destructive">*</span>
            </Label>
            <Input
              id="holiday-name"
              value={name}
              placeholder="e.g. Lunar New Year 2027"
              disabled={mutation.isPending}
              maxLength={255}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
              }}
              className={`text-xs h-9 ${errors.name ? "border-destructive focus-visible:ring-destructive" : ""}`}
              required
            />
            {errors.name && (
              <p className="text-[11px] text-destructive">{errors.name}</p>
            )}
          </div>

          {/* Holiday Date */}
          <div className="space-y-1.5">
            <Label htmlFor="holiday-date" className="text-xs font-semibold">
              Date <span className="text-destructive">*</span>
            </Label>
            <Input
              id="holiday-date"
              type="date"
              value={date}
              disabled={mutation.isPending}
              onChange={(e) => {
                setDate(e.target.value);
                if (errors.date) setErrors((prev) => ({ ...prev, date: undefined }));
              }}
              className={`text-xs h-9 font-mono ${errors.date ? "border-destructive focus-visible:ring-destructive" : ""}`}
              required
            />
            {errors.date && (
              <p className="text-[11px] text-destructive">{errors.date}</p>
            )}
          </div>

          {/* Academy Brand Scope */}
          <div className="space-y-1.5">
            <Label htmlFor="holiday-brand" className="text-xs font-semibold">
              Applicable Scope / Campus
            </Label>
            <Select
              value={academyBrandId ? String(academyBrandId) : "ALL"}
              onValueChange={(val) => setAcademyBrandId(val === "ALL" ? null : Number(val))}
              disabled={mutation.isPending}
            >
              <SelectTrigger id="holiday-brand" className="text-xs h-9">
                <SelectValue placeholder="System-wide (All Campuses)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Academy Brands (System-wide)</SelectItem>
                {brands.map((b) => (
                  <SelectItem key={b.id} value={String(b.id)}>
                    [{b.code}] {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-[11px] text-muted-foreground">
              Select a brand for campus-specific holiday, or leave System-wide.
            </p>
          </div>

          {/* Active Status Switch */}
          <div className="flex items-center justify-between rounded-lg border p-3 bg-muted/20">
            <div>
              <Label htmlFor="holiday-is-active" className="text-xs font-semibold cursor-pointer">
                Active Status
              </Label>
              <p className="text-[11px] text-muted-foreground">
                Only active holidays skip class sessions in the calendar generator.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id="holiday-is-active"
                checked={isActive}
                disabled={mutation.isPending}
                onCheckedChange={setIsActive}
              />
              <span className="text-xs font-medium text-foreground">
                {isActive ? "Active" : "Inactive"}
              </span>
            </div>
          </div>
        </form>

        {/* Footer */}
        <DialogFooter className="p-4 border-t bg-muted/10 gap-2 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={mutation.isPending}
            onClick={onClose}
            className="text-xs h-9"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="holiday-form"
            size="sm"
            disabled={mutation.isPending}
            className="text-xs h-9 gap-1.5 font-medium"
          >
            {mutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                Save Holiday
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
