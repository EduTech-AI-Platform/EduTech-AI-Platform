import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Calendar as CalendarIcon,
  ChevronRight,
  Loader2,
  Search,
} from "lucide-react";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Badge } from "@/shared/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table";
import { trainingClassApi, trainingClassQueryKeys } from "../../api/training-class.api";
import { TrainingClassStatusBadge } from "../../components/TrainingClassStatusBadge";
import type { TrainingClassSummaryDTO } from "../../types/training-class.types";

export function ClassCalendarsListPage() {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState("");

  const pagination = {
    page: 0,
    size: 100,
    sort: ["id,desc"],
  };

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: trainingClassQueryKeys.list(pagination, searchTerm),
    queryFn: () => trainingClassApi.getPage(pagination, searchTerm),
  });

  const classes: TrainingClassSummaryDTO[] = data?.content || [];

  return (
    <MainLayout
      pathName={{
        classes: "Course Management",
        calendars: "Class Calendars",
      }}
    >
      <div className="w-full space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
          <div>
            <h1 className="text-xl font-bold text-foreground flex items-center gap-2.5">
              <CalendarIcon className="h-6 w-6 text-primary" />
              Class Calendars
            </h1>
            <p className="text-xs text-muted-foreground mt-1">
              Select a training class to inspect, adjust schedules, or activate calendar versions.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Search class code or name..."
                className="pl-8 text-xs h-9"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Content Table */}
        <div className="rounded-xl border bg-card overflow-hidden">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow className="text-xs">
                <TableHead className="w-12 text-center">No</TableHead>
                <TableHead>Class Code</TableHead>
                <TableHead>Class Name</TableHead>
                <TableHead>Timeline</TableHead>
                <TableHead>Brand</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-32 text-center text-muted-foreground">
                    <div className="flex items-center justify-center gap-2">
                      <Loader2 className="h-5 w-5 animate-spin text-primary" />
                      <span>Loading classes...</span>
                    </div>
                  </TableCell>
                </TableRow>
              ) : isError ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-32 text-center text-destructive">
                    <div className="space-y-2">
                      <p>Failed to load training classes.</p>
                      <Button variant="outline" size="sm" onClick={() => void refetch()}>
                        Retry
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ) : classes.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-32 text-center text-muted-foreground">
                    No classes found.
                  </TableCell>
                </TableRow>
              ) : (
                classes.map((cls, idx) => (
                  <TableRow key={cls.id} className="hover:bg-muted/30 transition-colors">
                    <TableCell className="text-center font-medium text-muted-foreground text-xs">
                      {idx + 1}
                    </TableCell>

                    <TableCell>
                      <Link
                        to={`/classes/${cls.id}/detail?tab=calendar`}
                        className="font-bold text-primary hover:underline"
                      >
                        {cls.code}
                      </Link>
                    </TableCell>

                    <TableCell className="font-medium text-foreground text-sm max-w-xs truncate">
                      {cls.name}
                    </TableCell>

                    <TableCell className="text-xs text-muted-foreground">
                      {cls.expectedStartDate && cls.expectedEndDate ? (
                        <span>
                          {cls.expectedStartDate} &rarr; {cls.expectedEndDate}
                        </span>
                      ) : (
                        "—"
                      )}
                    </TableCell>

                    <TableCell className="text-xs font-medium text-muted-foreground">
                      {cls.academyBrandCode ? (
                        <Badge variant="outline" className="text-[10px] font-mono">
                          {cls.academyBrandCode}
                        </Badge>
                      ) : (
                        "—"
                      )}
                    </TableCell>

                    <TableCell>
                      <TrainingClassStatusBadge status={cls.status} />
                    </TableCell>

                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-xs gap-1.5 h-8 font-medium"
                          onClick={() => navigate(`/classes/${cls.id}/detail?tab=calendar`)}
                        >
                          <CalendarIcon className="h-3.5 w-3.5 text-primary" />
                          View Calendar
                          <ChevronRight className="h-3.5 w-3.5 opacity-60" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </MainLayout>
  );
}
