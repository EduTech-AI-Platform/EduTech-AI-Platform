import { useState, useEffect } from "react";
import { TooltipWrapper } from "@/shared/components/datatable/common/TooltipWrapper";
import { Input } from "@/shared/components/ui/input";
import { cn } from "@/shared/lib/utils";
import { Search, X } from "lucide-react";

interface SearchInputProps {
  search: string;
  onSearchChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  debounceMs?: number;
}

export function SearchInput({
  search,
  onSearchChange,
  placeholder = "Search...",
  className,
  debounceMs = 1000,
}: SearchInputProps) {
  const [localSearch, setLocalSearch] = useState(search || "");

  useEffect(() => {
    setLocalSearch(search || "");
  }, [search]);

  useEffect(() => {
    const handler = setTimeout(() => {
      if (localSearch !== (search || "")) {
        onSearchChange(localSearch);
      }
    }, debounceMs);

    return () => {
      clearTimeout(handler);
    };
  }, [localSearch, search, onSearchChange, debounceMs]);

  const handleClear = () => {
    setLocalSearch("");
    onSearchChange("");
  };

  return (
    <div className={cn("relative w-full lg:w-[420px]", className)}>
      <Search
        size={16}
        className="absolute text-gray-500 top-1/2 -translate-y-1/2 left-2"
      />
      <Input
        placeholder={placeholder}
        className="pl-8 pr-8 w-full"
        value={localSearch}
        onChange={(e) => setLocalSearch(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            onSearchChange(localSearch);
          }
        }}
      />
      {localSearch && (
        <TooltipWrapper content="Clear search">
          <button
            type="button"
            onClick={handleClear}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
          >
            <X size={14} />
          </button>
        </TooltipWrapper>
      )}
    </div>
  );
}
