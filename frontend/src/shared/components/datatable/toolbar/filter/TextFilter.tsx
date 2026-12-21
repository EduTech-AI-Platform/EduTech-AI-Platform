import { useState, useEffect } from "react";
import { Input } from "@/shared/components/ui/input";
import { Search } from "lucide-react";
import type { FieldSchema } from "@/shared/types";

interface TextFilterProps {
  field: FieldSchema;
  value: string;
  onChange: (value: string) => void;
  debounceMs?: number;
}

export function TextFilter({
  field,
  value,
  onChange,
  debounceMs = 1000,
}: TextFilterProps) {
  const [localValue, setLocalValue] = useState(value || "");

  useEffect(() => {
    setLocalValue(value || "");
  }, [value]);

  useEffect(() => {
    const handler = setTimeout(() => {
      if (localValue !== (value || "")) {
        onChange(localValue);
      }
    }, debounceMs);

    return () => {
      clearTimeout(handler);
    };
  }, [localValue, value, onChange, debounceMs]);

  return (
    <div className="relative">
      <Search
        size={13}
        className="absolute text-muted-foreground top-1/2 -translate-y-1/2 left-2"
      />
      <Input
        placeholder={`Filter ${field.label.toLowerCase()}...`}
        className="pl-7 h-8 text-xs"
        value={localValue}
        onChange={(e) => setLocalValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            onChange(localValue);
          }
        }}
      />
    </div>
  );
}
