import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { isAxiosError } from "axios";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { PermissionGate } from "@/shared/components/PermissionGate";
import { ConfirmDialog } from "@/shared/components/ui/confirmdialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import {
  Pagination as PaginationRoot,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/shared/components/ui/pagination";
import {
  slotPatternApi,
  slotPatternQueryKeys,
} from "../../api/slot-pattern.api";
import type { SlotPatternDetailDTO } from "../../types/slot-pattern.types";
import { SlotPatternTable } from "./components/SlotPatternTable";
import { SlotPatternFormModal } from "./components/SlotPatternFormModal";
import { SlotPatternDetailModal } from "./components/SlotPatternDetailModal";

const PAGE_SIZE_OPTIONS = [10, 20, 30, 50];

export const SlotPatternListPage: React.FC = () => {
  const queryClient = useQueryClient();

  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);

  // Modals state
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [selectedPatternForEdit, setSelectedPatternForEdit] = useState<SlotPatternDetailDTO | null>(null);
  const [viewPattern, setViewPattern] = useState<SlotPatternDetailDTO | null>(null);
  const [patternToDelete, setPatternToDelete] = useState<SlotPatternDetailDTO | null>(null);

  const pagination = {
    page,
    size,
    sort: ["id,desc"],
  };

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: slotPatternQueryKeys.allWithSections(pagination, searchTerm),
    queryFn: () =>
      slotPatternApi.getPageWithSections(pagination, searchTerm.trim() || undefined),
  });

  const patterns = data?.content || [];
  const totalElements = data?.totalElements || 0;
  const totalPages = data?.totalPages || 1;

  // Delete Mutation
  const deleteMutation = useMutation({
    mutationFn: (id: number) => slotPatternApi.delete(id),
    onSuccess: () => {
      toast.success(
        patternToDelete
          ? `Slot pattern "${patternToDelete.name}" deleted successfully.`
          : "Slot pattern deleted successfully."
      );
      setPatternToDelete(null);
      void queryClient.invalidateQueries({ queryKey: slotPatternQueryKeys.all });
    },
    onError: (err: unknown) => {
      let message = "Failed to delete slot pattern.";
      if (isAxiosError(err)) {
        const resData = err.response?.data as { message?: string } | undefined;
        if (resData?.message) message = resData.message;
      }
      toast.error(message);
    },
  });

  const handleCreateOpen = () => {
    setSelectedPatternForEdit(null);
    setIsFormModalOpen(true);
  };

  const handleEditOpen = (pattern: SlotPatternDetailDTO) => {
    setSelectedPatternForEdit(pattern);
    setIsFormModalOpen(true);
  };

  const handleViewOpen = (pattern: SlotPatternDetailDTO) => {
    setViewPattern(pattern);
  };

  const handleDeleteOpen = (pattern: SlotPatternDetailDTO) => {
    setPatternToDelete(pattern);
  };

  const handleConfirmDelete = () => {
    if (patternToDelete?.id) {
      deleteMutation.mutate(patternToDelete.id);
    }
  };

  return (
    <MainLayout
      pathName={{
        "slot-patterns": "Slot Pattern Management",
      }}
    >
      <div className="w-full space-y-6 pb-8">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
          <div>
            <h1 className="text-xl font-bold text-foreground flex items-center gap-2.5">
              <CalendarDays className="h-6 w-6 text-primary" />
              Slot Pattern Management
            </h1>
            <p className="text-xs text-muted-foreground mt-1">
              Configure weekly teaching schedule templates and time sections used across training courses.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* Search Input */}
            <div className="relative w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Search slot pattern..."
                className="pl-8 text-xs h-9"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(0);
                }}
              />
            </div>

            {/* Create Button */}
            <PermissionGate permission="SLOT_PATTERN_CREATE">
              <Button
                type="button"
                onClick={handleCreateOpen}
                size="sm"
                className="h-9 text-xs gap-1.5 font-medium shadow-xs"
              >
                <Plus className="h-4 w-4" />
                Create Slot Pattern
              </Button>
            </PermissionGate>
          </div>
        </div>

        {/* Weekly Matrix Table */}
        <SlotPatternTable
          patterns={patterns}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
          onView={handleViewOpen}
          onEdit={handleEditOpen}
          onDelete={handleDeleteOpen}
        />

        {/* Pagination Section */}
        {totalElements > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 text-xs text-muted-foreground">
            <div>
              Showing{" "}
              <span className="font-semibold text-foreground">
                {page * size + 1}
              </span>{" "}
              to{" "}
              <span className="font-semibold text-foreground">
                {Math.min((page + 1) * size, totalElements)}
              </span>{" "}
              of{" "}
              <span className="font-semibold text-foreground">
                {totalElements}
              </span>{" "}
              patterns
            </div>

            <div className="flex items-center gap-4">
              {/* Rows Per Page */}
              <div className="flex items-center gap-1.5">
                <span>Rows per page:</span>
                <Select
                  value={String(size)}
                  onValueChange={(val) => {
                    setSize(Number(val));
                    setPage(0);
                  }}
                >
                  <SelectTrigger className="h-8 w-16 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PAGE_SIZE_OPTIONS.map((opt) => (
                      <SelectItem key={opt} value={String(opt)}>
                        {opt}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Prev / Next controls */}
              <PaginationRoot className="mx-0 w-auto">
                <PaginationContent>
                  <PaginationItem>
                    <PaginationPrevious
                      href="#"
                      onClick={(e) => {
                        e.preventDefault();
                        if (page > 0) setPage(page - 1);
                      }}
                      className={page === 0 ? "pointer-events-none opacity-50" : "cursor-pointer"}
                    />
                  </PaginationItem>

                  <li className="px-2 font-medium text-foreground">
                    Page {page + 1} of {totalPages}
                  </li>

                  <PaginationItem>
                    <PaginationNext
                      href="#"
                      onClick={(e) => {
                        e.preventDefault();
                        if (page < totalPages - 1) setPage(page + 1);
                      }}
                      className={
                        page >= totalPages - 1 ? "pointer-events-none opacity-50" : "cursor-pointer"
                      }
                    />
                  </PaginationItem>
                </PaginationContent>
              </PaginationRoot>
            </div>
          </div>
        )}

        {/* Create / Edit Modal */}
        <SlotPatternFormModal
          open={isFormModalOpen}
          onClose={() => setIsFormModalOpen(false)}
          initialData={selectedPatternForEdit}
          onSuccess={() => void refetch()}
        />

        {/* Detail View Modal */}
        <SlotPatternDetailModal
          open={!!viewPattern}
          onClose={() => setViewPattern(null)}
          pattern={viewPattern}
          onEdit={() => {
            if (viewPattern) {
              const p = viewPattern;
              setViewPattern(null);
              handleEditOpen(p);
            }
          }}
        />

        {/* Delete Confirmation Dialog */}
        <ConfirmDialog
          open={!!patternToDelete}
          title="Delete Slot Pattern?"
          description={
            patternToDelete
              ? `Are you sure you want to delete "${patternToDelete.name}"? This action cannot be undone.`
              : undefined
          }
          confirmLabel="Delete"
          cancelLabel="Cancel"
          loading={deleteMutation.isPending}
          onConfirm={handleConfirmDelete}
          onCancel={() => setPatternToDelete(null)}
        />
      </div>
    </MainLayout>
  );
};

export default SlotPatternListPage;
