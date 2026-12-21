import { useFormValidation } from "@/shared/validation/useFormValidation";
import { FormValidationSummary } from "@/shared/validation/FormValidationSummary";
import { getServerFieldErrors } from "@/shared/validation/form-validation";
import { getApiErrorMessage } from "@/shared/utils/api-error.utils";
import { FieldError } from "@/shared/components/datatable/modal/form/FieldError";
import { locationRules } from "../../../validation/organization.validation";
import type { LocationDTO } from "@/features/usermanagement/types";
import { FormActions, FormBody, FormFrame } from "@/shared/components/form/FormLayout";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import React, { useEffect, useState } from "react";

interface LocationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  location?: LocationDTO | null;
  prefill?: Partial<LocationDTO> | null;
  prefilledFields?: string[];
  onSubmit: (data: LocationDTO) => Promise<void>;
  loading?: boolean;
}

export function LocationModal({
  open,
  onOpenChange,
  location,
  prefill,
  prefilledFields,
  onSubmit,
  loading = false,
}: LocationModalProps) {
  const isEdit = !!location?.id;

  const [locationCode, setLocationCode] = useState("");
  const [locationName, setLocationName] = useState("");
  const [address, setAddress] = useState("");
  const validation = useFormValidation();
  const { setErrors } = validation;

  useEffect(() => {
    if (open) {
      if (location) {
        setLocationCode(location.locationCode ?? "");
        setLocationName(location.locationName ?? "");
        setAddress(location.address ?? "");
      } else {
        setLocationCode(prefill?.locationCode ?? "");
        setLocationName(prefill?.locationName ?? "");
        setAddress(prefill?.address ?? "");
      }
      setErrors({});
    }
  }, [open, location, prefill, setErrors]);

  const prefilledInputClass = (field: string) => prefilledFields?.includes(field) ? "ring-2 ring-primary/40" : undefined;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const root = e.currentTarget as HTMLFormElement;
    if (loading || !validation.check({ locationCode, locationName, address }, locationRules, root)) return;

    try {
    await onSubmit({
      ...(location ?? {}),
      locationCode: locationCode.trim(),
      locationName: locationName.trim(),
      address: address.trim(),
      isActive: location?.isActive ?? true,
    });
    } catch (error) {
      const fields = getServerFieldErrors(error);
      validation.setErrors(Object.keys(fields).length ? fields : { _form: [getApiErrorMessage(error, "Could not save. Please retry.")] });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md um-form app-form-dialog">
        <FormFrame onSubmit={handleSubmit}><DialogHeader>
            <DialogTitle>{isEdit ? "Edit Location" : "Create Location"}</DialogTitle>
            <DialogDescription>
              {isEdit
                ? "Update location information in the system."
                : "Fill in the details below to create a new location."}
            </DialogDescription>
          </DialogHeader><FormBody tabIndex={-1} className="px-1"><FormValidationSummary errors={validation.errors} />

          <div className="space-y-4 py-4">
            <div className="space-y-1.5">
              <Label htmlFor="locationCode" className="text-sm font-medium">
                Location Code <span className="text-destructive">*</span>
              </Label>
              <Input name="locationCode" aria-invalid={!!validation.errors["locationCode"]?.length} aria-describedby={validation.errors["locationCode"]?.length ? "locationCode-error" : undefined} maxLength={locationRules["locationCode"]?.maxLength}
                id="locationCode"
                placeholder="e.g. HN-01, HCM-TRAINING..."
                value={locationCode}
                data-copilot-prefilled={prefilledFields?.includes("locationCode") ? "true" : undefined}
                className={prefilledInputClass("locationCode")}
                onChange={(e) => { setLocationCode(e.target.value); validation.clear("locationCode"); }}
                disabled={loading}
              /><FieldError id="locationCode-error" errors={validation.errors["locationCode"]} />

            </div>

            <div className="space-y-1.5">
              <Label htmlFor="locationName" className="text-sm font-medium">
                Location Name <span className="text-destructive">*</span>
              </Label>
              <Input name="locationName" aria-invalid={!!validation.errors["locationName"]?.length} aria-describedby={validation.errors["locationName"]?.length ? "locationName-error" : undefined} maxLength={locationRules["locationName"]?.maxLength}
                id="locationName"
                placeholder="e.g. Hanoi, Hoa Lac, Da Nang..."
                value={locationName}
                data-copilot-prefilled={prefilledFields?.includes("locationName") ? "true" : undefined}
                className={prefilledInputClass("locationName")}
                onChange={(e) => { setLocationName(e.target.value); validation.clear("locationName"); }}
                disabled={loading}
              /><FieldError id="locationName-error" errors={validation.errors["locationName"]} />

            </div>

            <div className="space-y-1.5">
              <Label htmlFor="address" className="text-sm font-medium">
                Address
              </Label>
              <Textarea name="address" aria-invalid={!!validation.errors["address"]?.length} aria-describedby={validation.errors["address"]?.length ? "address-error" : undefined} maxLength={locationRules["address"]?.maxLength}
                id="address"
                placeholder="e.g. Hoa Lac Hi-tech Park, Hanoi"
                value={address}
                data-copilot-prefilled={prefilledFields?.includes("address") ? "true" : undefined}
                className={prefilledInputClass("address")}
                onChange={(e) => { setAddress(e.target.value); validation.clear("address"); }}
                disabled={loading}
                rows={3}
              /><FieldError id="address-error" errors={validation.errors["address"]} />
            </div>
          </div>

          </FormBody><FormActions>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="bg-primary hover:bg-primary/90 text-primary-foreground"
              disabled={loading}
            >
              {loading ? "Saving..." : isEdit ? "Save Changes" : "Create Location"}
            </Button>
          </FormActions></FormFrame>
      </DialogContent>
    </Dialog>
  );
}
