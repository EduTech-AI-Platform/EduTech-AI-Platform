import { useState, type FormEvent } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import type { PolicyCreateRequest, PolicyScope } from "../types/exam-policy";
import { policyDescriptionError, policyNameError } from "../utils/exam-policy.utils";
import { usePolicyUnsavedChanges } from "../hooks/usePolicyUnsavedChanges";

export function PolicyCreationDialog({ request, pending, error, assign = false, onSubmit, onCancel }: {
  request: PolicyCreateRequest; pending: boolean; error?: string; assign?: boolean;
  onSubmit: (request: PolicyCreateRequest) => void; onCancel: () => void;
}) {
  const [name, setName] = useState(request.name);
  const [description, setDescription] = useState(request.description);
  const [scope, setScope] = useState<PolicyScope>(request.ownerScope);
  const [nameTouched, setNameTouched] = useState(false);
  const nameError = nameTouched ? policyNameError(name) : undefined;
  const descriptionError = policyDescriptionError(description);
  const nameMessage = nameError || (name.length === 255 ? "Policy name must not exceed 255 characters." : undefined);
  const descriptionMessage = descriptionError || (description.length === 500 ? "Description must not exceed 500 characters." : undefined);
  const dirty = name !== request.name || description !== request.description || scope !== request.ownerScope;
  usePolicyUnsavedChanges(dirty);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    event.stopPropagation();
    setNameTouched(true);
    if (policyNameError(name) || descriptionError) return;
    onSubmit({ ...request, name: name.trim(), description: description.trim(), ownerScope: scope });
  };
  return <Dialog open onOpenChange={(open) => { if (!open && !pending) onCancel(); }}><DialogContent className="max-h-[90vh] overflow-y-auto text-sm sm:max-w-lg">
    <DialogHeader><DialogTitle>New policy details</DialogTitle><DialogDescription>Your configuration is preserved. Name the separate policy for tenant {request.tenantId}. {assign ? "The new policy will be assigned to this assessment immediately." : "The new policy will be saved as DRAFT."}</DialogDescription></DialogHeader>
    <form onSubmit={submit} noValidate className="min-w-0 space-y-4">
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <fieldset disabled={pending} className="min-w-0 space-y-4">
        <div className="grid gap-2"><Label className="font-normal" htmlFor="new-policy-name">New policy name</Label><Input autoFocus id="new-policy-name" required maxLength={255} value={name} aria-invalid={!!nameError} aria-describedby={nameMessage ? "new-policy-name-error" : undefined} onChange={(event) => { setNameTouched(true); setName(event.target.value.slice(0, 255)); }} placeholder="For example: Java assessment with three attempts" />
          {nameMessage && <p id="new-policy-name-error" role={nameError ? "alert" : "status"} className="text-sm text-destructive">{nameMessage}</p>}<p className="text-sm text-muted-foreground">{name.length}/255 characters</p></div>
        <div className="grid gap-2"><Label className="font-normal" htmlFor="new-policy-description">New policy description</Label><Textarea id="new-policy-description" maxLength={500} className="field-sizing-fixed h-24 max-h-40 resize-y overflow-y-auto text-sm" rows={3} value={description} aria-invalid={!!descriptionError} aria-describedby={descriptionMessage ? "new-policy-description-error" : undefined} onChange={(event) => setDescription(event.target.value.slice(0, 500))} />
          {descriptionMessage && <p id="new-policy-description-error" role={descriptionError ? "alert" : "status"} className="text-sm text-destructive">{descriptionMessage}</p>}<p className="text-sm text-muted-foreground">{description.length}/500 characters</p></div>
        <div className="grid gap-2"><Label className="font-normal" htmlFor="new-policy-scope">Policy scope</Label><select id="new-policy-scope" className="h-9 rounded-md border border-input bg-background px-3 text-sm" value={scope} onChange={(event) => setScope(event.target.value as PolicyScope)}><option value="ORGANIZATION">Organization</option><option value="PERSONAL">Personal</option></select></div>
      </fieldset>
      <DialogFooter className="sm:flex-wrap"><Button type="button" variant="outline" disabled={pending} onClick={onCancel}>Back</Button><Button type="submit" disabled={pending || !!policyNameError(name) || !!descriptionError}>{pending ? "Saving..." : assign ? "Create and assign policy" : "Create policy"}</Button></DialogFooter>
    </form>
  </DialogContent></Dialog>;
}
