import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/shared/components/ui/button";

interface PaginationFooterProps {
  page: number;
  totalPages: number;
  totalItems?: number;
  itemLabel?: string;
  onPageChange: (page: number) => void;
}

export function PaginationFooter({
  page,
  totalPages,
  totalItems,
  itemLabel,
  onPageChange,
}: PaginationFooterProps) {
  const safeTotalPages = Math.max(1, totalPages);

  return (
    <div className={`flex min-h-10 items-center gap-2 border-t px-4 py-2 text-sm leading-none text-muted-foreground ${totalItems !== undefined ? "justify-between" : "justify-end"}`}>
      {totalItems !== undefined && itemLabel && <span className="whitespace-nowrap">{totalItems} {itemLabel}</span>}
      <div className="flex items-center gap-2">
        <span className="mr-1 whitespace-nowrap">Page {page + 1} of {safeTotalPages}</span>
        <Button
          type="button"
          size="icon"
          variant="outline"
          className="h-7 w-7 shrink-0"
          aria-label="Previous page"
          disabled={page <= 0}
          onClick={() => onPageChange(Math.max(0, page - 1))}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </Button>
        <Button
          type="button"
          size="icon"
          variant="outline"
          className="h-7 w-7 shrink-0"
          aria-label="Next page"
          disabled={page + 1 >= safeTotalPages}
          onClick={() => onPageChange(Math.min(safeTotalPages - 1, page + 1))}
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
