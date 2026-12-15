import { cn } from "@/shared/lib/utils";
import { Presentation, Sparkles } from "lucide-react";
import { useId } from "react";
import { copy } from "../video-studio.copy";

export type VideoSource = "prompt" | "slides";

export function SourcePicker({ source, onChange, labelledBy }: {
  source: VideoSource;
  onChange: (source: VideoSource) => void;
  labelledBy: string;
}) {
  const name = useId();
  const options = [
    { value: "prompt", label: copy.fromPrompt, description: copy.promptHint, Icon: Sparkles },
    { value: "slides", label: copy.fromSlides, description: copy.slidesHint, Icon: Presentation },
  ] as const;
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className="grid gap-3 sm:grid-cols-2">
      {options.map(({ value, label, description, Icon }) => (
        <label key={value} className={cn("relative flex cursor-pointer items-start gap-3 rounded-lg border p-5 focus-within:ring-2 focus-within:ring-blue-700",
          source === value ? "border-blue-700 bg-blue-50 text-blue-800" : "border-slate-200 hover:bg-slate-50")}>
          <input className="sr-only" name={name} type="radio" value={value} checked={source === value}
            aria-label={label} onChange={() => onChange(value)} />
          <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
          <span><span className="block text-sm font-medium">{label}</span><span className="text-xs text-slate-600">{description}</span></span>
        </label>
      ))}
    </div>
  );
}
