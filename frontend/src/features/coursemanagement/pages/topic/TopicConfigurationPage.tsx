import { useState, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Search,
  Plus,
  MoreVertical,
  Eye,
  Pen,
  Copy,
  Trash2,
  X,
  Loader2,
  Download,
} from "lucide-react";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { TopicCloneModal } from "../../components/TopicCloneModal";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Badge } from "@/shared/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/shared/components/ui/dropdown-menu";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/shared/components/ui/pagination";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { toast } from "sonner";
import { extractApiErrorMessage } from "@/shared/utils/error.utils";
import { topicApi } from "../../api/topic.api";
import { TopicFilterPopover } from "../../components/TopicFilterPopover";
import { TopicImportModal } from "../../components/TopicImportModal";
import type { TopicFilterDTO, TopicSummaryDTO } from "../../types/topic.types";

function formatLastModifiedDate(dateStr?: string): string {
  if (!dateStr) return "06-Aug-2026";
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return dateStr;
  const day = String(date.getDate()).padStart(2, "0");
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const month = months[date.getMonth()];
  const year = date.getFullYear();
  return `${day}-${month}-${year}`;
}

export function TopicConfigurationPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(0);
  const [pageSize] = useState(30);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<TopicFilterDTO>({
    status: "",
    technicalGroupId: "",
    version: "",
  });

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<TopicSummaryDTO | null>(null);
  const [cloneModalOpen, setCloneModalOpen] = useState(false);
  const [cloneTarget, setCloneTarget] = useState<TopicSummaryDTO | null>(null);
  const [exportingId, setExportingId] = useState<number | null>(null);

  const queryParams = useMemo(
    () => ({
      pagination: { page, size: pageSize, sort: ["updatedAt,desc", "id,desc"] },
      search,
      filter: filters,
    }),
    [page, pageSize, search, filters],
  );

  const { data: topicsData, isLoading, isError } = useQuery({
    queryKey: ["topics-configuration-list", queryParams],
    queryFn: () =>
      topicApi.getPage(
        queryParams.pagination,
        queryParams.search,
        queryParams.filter,
      ),
  });

  const handleExportSyllabus = async (item: TopicSummaryDTO) => {
    if (!item.id) return;
    try {
      setExportingId(Number(item.id));
      const code = item.code || `topic_${item.id}`;
      const version = item.version || "1.0";
      const filename = `${code}_v${version}_Syllabus.xlsx`;
      toast.loading(`Exporting Syllabus (${filename})...`, { id: `export-${item.id}` });

      const blob = await topicApi.exportSyllabus(item.id);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success(`Exported ${filename} successfully!`, { id: `export-${item.id}` });
    } catch (err: any) {
      const msg = extractApiErrorMessage(err, "Failed to export topic syllabus.");
      toast.error(msg, { id: `export-${item.id}` });
    } finally {
      setExportingId(null);
    }
  };

  const deleteMutation = useMutation({
    mutationFn: (id: number | string) => topicApi.delete(String(id)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["topics-configuration-list"] });
      toast.success("Topic deleted successfully.");
      setDeleteTarget(null);
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message || "Failed to delete topic.";
      toast.error(msg);
    },
  });

  const rawTopics: TopicSummaryDTO[] = topicsData?.content || [];
  const topics: TopicSummaryDTO[] = useMemo(() => {
    return [...rawTopics].sort((a, b) => {
      // 1. Primary sort: Last modified date descending (newest update or creation first)
      const timeA = new Date(a.updatedAt || a.createdAt || 0).getTime();
      const timeB = new Date(b.updatedAt || b.createdAt || 0).getTime();
      if (timeB !== timeA) return timeB - timeA;

      // 2. Secondary tie-breaker: ID descending
      const idA = Number(a.id) || 0;
      const idB = Number(b.id) || 0;
      return idB - idA;
    });
  }, [rawTopics]);

  const totalElements = topicsData?.totalElements ?? topics.length;
  const totalPages = topicsData?.totalPages || Math.ceil(totalElements / pageSize) || 1;

  const handleSearchChange = (val: string) => {
    setSearch(val);
    setPage(0);
  };

  const handleApplyFilters = (newFilters: TopicFilterDTO) => {
    setFilters(newFilters);
    setPage(0);
  };

  const handleClearFilters = () => {
    setFilters({ status: "", technicalGroupId: "", version: "" });
    setPage(0);
  };

  const renderStatusBadge = (status: string) => {
    const norm = (status || "ACTIVE").toUpperCase();
    if (norm === "ACTIVE") {
      return (
        <Badge
          variant="outline"
          className="bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400 border-emerald-200/60 font-medium px-3 py-0.5 rounded-full text-xs shadow-none"
        >
          Active
        </Badge>
      );
    }
    if (norm === "DRAFT") {
      return (
        <Badge
          variant="outline"
          className="bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400 border-amber-200/60 font-medium px-3 py-0.5 rounded-full text-xs shadow-none"
        >
          Draft
        </Badge>
      );
    }
    return (
      <Badge
        variant="outline"
        className="bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400 border-rose-200/60 font-medium px-3 py-0.5 rounded-full text-xs shadow-none"
      >
        Inactive
      </Badge>
    );
  };

  return (
    <MainLayout pathName={{ topics: "Topic Configuration" }}>
      <div className="flex flex-col gap-4 w-full h-full pb-6">
        {/* Top Header Row matching the design */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 w-full pt-1">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Topic Configuration
          </h1>

          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto justify-end">
            {/* Search Input matching screenshot style */}
            <div className="relative min-w-[240px] sm:min-w-[280px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Search topic code, name..."
                value={search}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="pl-9 pr-8 h-10 rounded-lg border-border/80 focus-visible:ring-primary text-sm shadow-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => handleSearchChange("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Filter Popover with Active Count Badge */}
            <TopicFilterPopover
              filters={filters}
              onApplyFilters={handleApplyFilters}
              onClearFilters={handleClearFilters}
            />

            {/* + Import Topic Button in purple primary styling */}
            <Button
              onClick={() => setImportModalOpen(true)}
              className="h-10 px-4 rounded-lg bg-[#6366f1] hover:bg-[#5254db] text-white font-medium gap-1.5 shadow-sm transition-all"
            >
              <Plus className="h-4 w-4" />
              <span>Import Topic</span>
            </Button>
          </div>
        </div>

        {/* Table Container Card */}
        <div className="rounded-xl border bg-card text-card-foreground shadow-xs overflow-hidden flex flex-col flex-1">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-muted/30">
                <TableRow className="hover:bg-transparent border-b">
                  <TableHead className="w-[50px] font-semibold text-foreground text-center">
                    #
                  </TableHead>
                  <TableHead className="w-[160px] font-semibold text-foreground">
                    Topic Code
                  </TableHead>
                  <TableHead className="min-w-[260px] font-semibold text-foreground">
                    Topic Name
                  </TableHead>
                  <TableHead className="w-[100px] font-semibold text-foreground">
                    Version
                  </TableHead>
                  <TableHead className="w-[180px] font-semibold text-foreground">
                    Technical Group
                  </TableHead>
                  <TableHead className="w-[160px] font-semibold text-foreground">
                    Last Modified Date
                  </TableHead>
                  <TableHead className="w-[150px] font-semibold text-foreground">
                    Last Modified By
                  </TableHead>
                  <TableHead className="w-[120px] font-semibold text-foreground">
                    Status
                  </TableHead>
                  <TableHead className="w-[60px] font-semibold text-foreground text-right pr-4">
                    {" "}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={9} className="h-48 text-center">
                      <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground">
                        <Loader2 className="h-6 w-6 animate-spin text-primary" />
                        <span className="text-sm">Loading topics...</span>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : isError ? (
                  <TableRow>
                    <TableCell colSpan={9} className="h-48 text-center text-destructive">
                      Failed to load topic configuration. Please check network or try again.
                    </TableCell>
                  </TableRow>
                ) : topics.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="h-48 text-center text-muted-foreground">
                      No topics found matching your criteria.
                    </TableCell>
                  </TableRow>
                ) : (
                  topics.map((item, index) => {
                    const rowNumber = page * pageSize + index + 1;
                    return (
                      <TableRow
                        key={item.id ?? index}
                        className="hover:bg-muted/40 transition-colors border-b last:border-b-0"
                      >
                        {/* Index */}
                        <TableCell className="text-center font-medium text-muted-foreground text-sm">
                          {rowNumber}
                        </TableCell>

                        {/* Topic Code - Purple link */}
                        <TableCell className="font-semibold text-sm">
                          <button
                            type="button"
                            onClick={() => navigate(`/topics/${item.id}/detail`)}
                            className="text-[#6366f1] dark:text-[#818cf8] hover:underline text-left"
                          >
                            {item.code}
                          </button>
                        </TableCell>

                        {/* Topic Name - Purple link */}
                        <TableCell className="text-sm">
                          <button
                            type="button"
                            onClick={() => navigate(`/topics/${item.id}/detail`)}
                            className="text-[#6366f1] dark:text-[#818cf8] hover:underline text-left font-medium line-clamp-1"
                          >
                            {item.name}
                          </button>
                        </TableCell>

                        {/* Version */}
                        <TableCell className="text-sm text-foreground">
                          {item.version || "1.0"}
                        </TableCell>

                        {/* Technical Group */}
                        <TableCell className="text-sm text-muted-foreground">
                          {item.technicalGroupName || item.technicalGroupCode || "-"}
                        </TableCell>

                        {/* Last Modified Date */}
                        <TableCell className="text-sm text-muted-foreground">
                          {formatLastModifiedDate(item.updatedAt || item.createdAt)}
                        </TableCell>

                        {/* Last Modified By */}
                        <TableCell className="text-sm text-muted-foreground">
                          {String(item.updatedBy || "SonTTH1")}
                        </TableCell>

                        {/* Status Badge */}
                        <TableCell>{renderStatusBadge(item.status)}</TableCell>

                        {/* Actions 3-dots */}
                        <TableCell className="text-right pr-4">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground rounded-md"
                              >
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-40 shadow-md">
                              <DropdownMenuItem
                                onClick={() => navigate(`/topics/${item.id}/detail`)}
                                className="cursor-pointer gap-2"
                              >
                                <Eye className="h-4 w-4 text-muted-foreground" />
                                <span>View detail</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() =>
                                  navigate(`/topics/${item.id}/edit`, {
                                    state: { from: location.pathname + location.search },
                                  })
                                }
                                className="cursor-pointer gap-2"
                              >
                                <Pen className="h-4 w-4 text-muted-foreground" />
                                <span>Edit topic</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => {
                                  setCloneTarget(item);
                                  setCloneModalOpen(true);
                                }}
                                className="cursor-pointer gap-2"
                              >
                                <Copy className="h-4 w-4 text-muted-foreground" />
                                <span>Clone new version</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => handleExportSyllabus(item)}
                                disabled={exportingId === Number(item.id)}
                                className="cursor-pointer gap-2"
                              >
                                {exportingId === Number(item.id) ? (
                                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                                ) : (
                                  <Download className="h-4 w-4 text-muted-foreground" />
                                )}
                                <span>Export Syllabus</span>
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() => setDeleteTarget(item)}
                                className="cursor-pointer gap-2 text-destructive focus:text-destructive"
                              >
                                <Trash2 className="h-4 w-4" />
                                <span>Delete</span>
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {/* Table Footer matching screenshot: "Showing 30 of 1,037 entries" + Pagination */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-6 py-4 border-t bg-muted/10 text-sm">
            <div className="text-muted-foreground font-normal">
              Showing {topics.length} of {totalElements.toLocaleString()} entries
            </div>

            {totalPages > 1 && (
              <Pagination className="justify-end w-auto mx-0">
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

                  {/* Render page numbers */}
                  {Array.from({ length: Math.min(totalPages, 5) }).map((_, idx) => {
                    const pageNum = idx;
                    return (
                      <PaginationItem key={pageNum}>
                        <PaginationLink
                          href="#"
                          isActive={page === pageNum}
                          onClick={(e) => {
                            e.preventDefault();
                            setPage(pageNum);
                          }}
                          className="cursor-pointer"
                        >
                          {pageNum + 1}
                        </PaginationLink>
                      </PaginationItem>
                    );
                  })}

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
              </Pagination>
            )}
          </div>
        </div>
      </div>

      {/* Import Modal */}
      <TopicImportModal
        open={importModalOpen}
        onOpenChange={setImportModalOpen}
        onImportSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ["topics-configuration-list"] });
        }}
      />

      {/* Clone Modal */}
      <TopicCloneModal
        open={cloneModalOpen}
        onOpenChange={setCloneModalOpen}
        topic={cloneTarget}
        onSuccess={(newId) => {
          if (newId) navigate(`/topics/${newId}/detail`);
          else queryClient.invalidateQueries({ queryKey: ["topics-configuration-list"] });
        }}
      />

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Topic</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete topic{" "}
              <strong className="text-foreground">
                {deleteTarget?.code} - {deleteTarget?.name}
              </strong>
              ? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
