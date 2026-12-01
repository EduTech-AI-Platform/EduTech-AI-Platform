import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { GraduationCap, RefreshCw, UserCheck } from "lucide-react";
import { PageScaffold } from "@/shared/components/page/PageScaffold";
import { HierarchySidebar } from "@/shared/components/hierarchy";
import { TooltipWrapper } from "@/shared/components/datatable/common/TooltipWrapper";
import { Button } from "@/shared/components/ui/button";
import type { FileFormat } from "@/shared/types";
import {
  instructorTraineeApi,
  managedTraineeQueryKeys,
} from "@/features/usermanagement/api/managed-trainee.api";
import {
  MANAGED_TRAINEE_PERMISSIONS,
  type InstructorOption,
  type ManagedTraineeQuery,
} from "@/features/usermanagement/types/managed-trainee";
import {
  ManagedTraineeTable,
  TeachingClassOverview,
  TeachingClassSidebar,
  toClassStatuses,
  type ClassStatusFilter,
} from "@/features/usermanagement/components/managed-trainee";

/** Large enough to list every instructor in scope; the sidebar filters client-side. */
const INSTRUCTOR_PAGE_SIZE = 500;

const instructorLabel = (item: InstructorOption) => item.fullName?.trim() || item.email || item.userCode || `User ${item.userId}`;

/** Admin / manager: pick an instructor, then a class, to see the trainees that instructor manages. */
export default function InstructorTraineesPage() {
  const [selectedInstructorId, setSelectedInstructorId] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState<ClassStatusFilter>("ONGOING");
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);
  const classStatuses = useMemo(() => toClassStatuses(statusFilter), [statusFilter]);

  // 1. Instructors in the caller's department scope
  const instructorsQuery = useQuery({
    queryKey: managedTraineeQueryKeys.instructors(""),
    queryFn: () => instructorTraineeApi.getInstructors({ page: 0, size: INSTRUCTOR_PAGE_SIZE }),
  });
  const instructors = useMemo(() => instructorsQuery.data?.content ?? [], [instructorsQuery.data]);
  const selectedInstructor = instructors.find((item) => item.userId === selectedInstructorId) ?? null;

  // 2. Classes of the selected instructor
  const classesQuery = useQuery({
    queryKey: managedTraineeQueryKeys.instructorClasses(selectedInstructorId ?? 0, classStatuses),
    queryFn: () => instructorTraineeApi.getClasses(selectedInstructorId!, classStatuses),
    enabled: selectedInstructorId !== null,
  });
  const classes = useMemo(
    () => (selectedInstructorId === null ? [] : classesQuery.data ?? []),
    [classesQuery.data, selectedInstructorId],
  );

  // Keep a valid selection: the first class by default, or when the selected one is filtered out.
  const selectedClass =
    classes.find((item) => item.classId === selectedClassId) ?? classes[0] ?? null;
  const activeClassId = selectedClass?.classId ?? null;

  const handleSelectInstructor = (id: number | null) => {
    setSelectedInstructorId(id);
    setSelectedClassId(null);
  };

  const fetchPage = useCallback(
    (query: ManagedTraineeQuery) =>
      instructorTraineeApi.getTrainees(selectedInstructorId!, activeClassId!, query),
    [selectedInstructorId, activeClassId],
  );
  const exportFile = useCallback(
    (format: FileFormat, query: ManagedTraineeQuery) =>
      instructorTraineeApi.exportTrainees(selectedInstructorId!, activeClassId!, format, query),
    [selectedInstructorId, activeClassId],
  );

  const emptyText = !selectedInstructor
    ? "Please select an instructor from the left panel"
    : classesQuery.isLoading
      ? "Loading classes..."
      : classes.length === 0
        ? "This instructor has no class with this status"
        : "Please select a class";

  return (
    <PageScaffold
      title="Instructor Trainees"
      description="Select an instructor and a class to see the trainees that instructor manages."
      fill
      pathName={{ "instructor-trainees": "Instructor Trainees" }}
    >
      <div className="flex-1 flex flex-col md:flex-row gap-5 min-h-0 h-full w-full">
        {/* Left column: instructors (top) + classes of the selected instructor (bottom) */}
        <div className="w-full md:w-72 shrink-0 flex flex-col gap-4 min-h-0 md:h-full">
          <HierarchySidebar<InstructorOption>
            className="min-h-[260px] md:min-h-0 md:flex-1"
            title="Instructors"
            icon={UserCheck}
            count={instructors.length}
            headerActions={
              <TooltipWrapper content="Refresh instructors">
                <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => instructorsQuery.refetch()}>
                  <RefreshCw className="h-3.5 w-3.5 text-muted-foreground" />
                </Button>
              </TooltipWrapper>
            }
            searchPlaceholder="Search instructors..."
            items={instructors}
            getId={(item) => item.userId}
            getLabel={instructorLabel}
            searchFilter={(item, term) =>
              Boolean(
                item.fullName?.toLowerCase().includes(term) ||
                  item.email?.toLowerCase().includes(term) ||
                  item.userCode?.toLowerCase().includes(term),
              )
            }
            selectedId={selectedInstructorId}
            onSelect={(id) => handleSelectInstructor(id !== null ? Number(id) : null)}
            renderBadge={(item) => (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-muted text-muted-foreground shrink-0">
                {item.teachingClassCount}
              </span>
            )}
            renderSubtext={(item) => (
              <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground mt-0.5">
                <span className="font-mono text-[10px] truncate">{item.userCode ?? "—"}</span>
                <span className="truncate max-w-[130px] text-[10px]">{item.email}</span>
              </div>
            )}
            loading={instructorsQuery.isLoading}
            emptyMessage={instructorsQuery.isError ? "Failed to load instructors" : "No instructors in your scope"}
          />
          <TeachingClassSidebar
            className="min-h-[260px] md:min-h-0 md:flex-1"
            classes={classes}
            loading={selectedInstructorId !== null && classesQuery.isLoading}
            error={classesQuery.isError}
            selectedClassId={activeClassId}
            onSelect={setSelectedClassId}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            onRefresh={() => classesQuery.refetch()}
            emptyMessage={selectedInstructor ? "No classes with this status" : "Select an instructor first"}
          />
        </div>

        {/* Right column: trainees */}
        <div className="flex-1 min-w-0 min-h-0 h-full flex flex-col bg-card border rounded-xl overflow-hidden shadow-xs">
          {!selectedInstructor || !selectedClass ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-muted-foreground gap-3">
              <GraduationCap className="h-12 w-12 text-muted-foreground/40" />
              <p className="font-medium text-sm">{emptyText}</p>
            </div>
          ) : (
            <>
              <TeachingClassOverview
                trainingClass={selectedClass}
                subtitle={<span>Instructor: {instructorLabel(selectedInstructor)}</span>}
              />
              <div className="flex-1 min-h-0 p-4 overflow-x-auto overflow-y-hidden">
                <ManagedTraineeTable
                  key={`${selectedInstructor.userId}-${selectedClass.classId}`}
                  scopeKey={`instructor-${selectedInstructor.userId}-${selectedClass.classId}`}
                  readPermission={MANAGED_TRAINEE_PERMISSIONS.admin}
                  fetchPage={fetchPage}
                  exportFile={exportFile}
                />
              </div>
            </>
          )}
        </div>
      </div>
    </PageScaffold>
  );
}
