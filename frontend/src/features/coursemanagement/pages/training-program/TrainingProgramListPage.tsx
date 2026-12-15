import { useState, useMemo } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Search,
  Plus,
  MoreVertical,
  Eye,
  Pen,
  Copy,
  Trash2,
  GraduationCap,
  BookOpen,
  Building2,
  X,
  Loader2,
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
import { trainingProgramApi } from "../../api/training-program.api";
import { technicalGroupApi } from "../../api/technical-group.api";
import { academyBrandApi } from "../../api/academy-brand.api";
import { TrainingProgramCloneModal } from "../../components/TrainingProgramCloneModal";
import type {
  ProgramStatus,
  TrainingProgramFilterDTO,
  TrainingProgramSummaryDTO,
} from "../../types/training-program.types";

const FALLBACK_TECHNICAL_GROUPS = [
  { id: 1, code: "AUTO_TEST", name: "Automation Test" },
  { id: 2, code: "JAVA", name: "Java Development" },
  { id: 3, code: "FRONTEND", name: "Frontend Development" },
  { id: 4, code: "DOTNET", name: ".NET Development" },
  { id: 5, code: "PYTHON", name: "Python / AI Engineering" },
];

const FALLBACK_ACADEMY_BRANDS = [
  { id: 1, code: "HCM", name: "F-Town HCM" },
  { id: 2, code: "HN", name: "F-Ville Ha Noi" },
  { id: 3, code: "DN", name: "F-Complex Da Nang" },
  { id: 4, code: "CT", name: "Can Tho Campus" },
  { id: 5, code: "QN", name: "Quy Nhon Campus" },
];

function formatDate(dateStr?: string): string {
  if (!dateStr) return "—";
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString();
}

export function TrainingProgramListPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const [page] = useState(0);
  const [pageSize] = useState(20);
  const [search, setSearch] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<string>("ALL");
  const [selectedTechGroup, setSelectedTechGroup] = useState<string>("ALL");
  const [selectedCampus, setSelectedCampus] = useState<string>("ALL");

  const [cloneTarget, setCloneTarget] = useState<TrainingProgramSummaryDTO | null>(null);
  const [cloneModalOpen, setCloneModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<TrainingProgramSummaryDTO | null>(null);

  // Technical Groups for filter
  const { data: techGroups } = useQuery({
    queryKey: ["tech-groups-filter"],
    queryFn: async () => {
      try {
        const res = await technicalGroupApi.getPage({ page: 0, size: 50 });
        if (res?.content?.length) return res.content;
      } catch { /* fallback to mock data */ }
      return FALLBACK_TECHNICAL_GROUPS;
    },
    initialData: FALLBACK_TECHNICAL_GROUPS,
  });

  // Academy Brands for filter
  const { data: campuses } = useQuery({
    queryKey: ["campuses-filter"],
    queryFn: async () => {
      try {
        const res = await academyBrandApi.getPage({ page: 0, size: 50 });
        if (res?.content?.length) return res.content;
      } catch { /* fallback to mock data */ }
      return FALLBACK_ACADEMY_BRANDS;
    },
    initialData: FALLBACK_ACADEMY_BRANDS,
  });

  const filterPayload = useMemo<TrainingProgramFilterDTO>(() => {
    return {
      status: selectedStatus === "ALL" ? "" : (selectedStatus as ProgramStatus),
      technicalGroupId: selectedTechGroup === "ALL" ? "" : selectedTechGroup,
      academyBrandId: selectedCampus === "ALL" ? "" : selectedCampus,
    };
  }, [selectedStatus, selectedTechGroup, selectedCampus]);

  // Main list query
  const { data: pageData, isLoading, refetch } = useQuery({
    queryKey: ["training-programs-list", page, pageSize, search, filterPayload],
    queryFn: () =>
      trainingProgramApi.getPage(
        { page, size: pageSize, sort: ["createdAt,desc", "id,desc"] },
        search,
        filterPayload,
      ),
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: (id: number) => trainingProgramApi.delete(String(id)),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["training-programs-list"] });
      toast.success("Training program deleted successfully.");
      setDeleteTarget(null);
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message || "Failed to delete training program.";
      toast.error(msg);
      // For mock fallback, close dialog and notify
      setDeleteTarget(null);
    },
  });

  const programs = pageData?.content || [];

  const handleOpenClone = (p: TrainingProgramSummaryDTO) => {
    setCloneTarget(p);
    setCloneModalOpen(true);
  };

  const statusBadge = (status?: string) => {
    switch (status) {
      case "ACTIVE":
        return (
          <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20 text-xs font-semibold">
            Active
          </Badge>
        );
      case "DRAFT":
        return (
          <Badge className="bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/20 text-xs font-semibold">
            Draft
          </Badge>
        );
      case "INACTIVE":
        return (
          <Badge variant="outline" className="text-muted-foreground text-xs">
            Inactive
          </Badge>
        );
      default:
        return null;
    }
  };

  return (
    <MainLayout pathName={{ "training-programs": "Training Programs" }}>
      <div className="flex flex-col gap-6 w-full max-w-7xl mx-auto pb-12">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
          <div>
            <div className="flex items-center gap-2">
              <div className="h-9 w-9 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                <GraduationCap className="h-5 w-5" />
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
                Training Programs
              </h1>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Curriculum versions, syllabus outlines, and sequential topic blueprints
            </p>
          </div>

          <Button
            asChild
            className="gap-2 bg-primary text-primary-foreground font-medium shadow-xs shrink-0"
          >
            <Link to="/training-programs/create">
              <Plus className="h-4 w-4" />
              <span>Create Program</span>
            </Link>
          </Button>
        </div>

        {/* Filters and Controls */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 p-4 rounded-xl border bg-card shadow-xs">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search code, name, technical group..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-9 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Status Filter */}
            <Select value={selectedStatus} onValueChange={setSelectedStatus}>
              <SelectTrigger className="h-9 text-xs w-[130px]">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Status</SelectItem>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="DRAFT">Draft</SelectItem>
                <SelectItem value="INACTIVE">Inactive</SelectItem>
              </SelectContent>
            </Select>

            {/* Technical Group Filter */}
            <Select value={selectedTechGroup} onValueChange={setSelectedTechGroup}>
              <SelectTrigger className="h-9 text-xs w-[150px]">
                <SelectValue placeholder="All Tech Groups" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Tech Groups</SelectItem>
                {techGroups?.map((tg: any) => (
                  <SelectItem key={tg.id} value={String(tg.id)}>
                    {tg.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Campus Filter */}
            <Select value={selectedCampus} onValueChange={setSelectedCampus}>
              <SelectTrigger className="h-9 text-xs w-[150px]">
                <SelectValue placeholder="All Campuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Campuses</SelectItem>
                {campuses?.map((c: any) => (
                  <SelectItem key={c.id} value={String(c.id)}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {(search || selectedStatus !== "ALL" || selectedTechGroup !== "ALL" || selectedCampus !== "ALL") && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch("");
                  setSelectedStatus("ALL");
                  setSelectedTechGroup("ALL");
                  setSelectedCampus("ALL");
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
                <TableHead className="w-[180px] font-bold text-xs uppercase">Program Code & Ver</TableHead>
                <TableHead className="font-bold text-xs uppercase">Program Name</TableHead>
                <TableHead className="w-[160px] font-bold text-xs uppercase">Technical Group</TableHead>
                <TableHead className="w-[150px] font-bold text-xs uppercase">Campus Scope</TableHead>
                <TableHead className="w-[110px] text-center font-bold text-xs uppercase">Topics</TableHead>
                <TableHead className="w-[100px] text-center font-bold text-xs uppercase">Status</TableHead>
                <TableHead className="w-[120px] font-bold text-xs uppercase">Updated</TableHead>
                <TableHead className="w-[60px] text-right font-bold text-xs uppercase"></TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={8} className="h-36 text-center text-muted-foreground text-xs">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-primary" />
                    Loading training programs...
                  </TableCell>
                </TableRow>
              ) : programs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="h-40 text-center text-muted-foreground">
                    <GraduationCap className="h-10 w-10 mx-auto text-muted-foreground/30 mb-2" />
                    <p className="font-semibold text-sm">No training programs found</p>
                    <p className="text-xs">Try adjusting your search criteria or create a new program.</p>
                  </TableCell>
                </TableRow>
              ) : (
                programs.map((program) => (
                  <TableRow key={program.id} className="hover:bg-muted/30 transition-colors">
                    {/* Code & Version */}
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-foreground">
                          {program.code}
                        </span>
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0 font-medium">
                          v{program.version}
                        </Badge>
                      </div>
                    </TableCell>

                    {/* Program Name */}
                    <TableCell>
                      <Link
                        to={`/training-programs/${program.id}/detail`}
                        className="font-bold text-sm text-foreground hover:text-primary transition-colors block line-clamp-1"
                      >
                        {program.name}
                      </Link>
                    </TableCell>

                    {/* Tech Group */}
                    <TableCell>
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-primary/10 text-primary">
                        {program.technicalGroupName || program.technicalGroupCode || "Tech"}
                      </span>
                    </TableCell>

                    {/* Campus Scope */}
                    <TableCell className="text-xs">
                      {program.academyBrandName ? (
                        <span className="text-foreground font-medium flex items-center gap-1">
                          <Building2 className="h-3 w-3 text-muted-foreground" />
                          {program.academyBrandName}
                        </span>
                      ) : (
                        <span className="text-muted-foreground italic">Universal (All)</span>
                      )}
                    </TableCell>

                    {/* Total Topics */}
                    <TableCell className="text-center">
                      <span className="inline-flex items-center gap-1 font-mono text-xs font-bold px-2 py-0.5 rounded bg-muted">
                        <BookOpen className="h-3 w-3 text-primary" />
                        {program.totalTopics}
                      </span>
                    </TableCell>

                    {/* Status */}
                    <TableCell className="text-center">{statusBadge(program.status)}</TableCell>

                    {/* Updated At */}
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDate(program.updatedAt)}
                    </TableCell>

                    {/* Actions Menu */}
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-44 text-xs">
                          <DropdownMenuItem onClick={() => navigate(`/training-programs/${program.id}/detail`)}>
                            <Eye className="h-3.5 w-3.5 mr-2" /> View Details
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() =>
                              navigate(`/training-programs/${program.id}/edit`, {
                                state: { from: location.pathname + location.search },
                              })
                            }
                          >
                            <Pen className="h-3.5 w-3.5 mr-2" /> Edit Program
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleOpenClone(program)}>
                            <Copy className="h-3.5 w-3.5 mr-2" /> Clone New Version
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => setDeleteTarget(program)}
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

      {/* Clone Modal */}
      <TrainingProgramCloneModal
        open={cloneModalOpen}
        onOpenChange={setCloneModalOpen}
        program={cloneTarget}
        onSuccess={(newId) => {
          if (newId) navigate(`/training-programs/${newId}/detail`);
          else refetch();
        }}
      />

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Training Program</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete{" "}
              <strong className="text-foreground">
                {deleteTarget?.code} (v{deleteTarget?.version})
              </strong>
              ? This action cannot be undone.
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
              {deleteMutation.isPending ? "Deleting..." : "Delete Program"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
