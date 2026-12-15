import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  Edit,
  Eye,
  GraduationCap,
  Loader2,
  RefreshCw,
  Search,
  UserPlus,
  Users,
} from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Badge } from "@/shared/components/ui/badge";
import { traineeApi, traineeQueryKeys } from "@/features/coursemanagement/api/trainee.api";
import { TraineeFormModal } from "./TraineeFormModal";
import type { TraineeProfile } from "@/features/coursemanagement/types/trainee.types";

const statusFilterTabs = [
  { label: "All Trainees", value: "ALL" },
  { label: "Studying", value: "STUDYING" },
  { label: "Reserved", value: "RESERVED" },
  { label: "Dropped Out", value: "DROPPED_OUT" },
  { label: "Graduated", value: "GRADUATED" },
];

const statusBadgeStyles: Record<string, string> = {
  STUDYING: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border-emerald-300",
  RESERVED: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border-amber-300",
  DROPPED_OUT: "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300 border-rose-300",
  GRADUATED: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 border-blue-300",
};

export function TraineeListPage() {
  const queryClient = useQueryClient();

  const [page, setPage] = useState(0);
  const [pageSize] = useState(10);
  const [searchInput, setSearchInput] = useState("");
  const [activeStatus, setActiveStatus] = useState("ALL");

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [traineeToEdit, setTraineeToEdit] = useState<TraineeProfile | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: traineeQueryKeys.list({
      page,
      size: pageSize,
      search: searchInput.trim() || undefined,
      academicStatus: activeStatus === "ALL" ? undefined : activeStatus,
    }),
    queryFn: () =>
      traineeApi.getTrainees({
        page,
        size: pageSize,
        search: searchInput.trim() || undefined,
        academicStatus: activeStatus === "ALL" ? undefined : activeStatus,
        sort: "createdAt,desc",
      }),
  });

  const trainees: TraineeProfile[] = data?.content || [];
  const totalElements = data?.totalElements ?? 0;
  const totalPages = data?.totalPages ?? 1;

  const handleEditClick = (trainee: TraineeProfile) => {
    setTraineeToEdit(trainee);
    setIsAddModalOpen(true);
  };

  return (
    <div className="container mx-auto p-4 md:p-6 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Users className="h-6 w-6 text-primary" />
            <span>Trainee Management (S019)</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage comprehensive trainee profiles, admission entry information, and academic records.
          </p>
        </div>


      </div>

      {/* Filter and Search Bar */}
      <div className="rounded-xl border bg-card p-4 shadow-xs space-y-4">
        {/* Status Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 border-b pb-3">
          {statusFilterTabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => {
                setActiveStatus(tab.value);
                setPage(0);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                activeStatus === tab.value
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search input & Refresh */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by code, name, email, national ID..."
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setPage(0);
              }}
              className="pl-9"
            />
          </div>

          <div role="group" aria-label="Trainee actions" className="flex flex-wrap items-center justify-end gap-2">
          <Button variant="outline" size="sm" onClick={() => void refetch()} className="h-9 gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Refresh</span>
          </Button>
        <Button
          onClick={() => {
            setTraineeToEdit(null);
            setIsAddModalOpen(true);
          }}
          className="gap-2 shadow-xs"
        >
          <UserPlus className="h-4 w-4" />
          <span>Add Trainee</span>
        </Button>
          </div>
        </div>
      </div>

      {/* Data Table */}
      <div className="rounded-xl border bg-card shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/50 border-b text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3 text-center w-12">#</th>
                <th className="px-4 py-3">Trainee Code</th>
                <th className="px-4 py-3">Full Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">University</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-center w-28">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="p-12 text-center text-muted-foreground">
                    <Loader2 className="mr-2 h-5 w-5 animate-spin inline text-primary" />
                    Loading trainees...
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-destructive">
                    Failed to load trainees.{" "}
                    <Button variant="link" size="sm" onClick={() => void refetch()}>
                      Retry
                    </Button>
                  </td>
                </tr>
              ) : trainees.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-12 text-center text-muted-foreground">
                    <GraduationCap className="h-10 w-10 mx-auto mb-2 text-muted-foreground/40" />
                    No trainees found matching the criteria.
                  </td>
                </tr>
              ) : (
                trainees.map((row, idx) => (
                  <tr key={row.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3 text-center text-xs text-muted-foreground">
                      {page * pageSize + idx + 1}
                    </td>
                    <td className="px-4 py-3 font-semibold text-primary font-mono">
                      <Link
                        to={`/trainees/${row.id}`}
                        className="hover:underline flex items-center gap-1"
                      >
                        {row.traineeCode || row.account || `#${row.id}`}
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-medium text-foreground">
                      {row.fullName || "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {row.email || "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {row.phone || "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {row.university || "—"}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <Badge
                        variant="outline"
                        className={`text-xs font-semibold border ${
                          statusBadgeStyles[row.academicStatus] || ""
                        }`}
                      >
                        {row.academicStatus || "STUDYING"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          title="View Profile Details"
                          asChild
                        >
                          <Link to={`/trainees/${row.id}`}>
                            <Eye className="h-4 w-4" />
                          </Link>
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          title="Edit Profile"
                          onClick={() => handleEditClick(row)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t text-xs text-muted-foreground">
            <span>
              Showing {page * pageSize + 1} -{" "}
              {Math.min((page + 1) * pageSize, totalElements)} of {totalElements}
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="h-8 w-8 p-0"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="px-2">
                Page {page + 1} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages - 1}
                onClick={() => setPage((p) => p + 1)}
                className="h-8 w-8 p-0"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Trainee Form Modal */}
      <TraineeFormModal
        open={isAddModalOpen}
        onOpenChange={setIsAddModalOpen}
        traineeToEdit={traineeToEdit}
        onSuccess={() => {
          void queryClient.invalidateQueries({ queryKey: traineeQueryKeys.all });
        }}
      />
    </div>
  );
}
