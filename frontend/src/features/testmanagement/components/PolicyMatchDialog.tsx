import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import type { ExamPolicy } from "../types/exam-policy";
import { PolicyStateBadge } from "./PolicyConfigurationSummary";

export function PolicyMatchDialog({ matches, pending, onReuse, onCreate, onCancel }: {
  matches: ExamPolicy[];
  pending: boolean;
  onReuse: (policy: ExamPolicy) => void;
  onCreate: () => void;
  onCancel: () => void;
}) {
  return <Dialog open={matches.length > 0} onOpenChange={(open) => { if (!open && !pending) onCancel(); }}>
    <DialogContent><DialogHeader><DialogTitle>Matching policies found</DialogTitle>
      <DialogDescription>Reuse an existing policy with its current name, or create a separate policy and enter its details.</DialogDescription>
    </DialogHeader><div className="max-h-64 space-y-2 overflow-y-auto">{matches.map((policy) => <div key={policy.id} className="flex items-center justify-between gap-3 rounded-lg border p-3">
      <div className="space-y-1"><p className="font-medium">{policy.name}</p>{policy.configuration && <PolicyStateBadge state={policy.configuration.state} />}</div>
      <Button disabled={pending} variant="outline" onClick={() => onReuse(policy)}>Use this policy</Button>
    </div>)}</div><DialogFooter><Button variant="outline" disabled={pending} onClick={onCancel}>Back</Button>
      <Button disabled={pending} onClick={onCreate}>Create a separate policy</Button></DialogFooter></DialogContent>
  </Dialog>;
}
