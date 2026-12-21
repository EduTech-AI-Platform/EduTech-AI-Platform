import { useState } from "react";
import { Plus } from "lucide-react";
import { QuestionContentEditor } from "@/features/testmanagement/components/QuestionContentEditor";
import { Button } from "@/shared/components/ui/button";
import { Label } from "@/shared/components/ui/label";

export function QuestionExplanationField({
  id,
  questionId,
  value,
  maxLength,
  disabled = false,
  onChange,
}: {
  id: string;
  questionId?: string;
  value: string;
  maxLength: number;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const isExpanded = expanded || Boolean(value.trim());

  if (!isExpanded) {
    if (disabled) return null;
    return <Button type="button" size="sm" variant="outline" onClick={() => setExpanded(true)}>
      <Plus className="mr-1 h-4 w-4" /> Add explanation
    </Button>;
  }

  return <div className="space-y-2">
    <Label htmlFor={id}>Explanation</Label>
    <QuestionContentEditor
      id={id}
      questionId={questionId}
      value={value}
      onChange={onChange}
      maxLength={maxLength}
      placeholder="Explain the answer"
      rows={3}
      disabled={disabled}
    />
  </div>;
}
