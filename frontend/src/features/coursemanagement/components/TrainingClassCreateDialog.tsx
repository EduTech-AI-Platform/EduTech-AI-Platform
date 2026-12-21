import { TrainingClassForm } from "./TrainingClassForm";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import type { ValidationErrorResponse } from "@/shared/types/common/error";
import { extractApiErrorMessage } from "@/shared/utils/error.utils";
import { trainingClassApi, trainingClassQueryKeys } from "../api/training-class.api";
import type { TrainingClassCreateDTO, TrainingClassDetailDTO } from "../types/training-class.types";

interface Props {
  onClose: () => void;
  onCreated: (item: TrainingClassDetailDTO) => void;
}

export function TrainingClassCreateDialog({ onClose, onCreated }: Props) {
  const client = useQueryClient();
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [message, setMessage] = useState("");
  const mutation = useMutation({
    mutationFn: (payload: TrainingClassCreateDTO) => trainingClassApi.createClass(payload),
    onSuccess: async (item) => {
      client.setQueryData(trainingClassQueryKeys.detail(item.id), item);
      await client.invalidateQueries({ queryKey: trainingClassQueryKeys.lists });
      onCreated(item);
    },
    onError: (error: unknown) => {
      const body = isAxiosError<ValidationErrorResponse>(error) ? error.response?.data : undefined;
      setErrors(body?.errors ?? body?.data ?? {});
      setMessage(extractApiErrorMessage(error, "Failed to create class."));
    },
  });
  return (
    <Dialog open onOpenChange={(open) => { if (!open && !mutation.isPending) onClose(); }}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl" showCloseButton={!mutation.isPending}
        onEscapeKeyDown={(event) => { if (mutation.isPending) event.preventDefault(); }} onPointerDownOutside={(event) => { if (mutation.isPending) event.preventDefault(); }}>
        <DialogHeader className="shrink-0 p-4 pr-12"><DialogTitle>Create Class</DialogTitle><DialogDescription>Select an active training program and enter the class details. The new class starts as Draft. Revenue is entered in whole VND.</DialogDescription></DialogHeader>
        {message && <p role="alert" className="shrink-0 px-4 pb-4 text-sm text-destructive">{message}</p>}
        <TrainingClassForm mode="create" pending={mutation.isPending} fieldErrors={errors} onCancel={onClose}
          onSubmit={(payload) => { setMessage(""); setErrors({}); mutation.mutate(payload); }} />
      </DialogContent>
    </Dialog>
  );
}
