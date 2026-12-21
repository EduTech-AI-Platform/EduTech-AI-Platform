import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { GraduationCap } from "lucide-react";
import { PageScaffold } from "@/shared/components/page/PageScaffold";
import type { FileFormat } from "@/shared/types";
import { managedTraineeQueryKeys, myTraineeApi } from "@/features/usermanagement/api/managed-trainee.api";
import {
  MANAGED_TRAINEE_PERMISSIONS,
  type ManagedTraineeQuery,
} from "@/features/usermanagement/types/managed-trainee";
import {
  ManagedTraineeTable,
  TeachingClassOverview,
  TeachingClassSidebar,
  toClassStatuses,
  type ClassStatusFilter,
} from "@/features/usermanagement/components/managed-trainee";

/** Instructor views the trainees of the classes they teach as TRAINER / MASTER_TRAINER. */
const STATUS_FILTERS: ClassStatusFilter[] = ["ONGOING", "DRAFT", "COMPLETED", "CANCELLED", "ALL"];

export default function MyTraineesPage() {
  // Deep link from the instructor home page: /my-trainees?classId=12&classStatus=DRAFT
  const [searchParams] = useSearchParams();
  const [statusFilter, setStatusFilter] = useState<ClassStatusFilter>(() => {
    const requested = searchParams.get("classStatus")?.toUpperCase() as ClassStatusFilter | undefined;
    return requested && STATUS_FILTERS.includes(requested) ? requested : "ONGOING";
  });
  const [selectedClassId, setSelectedClassId] = useState<number | null>(() => {
    const requested = Number(searchParams.get("classId"));
    return Number.isFinite(requested) && requested > 0 ? requested : null;
  });
  const classStatuses = useMemo(() => toClassStatuses(statusFilter), [statusFilter]);

  const classesQuery = useQuery({
    queryKey: managedTraineeQueryKeys.myClasses(classStatuses),
    queryFn: () => myTraineeApi.getClasses(classStatuses),
  });
  const classes = useMemo(() => classesQuery.data ?? [], [classesQuery.data]);

  // Keep a valid selection: the first class by default, or when the selected one is filtered out.
  const selectedClass =
    classes.find((item) => item.classId === selectedClassId) ?? classes[0] ?? null;
  const activeClassId = selectedClass?.classId ?? null;

  const fetchPage = useCallback(
    (query: ManagedTraineeQuery) => myTraineeApi.getTrainees(activeClassId!, query),
    [activeClassId],
  );
  const exportFile = useCallback(
    (format: FileFormat, query: ManagedTraineeQuery) => myTraineeApi.exportTrainees(activeClassId!, format, query),
    [activeClassId],
  );

  return (
    <PageScaffold
      title="My Trainees"
      description="Trainees of the classes you teach as Trainer or Master Trainer."
      fill
      pathName={{ "my-trainees": "My Trainees" }}
    >
      <div className="flex-1 flex flex-col md:flex-row gap-5 min-h-0 h-full w-full">
        <div className="w-full md:w-72 shrink-0">
          <TeachingClassSidebar
            classes={classes}
            loading={classesQuery.isLoading}
            error={classesQuery.isError}
            selectedClassId={activeClassId}
            onSelect={setSelectedClassId}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            onRefresh={() => classesQuery.refetch()}
            emptyMessage="You are not a trainer of any class with this status"
          />
        </div>

        <div className="flex-1 min-w-0 min-h-0 h-full flex flex-col bg-card border rounded-xl overflow-hidden shadow-xs">
          {!selectedClass ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-muted-foreground gap-3">
              <GraduationCap className="h-12 w-12 text-muted-foreground/40" />
              <p className="font-medium text-sm">
                {classesQuery.isLoading
                  ? "Loading your classes..."
                  : classes.length === 0
                    ? "No classes to show. Try another class status."
                    : "Please select a class from the left panel"}
              </p>
            </div>
          ) : (
            <>
              <TeachingClassOverview trainingClass={selectedClass} />
              <div className="flex-1 min-h-0 p-4 overflow-x-auto overflow-y-hidden">
                <ManagedTraineeTable
                  key={selectedClass.classId}
                  scopeKey={`me-${selectedClass.classId}`}
                  readPermission={MANAGED_TRAINEE_PERMISSIONS.self}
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
