import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarX, Plus, Search, Calendar, Globe, Building2, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { isAxiosError } from "axios";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { PermissionGate } from "@/shared/components/PermissionGate";
import { ConfirmDialog } from "@/shared/components/ui/confirmdialog";
import { Card, CardContent } from "@/shared/components/ui/card";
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
  formatHolidayDate,
  holidayApi,
  holidayQueryKeys,
} from "../../api/holiday.api";
import type { HolidaySummaryDTO } from "../../types/holiday.types";
import { HolidayTable } from "./components/HolidayTable";
import { HolidayFormModal } from "./components/HolidayFormModal";

const PAGE_SIZE_OPTIONS = [10, 20, 30, 50];

export const HolidayListPage: React.FC = () => {
  const queryClient = useQueryClient();

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedYear, setSelectedYear] = useState<string>("ALL");
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);

  // Modal states
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [selectedHolidayForEdit, setSelectedHolidayForEdit] = useState<HolidaySummaryDTO | null>(null);
  const [holidayToDelete, setHolidayToDelete] = useState<HolidaySummaryDTO | null>(null);

  // Fetch all holidays (using high page size so client-side year filtering and summary metrics are accurate)
  const { data: rawPageData, isLoading, isError, refetch } = useQuery({
    queryKey: holidayQueryKeys.list({ page: 0, size: 500 }, searchTerm.trim() || undefined),
    queryFn: () =>
      holidayApi.getPage(
        { page: 0, size: 500, sort: ["date,asc"] },
        searchTerm.trim() || undefined
      ),
  });

  const allHolidays = rawPageData?.content || [];

  // Extract available distinct years from data + include current/next year
  const availableYears = useMemo(() => {
    const yearSet = new Set<string>();
    const currentYear = new Date().getFullYear();
    yearSet.add(String(currentYear));
    yearSet.add(String(currentYear + 1));

    for (const h of allHolidays) {
      if (h.date) {
        const y = h.date.split("-")[0];
        if (y) yearSet.add(y);
      }
    }

    return Array.from(yearSet).sort((a, b) => b.localeCompare(a));
  }, [allHolidays]);

  // Filter holidays by selected Year
  const filteredHolidays = useMemo(() => {
    if (selectedYear === "ALL") {
      return allHolidays;
    }
    return allHolidays.filter((h) => h.date && h.date.startsWith(`${selectedYear}-`));
  }, [allHolidays, selectedYear]);

  // Pagination on the filtered result
  const totalElements = filteredHolidays.length;
  const totalPages = Math.ceil(totalElements / size) || 1;
  const paginatedHolidays = useMemo(() => {
    const start = page * size;
    return filteredHolidays.slice(start, start + size);
  }, [filteredHolidays, page, size]);

  // Summary Metrics
  const summaryMetrics = useMemo(() => {
    const list = selectedYear === "ALL" ? allHolidays : filteredHolidays;
    const total = list.length;
    const systemWide = list.filter((h) => !h.academyBrandId).length;
    const campusSpecific = list.filter((h) => !!h.academyBrandId).length;
    const activeCount = list.filter((h) => h.isActive !== false).length;

    return {
      total,
      systemWide,
      campusSpecific,
      activeCount,
    };
  }, [allHolidays, filteredHolidays, selectedYear]);

  // Delete Mutation
  const deleteMutation = useMutation({
    mutationFn: (id: number) => holidayApi.delete(id),
    onSuccess: () => {
      toast.success(
        holidayToDelete
          ? `Holiday "${holidayToDelete.name}" deleted successfully.`
          : "Holiday deleted successfully."
      );
      setHolidayToDelete(null);
      void queryClient.invalidateQueries({ queryKey: holidayQueryKeys.all });
    },
    onError: (err: unknown) => {
      let message = "Failed to delete holiday.";
      if (isAxiosError(err)) {
        const resData = err.response?.data as { message?: string } | undefined;
        if (resData?.message) message = resData.message;
      }
      toast.error(message);
    },
  });

  const handleCreateOpen = () => {
    setSelectedHolidayForEdit(null);
    setIsFormModalOpen(true);
  };

  const handleEditOpen = (holiday: HolidaySummaryDTO) => {
    setSelectedHolidayForEdit(holiday);
    setIsFormModalOpen(true);
  };

  const handleDeleteOpen = (holiday: HolidaySummaryDTO) => {
    setHolidayToDelete(holiday);
  };

  const handleConfirmDelete = () => {
    if (holidayToDelete?.id) {
      deleteMutation.mutate(holidayToDelete.id);
    }
  };

  return (
    <MainLayout
      pathName={{
        holidays: "Holiday Management",
      }}
    >
      <div className="w-full space-y-6 pb-8">
        {/* Page Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
          <div>
            <h1 className="text-xl font-bold text-foreground flex items-center gap-2.5">
              <CalendarX className="h-6 w-6 text-primary" />
              Holiday Management
            </h1>
            <p className="text-xs text-muted-foreground mt-1">
              Configure public holidays and campus breaks to automatically bypass class sessions in calendar generation.
            </p>
          </div>
        </div>

        {/* Summary Dashboard Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Card className="shadow-2xs border bg-card">
            <CardContent className="p-3.5 flex items-center justify-between">
              <div className="space-y-0.5">
                <p className="text-[11px] font-medium text-muted-foreground">
                  {selectedYear === "ALL" ? "Total Holidays" : `Holidays (${selectedYear})`}
                </p>
                <p className="text-xl font-bold text-foreground font-mono">
                  {summaryMetrics.total}
                </p>
              </div>
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary/10 text-primary">
                <Calendar className="h-4 w-4" />
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-2xs border bg-card">
            <CardContent className="p-3.5 flex items-center justify-between">
              <div className="space-y-0.5">
                <p className="text-[11px] font-medium text-muted-foreground">System-wide</p>
                <p className="text-xl font-bold text-foreground font-mono">
                  {summaryMetrics.systemWide}
                </p>
              </div>
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400">
                <Globe className="h-4 w-4" />
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-2xs border bg-card">
            <CardContent className="p-3.5 flex items-center justify-between">
              <div className="space-y-0.5">
                <p className="text-[11px] font-medium text-muted-foreground">Campus-specific</p>
                <p className="text-xl font-bold text-foreground font-mono">
                  {summaryMetrics.campusSpecific}
                </p>
              </div>
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-purple-50 text-purple-600 dark:bg-purple-950 dark:text-purple-400">
                <Building2 className="h-4 w-4" />
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-2xs border bg-card">
            <CardContent className="p-3.5 flex items-center justify-between">
              <div className="space-y-0.5">
                <p className="text-[11px] font-medium text-muted-foreground">Active Status</p>
                <p className="text-xl font-bold text-foreground font-mono">
                  {summaryMetrics.activeCount}
                </p>
              </div>
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Toolbar: [Search holiday...] [Year ▼] [+ Add Holiday] */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-muted/20 p-2.5 rounded-lg border">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[280px]">
            {/* Search Input */}
            <div className="relative w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Search holiday..."
                className="pl-8 text-xs h-9 bg-background"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(0);
                }}
              />
            </div>

            {/* Year Dropdown Filter */}
            <div className="flex items-center gap-1.5">
              <Select
                value={selectedYear}
                onValueChange={(val) => {
                  setSelectedYear(val);
                  setPage(0);
                }}
              >
                <SelectTrigger className="h-9 w-32 text-xs bg-background">
                  <SelectValue placeholder="Select Year" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Years</SelectItem>
                  {availableYears.map((yr) => (
                    <SelectItem key={yr} value={yr}>
                      Year {yr}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Add Holiday Button */}
          <PermissionGate permission="HOLIDAY_CREATE">
            <Button
              type="button"
              onClick={handleCreateOpen}
              size="sm"
              className="h-9 text-xs gap-1.5 font-medium shadow-2xs"
            >
              <Plus className="h-4 w-4" />
              Add Holiday
            </Button>
          </PermissionGate>
        </div>

        {/* Holiday Table */}
        <HolidayTable
          holidays={paginatedHolidays}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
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
              holidays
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
        <HolidayFormModal
          open={isFormModalOpen}
          onClose={() => setIsFormModalOpen(false)}
          initialData={selectedHolidayForEdit}
          onSuccess={() => void refetch()}
        />

        {/* Delete Confirmation Dialog */}
        <ConfirmDialog
          open={!!holidayToDelete}
          title="Delete Holiday?"
          description={
            holidayToDelete
              ? `Are you sure you want to delete "${holidayToDelete.name}" on ${formatHolidayDate(holidayToDelete.date)}? This date will no longer be skipped during calendar scheduling.`
              : undefined
          }
          confirmLabel="Delete"
          cancelLabel="Cancel"
          loading={deleteMutation.isPending}
          onConfirm={handleConfirmDelete}
          onCancel={() => setHolidayToDelete(null)}
        />
      </div>
    </MainLayout>
  );
};

export default HolidayListPage;
