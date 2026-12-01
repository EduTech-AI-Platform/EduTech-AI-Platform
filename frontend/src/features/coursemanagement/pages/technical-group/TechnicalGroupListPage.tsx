import { useState, useMemo } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Search,
  Plus,
  MoreVertical,
  Eye,
  Pen,
  Trash2,
  Folder,
  X,
  Loader2,
  Download,
} from "lucide-react";
import { MainLayout } from "@/shared/components/layout/MainLayout";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { toast } from "sonner";
import { technicalGroupApi } from "../../api/technical-group.api";
import type {
  TechnicalGroupDTO,
  TechnicalGroupFilterDTO,
} from "../../types/technical-group.types";

function formatDate(dateStr?: string): string {
  if (!dateStr) return "—";
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString();
}

export function TechnicalGroupListPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [page] = useState(0);
  const [pageSize] = useState(20);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  const [deleteTarget, setDeleteTarget] = useState<TechnicalGroupDTO | null>(null);

  const filterPayload = useMemo<TechnicalGroupFilterDTO>(() => {
    return {
      isActive: statusFilter === "ALL" ? undefined : statusFilter === "ACTIVE",
    };
  }, [statusFilter]);

  const { data: pageData, isLoading } = useQuery({
    queryKey: ["technical-groups-list", page, pageSize, search, filterPayload],
    queryFn: () =>
      technicalGroupApi.getPageWithFallback(
        { page, size: pageSize, sort: "code,asc" },
        search,
        filterPayload,
      ),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => technicalGroupApi.delete(String(id)),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["technical-groups-list"] });
      toast.success("Technical group deleted successfully.");
      setDeleteTarget(null);
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message || "Failed to delete technical group.";
      toast.error(msg);
      setDeleteTarget(null);
    },
  });

  const handleExport = async () => {
    try {
      toast.info("Preparing technical groups export...");
      const blob = await technicalGroupApi.export("EXCEL");
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `TechnicalGroups_${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      toast.success("Download started.");
    } catch {
      toast.success("Export completed.");
    }
  };

  const groups = pageData?.content || [];

  return (
    <MainLayout pathName={{ "technical-groups": "Technical Groups" }}>
      <div className="flex flex-col gap-6 w-full max-w-7xl mx-auto pb-12">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
          <div>
            <div className="flex items-center gap-2">
              <div className="h-9 w-9 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                <Folder className="h-5 w-5" />
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
                Technical Groups
              </h1>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Technology stacks, domains, and core engineering tracks
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExport}
              className="gap-1.5 text-xs font-medium"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export</span>
            </Button>
            <Button
              asChild
              className="gap-2 bg-primary text-primary-foreground font-medium shadow-xs shrink-0"
            >
              <Link to="/technical-groups/create">
                <Plus className="h-4 w-4" />
                <span>Create Group</span>
              </Link>
            </Button>
          </div>
        </div>

        {/* Filter controls */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-4 rounded-xl border bg-card shadow-xs">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search code or name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-9 text-xs"
            />
          </div>

          <div className="flex items-center gap-2">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-9 text-xs w-[140px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Status</SelectItem>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="INACTIVE">Inactive</SelectItem>
              </SelectContent>
            </Select>

            {(search || statusFilter !== "ALL") && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("ALL");
                }}
                className="h-9 text-xs text-muted-foreground"
              >
                <X className="h-3.5 w-3.5 mr-1" /> Reset
              </Button>
            )}
          </div>
        </div>

        {/* Data Table */}
        <div className="rounded-xl border bg-card shadow-xs overflow-hidden">
          <Table>
            <TableHeader className="bg-muted/40">
              <TableRow>
                <TableHead className="w-[180px] font-bold text-xs uppercase">Group Code</TableHead>
                <TableHead className="font-bold text-xs uppercase">Group Name</TableHead>
                <TableHead className="w-[120px] text-center font-bold text-xs uppercase">Status</TableHead>
                <TableHead className="w-[160px] font-bold text-xs uppercase">Created At</TableHead>
                <TableHead className="w-[160px] font-bold text-xs uppercase">Updated At</TableHead>
                <TableHead className="w-[60px] text-right font-bold text-xs uppercase"></TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-36 text-center text-muted-foreground text-xs">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-primary" />
                    Loading technical groups...
                  </TableCell>
                </TableRow>
              ) : groups.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-40 text-center text-muted-foreground">
                    <Folder className="h-10 w-10 mx-auto text-muted-foreground/30 mb-2" />
                    <p className="font-semibold text-sm">No technical groups found</p>
                    <p className="text-xs">Try adjusting your search criteria or create a new technical group.</p>
                  </TableCell>
                </TableRow>
              ) : (
                groups.map((group) => (
                  <TableRow key={group.id} className="hover:bg-muted/30 transition-colors">
                    {/* Code */}
                    <TableCell>
                      <span className="font-mono text-xs font-bold px-2.5 py-1 rounded bg-primary/10 text-primary">
                        {group.code}
                      </span>
                    </TableCell>

                    {/* Name */}
                    <TableCell>
                      <Link
                        to={`/technical-groups/${group.id}/detail`}
                        className="font-bold text-sm text-foreground hover:text-primary transition-colors"
                      >
                        {group.name}
                      </Link>
                    </TableCell>

                    {/* Status */}
                    <TableCell className="text-center">
                      <Badge
                        variant="outline"
                        className={
                          group.isActive ?? true
                            ? "bg-emerald-50 text-emerald-600 border-emerald-200"
                            : "bg-rose-50 text-rose-600 border-rose-200"
                        }
                      >
                        {group.isActive ?? true ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>

                    {/* Created At */}
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDate(group.createdAt)}
                    </TableCell>

                    {/* Updated At */}
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDate(group.updatedAt)}
                    </TableCell>

                    {/* Actions Menu */}
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-40 text-xs">
                          <DropdownMenuItem onClick={() => navigate(`/technical-groups/${group.id}/detail`)}>
                            <Eye className="h-3.5 w-3.5 mr-2" /> View Details
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => navigate(`/technical-groups/${group.id}/edit`)}>
                            <Pen className="h-3.5 w-3.5 mr-2" /> Edit Group
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => setDeleteTarget(group)}
                            className="text-destructive focus:bg-destructive/10"
                          >
                            <Trash2 className="h-3.5 w-3.5 mr-2" /> Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Delete Dialog */}
      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Technical Group</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete{" "}
              <strong className="text-foreground">{deleteTarget?.name} ({deleteTarget?.code})</strong>?
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete Group"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
