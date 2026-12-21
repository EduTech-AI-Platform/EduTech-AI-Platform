import { useCallback, useState } from "react";
import { useBeforeUnload, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Label } from "@/shared/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import { Textarea } from "@/shared/components/ui/textarea";
import { extractApiErrorMessage } from "@/shared/utils/error.utils";
import { classActivityApi, classActivityQueryKeys } from "../api/class-activity.api";
import { getActivityClassOptions } from "../api/training-class-lookups.api";
import type { ClassActivityDTO } from "../types/class-activity.types";

export function ClassActivityForm({ item }: { item?: ClassActivityDTO }) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const [classId, setClassId] = useState(item ? String(item.trainingClassId) : "");
  const [content, setContent] = useState(item?.content ?? "");
  const [error, setError] = useState<string | null>(null);
  const [discarding, setDiscarding] = useState(false);
  const classes = useQuery({
    queryKey: ["class-activity-class-options"],
    queryFn: getActivityClassOptions,
    enabled: !item,
    retry: false,
  });
  const dirty = content !== (item?.content ?? "") || (!item && classId !== "");
  const mutation = useMutation({
    mutationFn: () => item
      ? classActivityApi.update(item.id, { content: content.trim() })
      : classActivityApi.create({ trainingClassId: Number(classId), content: content.trim() }),
    onSuccess: async (saved) => {
      client.setQueryData(classActivityQueryKeys.detail(saved.id), saved);
      await Promise.all([
        client.invalidateQueries({ queryKey: classActivityQueryKeys.all }),
      ]);
      toast.success(item ? "Comment updated." : "Comment added.");
      navigate(`/class-activities/${saved.id}/detail`);
    },
    onError: (failure: unknown) => setError(extractApiErrorMessage(failure, "Failed to save comment.")),
  });
  useBeforeUnload(useCallback((event: BeforeUnloadEvent) => {
    if (dirty || mutation.isPending) event.preventDefault();
  }, [dirty, mutation.isPending]));

  function cancel() {
    if (mutation.isPending) return;
    if (dirty) setDiscarding(true);
    else navigate("/class-activities");
  }

  return <>
    <form noValidate onSubmit={(event) => {
      event.preventDefault();
      if (mutation.isPending) return;
      if (!Number.isSafeInteger(Number(classId)) || Number(classId) <= 0) { setError("Select a training class."); return; }
      if (!item && !classes.data?.some((entry) => entry.id === Number(classId))) { setError("Select an available training class."); return; }
      if (!content.trim() || content.length > 2000) { setError("Comment must contain 1–2,000 characters."); return; }
      setError(null);
      mutation.mutate();
    }}>
      <Card className="border shadow-xs">
        <CardHeader className="border-b"><CardTitle><h1>{item ? "Edit comment" : "Add comment"}</h1></CardTitle></CardHeader>
        <CardContent className="space-y-5 pt-5">
          <div className="space-y-2">
            <Label htmlFor="comment-training-class">Training class *</Label>
            {item ? <p id="comment-training-class" className="rounded-md border bg-muted/30 p-3 text-sm">{item.trainingClassCode || `Class #${item.trainingClassId}`}</p> : <>
              <Select value={classId} disabled={mutation.isPending || !classes.isSuccess} onValueChange={(value) => { setClassId(value); setError(null); }}>
                <SelectTrigger id="comment-training-class" className="w-full"><SelectValue placeholder={classes.isPending ? "Loading classes..." : "Select a class"} /></SelectTrigger>
                <SelectContent>{classes.data?.map((entry) => <SelectItem key={entry.id} value={String(entry.id)}>{entry.code} — {entry.name}</SelectItem>)}</SelectContent>
              </Select>
              {classes.isError && <div className="space-y-2"><p role="alert" className="text-sm text-destructive">{extractApiErrorMessage(classes.error, "Failed to load classes.")}</p><Button type="button" variant="outline" disabled={classes.isFetching} onClick={() => void classes.refetch()}>Retry classes</Button></div>}
              {classes.isSuccess && classes.data.length === 0 && <p className="text-sm text-muted-foreground">No classes are available.</p>}
            </>}
            {item && <p className="text-xs text-muted-foreground">A comment cannot be moved to another class. The author is preserved.</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="class-activity-body">Comment *</Label>
            <Textarea id="class-activity-body" rows={6} maxLength={2000} disabled={mutation.isPending} value={content} aria-invalid={Boolean(error)} aria-describedby="comment-character-count comment-form-error" onChange={(event) => { setContent(event.target.value); setError(null); }} />
            <p id="comment-character-count" className="text-right text-xs text-muted-foreground">{content.length}/2000</p>
          </div>
          {error && <p id="comment-form-error" role="alert" className="text-sm text-destructive">{error}</p>}
        </CardContent>
        <CardFooter className="flex flex-wrap justify-between gap-3 border-t pt-4">
          <Button type="button" variant="outline" disabled={mutation.isPending} onClick={cancel}>Back to Class Activities</Button>
          <Button type="submit" disabled={mutation.isPending || !content.trim() || (item ? !dirty : !classes.isSuccess || !classId)}>
            {mutation.isPending ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : <Save aria-hidden="true" className="h-4 w-4" />}
            {mutation.isPending ? "Saving..." : "Save comment"}
          </Button>
        </CardFooter>
      </Card>
    </form>
    <Dialog open={discarding} onOpenChange={setDiscarding}>
      <DialogContent><DialogHeader><DialogTitle>Discard unsaved comment?</DialogTitle><DialogDescription>Your comment changes will not be saved.</DialogDescription></DialogHeader>
        <DialogFooter><Button type="button" variant="outline" onClick={() => setDiscarding(false)}>Keep editing</Button><Button type="button" variant="destructive" onClick={() => navigate("/class-activities")}>Discard changes</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}
