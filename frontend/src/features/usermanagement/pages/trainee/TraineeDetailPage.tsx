import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  Award,
  Building,
  Edit,
  History,
  IdCard,
  Loader2,
  Mail,
  Phone,
  RefreshCw,
  User,
} from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import { traineeApi, traineeQueryKeys } from "@/features/coursemanagement/api/trainee.api";
import { TraineeGeneralInfoTab } from "../../components/trainee/TraineeGeneralInfoTab";
import { TraineeEntryInfoTab } from "../../components/trainee/TraineeEntryInfoTab";
import { TraineeTrainingHistoryTab } from "../../components/trainee/TraineeTrainingHistoryTab";
import { TraineeFormModal } from "./TraineeFormModal";
import type { TraineeProfile } from "@/features/coursemanagement/types/trainee.types";

const statusBadges: Record<string, string> = {
  STUDYING: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border-emerald-300",
  RESERVED: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border-amber-300",
  DROPPED_OUT: "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300 border-rose-300",
  GRADUATED: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 border-blue-300",
};

export function TraineeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const traineeId = Number(id);

  const [activeTab, setActiveTab] = useState("general");
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const {
    data: trainee,
    isLoading,
    isError,
    refetch,
  } = useQuery<TraineeProfile>({
    queryKey: traineeQueryKeys.profile(traineeId),
    queryFn: () => traineeApi.getTraineeProfile(traineeId),
    enabled: !isNaN(traineeId) && traineeId > 0,
  });

  if (isLoading) {
    return (
      <div className="flex h-[450px] w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <span className="ml-3 text-sm text-muted-foreground">Loading trainee profile...</span>
      </div>
    );
  }

  if (isError || !trainee) {
    return (
      <div className="container mx-auto p-6 space-y-4">
        <Button variant="ghost" onClick={() => navigate(-1)} className="gap-2">
          <ArrowLeft className="h-4 w-4" /> Back
        </Button>
        <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-8 text-center text-destructive">
          <p className="font-semibold">Unable to load trainee details.</p>
          <p className="text-xs text-muted-foreground mt-1">
            The trainee ID #{id} may not exist or an error occurred while fetching data.
          </p>
          <Button variant="outline" size="sm" onClick={() => void refetch()} className="mt-4">
            <RefreshCw className="mr-2 h-4 w-4" /> Try Again
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 md:p-6 space-y-6">
      {/* Top Navigation & Breadcrumb */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (window.history.length > 1) {
                navigate(-1);
              } else {
                navigate("/trainees");
              }
            }}
            className="h-8 gap-1.5"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Trainee List</span>
          </Button>
          <div className="text-xs text-muted-foreground">
            Trainees / <span className="font-medium text-foreground">{trainee.traineeCode}</span>
          </div>
        </div>

        <Button
          onClick={() => setIsEditModalOpen(true)}
          className="gap-2 shadow-xs"
        >
          <Edit className="h-4 w-4" />
          <span>Edit Profile</span>
        </Button>
      </div>

      {/* Trainee Header Banner */}
      <div className="rounded-xl border bg-card p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary text-xl font-bold uppercase tracking-wider border border-primary/20">
              {trainee.fullName?.slice(0, 2) || trainee.traineeCode?.slice(0, 2) || "TR"}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  {trainee.fullName || trainee.traineeCode}
                </h1>
                <Badge
                  variant="outline"
                  className={`font-semibold text-xs border ${
                    statusBadges[trainee.academicStatus] || "border-border"
                  }`}
                >
                  {trainee.academicStatus || "STUDYING"}
                </Badge>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <IdCard className="h-3.5 w-3.5" />
                  <strong className="text-foreground font-mono">{trainee.traineeCode}</strong>
                </span>
                {trainee.email && (
                  <span className="flex items-center gap-1">
                    <Mail className="h-3.5 w-3.5" />
                    <span>{trainee.email}</span>
                  </span>
                )}
                {trainee.phone && (
                  <span className="flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5" />
                    <span>{trainee.phone}</span>
                  </span>
                )}
                {trainee.university && (
                  <span className="flex items-center gap-1">
                    <Building className="h-3.5 w-3.5" />
                    <span>{trainee.university}</span>
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3 FAMS Tabs: General (S036), Entry Info (S037), Training History (S038) */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="bg-muted/60 p-1 border">
          <TabsTrigger value="general" className="gap-2 text-xs md:text-sm">
            <User className="h-4 w-4" />
            <span>General Profile (S036)</span>
          </TabsTrigger>
          <TabsTrigger value="entry" className="gap-2 text-xs md:text-sm">
            <Award className="h-4 w-4" />
            <span>Entry Info (S037)</span>
          </TabsTrigger>
          <TabsTrigger value="history" className="gap-2 text-xs md:text-sm">
            <History className="h-4 w-4" />
            <span>Training History (S038)</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="general" className="mt-4">
          <TraineeGeneralInfoTab trainee={trainee} />
        </TabsContent>

        <TabsContent value="entry" className="mt-4">
          <TraineeEntryInfoTab
            trainee={trainee}
            onEditClick={() => setIsEditModalOpen(true)}
          />
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          <TraineeTrainingHistoryTab traineeId={trainee.id} />
        </TabsContent>
      </Tabs>

      {/* Edit Trainee Modal */}
      <TraineeFormModal
        open={isEditModalOpen}
        onOpenChange={setIsEditModalOpen}
        traineeToEdit={trainee}
        onSuccess={() => {
          void refetch();
        }}
      />
    </div>
  );
}
