import { assessmentApi } from "@/features/testmanagement/api/assessment.api";
import { candidateClassApi } from "@/features/testmanagement/api/candidateClass.api";
import type { ClassOptionDTO } from "@/features/testmanagement/types/inviteLink";
import { getAssessmentErrorMessage } from "@/features/testmanagement/utils/assessment.utils";
import { studentsText } from "@/features/testmanagement/utils/inviteLink.utils";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

const SEARCH_DELAY_MS = 300;

export function ClassPicker({
  assessmentId,
  value,
  onChange,
}: {
  assessmentId: string;
  value: ClassOptionDTO | null;
  onChange: (value: ClassOptionDTO | null) => void;
}) {
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(
      () => setSearch(text.trim()),
      SEARCH_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [text]);

  const assessment = useQuery({
    queryKey: ["assessment", assessmentId, "course-link"],
    queryFn: () => assessmentApi.getById(assessmentId),
    staleTime: 30000,
    retry: false,
  });
  const topicId = assessment.data?.topicId ?? null;

  const classes = useQuery({
    queryKey: ["candidate-classes", search, topicId],
    queryFn: () => candidateClassApi.search(search, topicId),
    enabled: assessment.isSuccess,
    staleTime: 30000,
    retry: false,
  });

  return (
    <div className="space-y-2 rounded-md border p-3">
      <Input
        aria-label="Search classes"
        placeholder="Search by class name or code"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      {topicId !== null && (
        <p className="text-xs text-muted-foreground">
          Only classes that have the topic of this assessment are listed.
        </p>
      )}
      {assessment.isLoading || classes.isLoading ? (
        <p className="text-sm text-muted-foreground">Loading classes...</p>
      ) : assessment.isError || classes.isError ? (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-destructive">
            {getAssessmentErrorMessage(
              assessment.error ?? classes.error,
              "Could not load the classes.",
            )}
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              assessment.isError ? assessment.refetch() : classes.refetch()
            }
          >
            Try again
          </Button>
        </div>
      ) : (classes.data ?? []).length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {topicId !== null
            ? "No class with the topic of this assessment matches. Try another name or code."
            : "No class matches. Try another name or code."}
        </p>
      ) : (
        <ul
          role="radiogroup"
          aria-label="Classes"
          className="max-h-44 space-y-1 overflow-y-auto"
        >
          {(classes.data ?? []).map((option) => {
            const selected = value?.id === option.id;
            return (
              <li key={option.id}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onChange(selected ? null : option)}
                  className={
                    "w-full rounded-md border px-3 py-2 text-left text-sm " +
                    (selected
                      ? "border-primary bg-primary/5"
                      : "hover:bg-muted/50")
                  }
                >
                  <span className="font-medium">{option.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {option.code} · {studentsText(option.traineeCount)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {value && (
        <p className="text-sm">
          Selected: <span className="font-medium">{value.name}</span>
        </p>
      )}
    </div>
  );
}
