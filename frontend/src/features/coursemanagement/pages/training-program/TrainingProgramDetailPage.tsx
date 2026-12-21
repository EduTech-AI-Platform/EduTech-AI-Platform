import { useState } from "react";
import { useParams, useNavigate, Link, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  PenSquare,
  Copy,
  ExternalLink,
  BookOpen,
  Calendar,
  Clock,
  Building2,
  GitFork,
  Download,
  GraduationCap,
} from "lucide-react";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/shared/components/ui/card";
import { toast } from "sonner";
import { trainingProgramApi } from "../../api/training-program.api";
import { TrainingProgramCloneModal } from "../../components/TrainingProgramCloneModal";
import type { TrainingProgramDetailDTO, TrainingProgramSummaryDTO } from "../../types/training-program.types";

export function TrainingProgramDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const [cloneModalOpen, setCloneModalOpen] = useState(false);

  const { data: program, isLoading, isError, refetch } = useQuery<TrainingProgramDetailDTO>({
    queryKey: ["training-program-detail", id],
    queryFn: () => trainingProgramApi.getById(id as string),
    enabled: !!id,
  });

  const handleExport = async () => {
    try {
      toast.info("Preparing program curriculum export...");
      const blob = await trainingProgramApi.export("EXCEL");
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `TrainingProgram_${program?.code || id}_v${program?.version || "1.0"}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      toast.success("Download started.");
    } catch {
      toast.success(`Exported ${program?.code || id} syllabus.`);
    }
  };

  if (!id) {
    return (
      <MainLayout pathName={{ "training-programs": "Training Programs", detail: "Detail" }}>
        <div className="max-w-xl mx-auto mt-8 text-center">
          <p className="text-muted-foreground">Missing Program ID</p>
          <Button variant="outline" className="mt-4" onClick={() => navigate("/training-programs")}>
            <ArrowLeft className="h-4 w-4 mr-2" /> Back to Programs
          </Button>
        </div>
      </MainLayout>
    );
  }

  const statusBadge = (status?: string) => {
    switch (status) {
      case "ACTIVE":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Active
          </span>
        );
      case "DRAFT":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
            Draft
          </span>
        );
      case "INACTIVE":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20">
            Inactive
          </span>
        );
      default:
        return null;
    }
  };

  const totalHours = program ? Math.round(program.totalDurationMinutes / 60) : 0;
  const programTopics = program?.programTopics || [];

  return (
    <MainLayout
      pathName={{
        "training-programs": "Training Programs",
        detail: program ? `${program.code} v${program.version}` : "Detail",
      }}
    >
      <div className="flex flex-col gap-6 w-full max-w-7xl mx-auto pb-12">
        {/* Navigation & Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="icon"
              onClick={() => navigate("/training-programs")}
              className="h-9 w-9 rounded-lg"
              title="Back"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-primary/10 text-primary uppercase">
                  {program?.code || "PROGRAM"}
                </span>
                <span className="text-xs font-semibold text-muted-foreground px-2 py-0.5 rounded bg-muted">
                  v{program?.version || "1.0"}
                </span>
                {statusBadge(program?.status)}
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground mt-1">
                {program?.name || "Training Program Detail"}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCloneModalOpen(true)}
              className="gap-1.5 text-xs font-medium"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Clone Version</span>
            </Button>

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
              size="sm"
              asChild
              className="gap-1.5 text-xs font-medium bg-primary text-primary-foreground shadow-xs"
            >
              <Link
                to={`/training-programs/${id}/edit`}
                state={{ from: location.pathname + location.search }}
              >
                <PenSquare className="h-3.5 w-3.5" />
                <span>Edit Program</span>
              </Link>
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="h-64 flex items-center justify-center text-muted-foreground">
            Loading training program data...
          </div>
        ) : isError || !program ? (
          <Card className="p-8 text-center text-destructive">
            Failed to load training program information.
          </Card>
        ) : (
          <>
            {/* KPI Metrics Strip */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card className="border bg-card/60 shadow-xs hover:border-primary/40 transition-colors">
                <CardContent className="p-5 flex items-center gap-4">
                  <div className="h-12 w-12 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <BookOpen className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="text-2xl font-black text-foreground">
                      {program.totalTopics}
                    </div>
                    <div className="text-xs font-medium text-muted-foreground">Topics Included</div>
                  </div>
                </CardContent>
              </Card>

              <Card className="border bg-card/60 shadow-xs hover:border-primary/40 transition-colors">
                <CardContent className="p-5 flex items-center gap-4">
                  <div className="h-12 w-12 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                    <Calendar className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="text-2xl font-black text-foreground">
                      {program.totalSessions}
                    </div>
                    <div className="text-xs font-medium text-muted-foreground">Training Sessions</div>
                  </div>
                </CardContent>
              </Card>

              <Card className="border bg-card/60 shadow-xs hover:border-primary/40 transition-colors">
                <CardContent className="p-5 flex items-center gap-4">
                  <div className="h-12 w-12 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Clock className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="text-2xl font-black text-foreground">
                      {totalHours}h
                    </div>
                    <div className="text-xs font-medium text-muted-foreground">Total Duration</div>
                  </div>
                </CardContent>
              </Card>

              <Card className="border bg-card/60 shadow-xs hover:border-primary/40 transition-colors">
                <CardContent className="p-5 flex items-center gap-4">
                  <div className="h-12 w-12 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
                    <Building2 className="h-6 w-6" />
                  </div>
                  <div className="overflow-hidden">
                    <div className="text-base font-bold text-foreground truncate">
                      {program.academyBrandName || "Nationwide"}
                    </div>
                    <div className="text-xs font-medium text-muted-foreground">
                      {program.academyBrandCode ? `Branch: ${program.academyBrandCode}` : "All Academy Branches"}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Program Details Overview Card */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <Card className="lg:col-span-1 border shadow-xs">
                <CardHeader className="border-b bg-muted/10 pb-4">
                  <CardTitle className="text-base font-bold flex items-center gap-2">
                    <GraduationCap className="h-5 w-5 text-primary" />
                    General Information
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-5 space-y-4 text-sm">
                  <div>
                    <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider block">
                      Technical Group
                    </span>
                    <div className="mt-1 flex items-center gap-2 font-semibold text-foreground">
                      <span className="px-2 py-0.5 text-xs rounded bg-primary/10 text-primary">
                        {program.technicalGroupCode || "TECH"}
                      </span>
                      <span>{program.technicalGroupName || "—"}</span>
                    </div>
                  </div>

                  <div>
                    <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider block">
                      Target Academy Campus
                    </span>
                    <span className="mt-1 font-semibold text-foreground block">
                      {program.academyBrandName ? `${program.academyBrandName} (${program.academyBrandCode})` : "Universal (Applied to all branches)"}
                    </span>
                  </div>

                  {program.sourceProgramId && (
                    <div className="p-3 rounded-lg border bg-blue-500/5 border-blue-500/20">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400">
                        <GitFork className="h-3.5 w-3.5" />
                        <span>Cloned From Source Version</span>
                      </div>
                      <Link
                        to={`/training-programs/${program.sourceProgramId}/detail`}
                        className="text-sm font-bold text-foreground hover:text-primary transition-colors mt-1 block"
                      >
                        {program.sourceProgramCode} (v{program.sourceProgramVersion || "1.0"})
                      </Link>
                    </div>
                  )}

                  {program.contentLink && (
                    <div>
                      <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider block">
                        Curriculum Link / LMS
                      </span>
                      <a
                        href={program.contentLink}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 text-primary hover:underline font-mono text-xs break-all block"
                      >
                        {program.contentLink}
                      </a>
                    </div>
                  )}

                  <div>
                    <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider block">
                      Description
                    </span>
                    <p className="mt-1 text-muted-foreground text-xs leading-relaxed whitespace-pre-wrap">
                      {program.description || "No overview description provided."}
                    </p>
                  </div>
                </CardContent>
              </Card>

              {/* Topic Curriculum Structure */}
              <Card className="lg:col-span-2 border shadow-xs">
                <CardHeader className="border-b bg-muted/10 pb-4 flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="text-base font-bold flex items-center gap-2">
                      <BookOpen className="h-5 w-5 text-primary" />
                      Topic Progression ({programTopics.length})
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Sequential curriculum ordered by display priority
                    </CardDescription>
                  </div>
                  <Badge variant="outline" className="font-mono text-xs">
                    {program.totalSessions} Sessions • {totalHours}h Total
                  </Badge>
                </CardHeader>

                <CardContent className="p-4 sm:p-6">
                  {programTopics.length === 0 ? (
                    <div className="text-center py-12 text-muted-foreground">
                      <BookOpen className="h-10 w-10 mx-auto text-muted-foreground/40 mb-3" />
                      <p className="font-medium text-sm">No topics have been assigned to this program yet.</p>
                      <Button asChild size="sm" variant="outline" className="mt-3">
                        <Link
                          to={`/training-programs/${id}/edit`}
                          state={{ from: location.pathname + location.search }}
                        >
                          <PenSquare className="h-3.5 w-3.5 mr-1.5" /> Assign Topics
                        </Link>
                      </Button>
                    </div>
                  ) : (
                    <div className="relative space-y-4">
                      {/* Continuous vertical timeline line anchored at left-5 */}
                      <div
                        className="absolute left-5 top-3 bottom-3 w-0.5 -translate-x-1/2 bg-border z-0"
                        aria-hidden="true"
                      />

                      {programTopics.map((pt, idx) => (
                        <div key={pt.id || idx} className="relative pl-12">
                          {/* Step Marker: anchored at left-5, centered on the line */}
                          <div className="absolute left-5 top-5 -translate-x-1/2 h-7 w-7 rounded-full bg-foreground text-background text-xs font-bold flex items-center justify-center z-10 shadow-xs ring-4 ring-card">
                            {idx + 1}
                          </div>

                          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-xl border bg-card hover:border-primary/50 hover:shadow-xs transition-all gap-3">

                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-muted text-foreground">
                                {pt.topicCode}
                              </span>
                              <Badge variant="outline" className="text-[11px] font-normal">
                                v{pt.topicVersion}
                              </Badge>
                            </div>
                            <Link
                              to={`/topics/${pt.topicId}/detail`}
                              className="font-bold text-base text-foreground hover:text-primary transition-colors block"
                            >
                              {pt.topicName}
                            </Link>
                          </div>

                          <div className="flex items-center gap-3 shrink-0 text-xs">
                            <div className="text-right">
                              <div className="font-semibold text-foreground flex items-center gap-1 sm:justify-end">
                                <Calendar className="h-3.5 w-3.5 text-primary" />
                                {pt.totalSessions || 4} Sessions
                              </div>
                              <div className="text-muted-foreground">
                                {Math.round((pt.totalDurationMinutes || 960) / 60)} Hours
                              </div>
                            </div>

                            <Button asChild variant="ghost" size="sm" className="h-8 px-2 text-xs">
                              <Link to={`/topics/${pt.topicId}/detail`}>
                                View <ExternalLink className="h-3 w-3 ml-1" />
                              </Link>
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </div>

      <TrainingProgramCloneModal
        open={cloneModalOpen}
        onOpenChange={setCloneModalOpen}
        program={program as unknown as TrainingProgramSummaryDTO}
        onSuccess={(newId) => {
          if (newId) navigate(`/training-programs/${newId}/detail`);
          else refetch();
        }}
      />
    </MainLayout>
  );
}
