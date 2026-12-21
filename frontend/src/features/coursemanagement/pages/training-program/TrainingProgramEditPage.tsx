import { useState, useEffect, useRef, useMemo, type FormEvent } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Save,
  Loader2,
  Layers,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card";
import { toast } from "sonner";
import { trainingProgramApi } from "../../api/training-program.api";
import { technicalGroupApi } from "../../api/technical-group.api";
import { academyBrandApi } from "../../api/academy-brand.api";
import { topicApi } from "../../api/topic.api";
import { ProgramTopicPicker } from "../../components/ProgramTopicPicker";
import type { ProgramStatus, TrainingProgramRequestDTO } from "../../types/training-program.types";
import mockTechnicalGroups from "../../data/technical-group.json";

const FALLBACK_ACADEMY_BRANDS = [
  { id: 1, code: "HCM", name: "F-Town HCM" },
  { id: 2, code: "HN", name: "F-Ville Ha Noi" },
  { id: 3, code: "DN", name: "F-Complex Da Nang" },
  { id: 4, code: "CT", name: "Can Tho Campus" },
  { id: 5, code: "QN", name: "Quy Nhon Campus" },
];

export function TrainingProgramEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  // Return to the page that opened Edit; fallback to detail when opened directly
  const backTo =
    (location.state as { from?: string } | null)?.from ??
    (id ? `/training-programs/${id}/detail` : "/training-programs");

  const handleBack = () => navigate(backTo);

  const [form, setForm] = useState<TrainingProgramRequestDTO>({
    code: "",
    version: "1.0",
    name: "",
    technicalGroupId: 1,
    academyBrandId: null,
    status: "DRAFT",
    contentLink: "",
    description: "",
    isActive: true,
    rowVersion: 0,
  });

  const [selectedTopicIds, setSelectedTopicIds] = useState<number[]>([]);
  const initializedRef = useRef(false);
  const [conflictError, setConflictError] = useState<string | null>(null);

  // Load existing program data
  const { data: program, isLoading: isProgramLoading } = useQuery({
    queryKey: ["training-program-edit-data", id],
    queryFn: () => trainingProgramApi.getById(id as string),
    enabled: !!id,
  });

  // Fetch Technical Groups with fallback
  const { data: techGroups } = useQuery({
    queryKey: ["technical-groups-select"],
    queryFn: async () => {
      try {
        const res = await technicalGroupApi.getPageWithFallback({ page: 0, size: 100 });
        if (res && res.content?.length > 0) return res.content;
      } catch { /* fallback to mock data */ }
      return mockTechnicalGroups as any[];
    },
    initialData: mockTechnicalGroups as any[],
  });

  const technicalGroups = useMemo(() => {
    const list = Array.isArray(techGroups) ? [...techGroups] : [...(mockTechnicalGroups as any[])];

    const currentId = form.technicalGroupId || program?.technicalGroupId || (program as any)?.technicalGroup?.id;
    if (currentId && !list.some((tg: any) => String(tg.id) === String(currentId))) {
      list.unshift({
        id: Number(currentId),
        name: program?.technicalGroupName || (program as any)?.technicalGroup?.name || `Technical Group #${currentId}`,
        code: program?.technicalGroupCode || (program as any)?.technicalGroup?.code || "",
        isActive: true,
      } as any);
    }

    return list;
  }, [techGroups, form.technicalGroupId, program]);

  // Form initialization using useRef to prevent reset on query refetch
  useEffect(() => {
    if (program && !initializedRef.current) {
      initializedRef.current = true;

      let tgId =
        program.technicalGroupId ??
        (program as any).technicalGroup?.id ??
        (program as any).technical_group_id;

      if (!tgId && techGroups && (program.technicalGroupCode || program.technicalGroupName)) {
        const matched = techGroups.find(
          (g: any) =>
            (program.technicalGroupCode && g.code?.toUpperCase() === program.technicalGroupCode.toUpperCase()) ||
            (program.technicalGroupName && g.name?.toLowerCase() === program.technicalGroupName.toLowerCase()),
        );
        if (matched) tgId = matched.id;
      }

      setForm({
        id: program.id,
        code: program.code,
        version: program.version,
        name: program.name,
        technicalGroupId: tgId != null ? Number(tgId) : 1,
        academyBrandId: program.academyBrandId ?? (program as any).academyBrand?.id ?? null,
        status: program.status,
        contentLink: program.contentLink || "",
        description: program.description || "",
        isActive: program.isActive ?? true,
        rowVersion: program.rowVersion ?? 0,
      });

      if (program.programTopics && program.programTopics.length > 0) {
        setSelectedTopicIds(program.programTopics.map((pt) => pt.topicId));
      }
    }
  }, [program, techGroups]);

  // Fetch Academy Brands
  const { data: academyBrands } = useQuery({
    queryKey: ["academy-brands-select"],
    queryFn: async () => {
      try {
        const res = await academyBrandApi.getPage({ page: 0, size: 50 });
        if (res && res.content?.length > 0) return res.content;
      } catch { /* fallback to mock data */ }
      return FALLBACK_ACADEMY_BRANDS;
    },
    initialData: FALLBACK_ACADEMY_BRANDS,
  });

  // Fetch all available Topics
  const { data: allTopics = [] } = useQuery({
    queryKey: ["all-topics-for-program"],
    queryFn: async () => {
      const res = await topicApi.getPage({ page: 0, size: 100 });
      return res?.content || [];
    },
  });

  const handleReloadLatest = async () => {
    initializedRef.current = false;
    setConflictError(null);
    await queryClient.invalidateQueries({ queryKey: ["training-program-edit-data", id] });
    toast.info("Form refreshed with latest data from server.");
  };

  const updateMutation = useMutation({
    mutationFn: (payload: TrainingProgramRequestDTO) =>
      trainingProgramApi.updateProgram(id as string, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["training-programs"] });
      await queryClient.invalidateQueries({ queryKey: ["training-program-detail", id] });
      queryClient.removeQueries({ queryKey: ["training-program-edit-data", id] });
      toast.success("Training Program updated successfully.");
      navigate(backTo);
    },
    onError: (err: any) => {
      const status = err?.response?.status;
      const msg = err?.response?.data?.message || "Failed to update training program.";
      if (status === 409) {
        setConflictError(
          msg || "This training program was modified by another user. Reloading will refresh to the newest version."
        );
        toast.error("Conflict detected: This program was modified by another user.", {
          duration: 10000,
          action: {
            label: "Reload latest data",
            onClick: () => handleReloadLatest(),
          },
        });
        return;
      }
      toast.error(msg);
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.code.trim()) {
      toast.error("Program Code is required.");
      return;
    }
    if (!form.version.trim()) {
      toast.error("Version is required.");
      return;
    }
    if (!form.name.trim()) {
      toast.error("Program Name is required.");
      return;
    }
    if (selectedTopicIds.length === 0) {
      toast.error("Please select at least one topic for this training program.");
      return;
    }

    const payload: TrainingProgramRequestDTO = {
      ...form,
      topicIds: selectedTopicIds,
      isActive: form.isActive ?? true,
      rowVersion: form.rowVersion ?? program?.rowVersion ?? 0,
    };

    updateMutation.mutate(payload);
  };

  const estimatedSessions = selectedTopicIds.length * 4;
  const estimatedHours = estimatedSessions * 4;

  if (isProgramLoading) {
    return (
      <MainLayout pathName={{ "training-programs": "Training Programs", edit: "Edit" }}>
        <div className="h-64 flex items-center justify-center text-muted-foreground">
          Loading program data...
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout pathName={{ "training-programs": "Training Programs", edit: "Edit" }}>
      <div className="w-full h-full min-h-0 flex flex-col">
        <form onSubmit={handleSubmit} className="flex flex-col w-full xl:h-[calc(100vh-130px)] xl:min-h-0">
          {/* Sticky Header Bar */}
          <div className="sticky top-0 z-20 bg-background/95 backdrop-blur border-b pb-3 pt-0 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={handleBack}
                className="h-9 w-9 rounded-lg"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                  Edit Training Program
                </h1>
                <p className="text-xs text-muted-foreground">
                  Update curriculum details, parameters, and topic sequence
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={handleBack}
                disabled={updateMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="bg-primary text-primary-foreground gap-2 font-medium"
                disabled={updateMutation.isPending}
              >
                {updateMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    Save Changes
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Conflict Alert Banner (409) with manual reload */}
          {conflictError && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-900 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0 my-3">
              <div className="flex items-center gap-3">
                <AlertTriangle className="h-5 w-5 text-red-600 flex-shrink-0" />
                <div>
                  <p className="font-semibold text-sm">Concurrent Modification Conflict (409)</p>
                  <p className="text-xs text-red-700">{conflictError}</p>
                </div>
              </div>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={handleReloadLatest}
                className="flex items-center gap-1.5 whitespace-nowrap self-start sm:self-center"
              >
                <RefreshCw className="h-4 w-4" />
                Reload Latest Data
              </Button>
            </div>
          )}

          {/* Main 3-Column Screen-Fit Grid */}
          <div className="flex-1 min-h-0 flex flex-col xl:grid xl:grid-cols-[340px_1fr] 2xl:grid-cols-[360px_1fr] gap-4 mt-3">
            {/* Column 1: Program Details & Compact Stats */}
            <Card className="flex flex-col min-h-0 border bg-card shadow-xs rounded-xl overflow-hidden">
              <CardHeader className="shrink-0 p-3.5 border-b bg-muted/10">
                <CardTitle className="text-sm font-bold">Program Details</CardTitle>
                <CardDescription className="text-[11px]">
                  Basic identification and parameters
                </CardDescription>
              </CardHeader>

              <CardContent className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3">
                {/* Row 1: Code & Version */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label htmlFor="code" className="text-xs font-semibold">
                      Code <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="code"
                      value={form.code}
                      onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                      required
                      className="h-8 text-xs font-mono font-medium"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="version" className="text-xs font-semibold">
                      Version <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="version"
                      value={form.version}
                      onChange={(e) => setForm((p) => ({ ...p, version: e.target.value }))}
                      required
                      className="h-8 text-xs font-medium"
                    />
                  </div>
                </div>

                {/* Row 2: Status & Technical Group */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label htmlFor="status" className="text-xs font-semibold">
                      Status
                    </Label>
                    <Select
                      key={form.status ? `status-${form.status}` : "status-draft"}
                      value={form.status || "DRAFT"}
                      onValueChange={(val) => setForm((p) => ({ ...p, status: val as ProgramStatus }))}
                    >
                      <SelectTrigger id="status" className="w-full h-8 text-xs">
                        <SelectValue placeholder="Status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="DRAFT" className="text-xs">Draft</SelectItem>
                        <SelectItem value="ACTIVE" className="text-xs">Active</SelectItem>
                        <SelectItem value="INACTIVE" className="text-xs">Inactive</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="technicalGroup" className="text-xs font-semibold">
                      Tech Group <span className="text-destructive">*</span>
                    </Label>
                    <Select
                      key={form.technicalGroupId ? `tg-${form.technicalGroupId}` : "tg-empty"}
                      value={form.technicalGroupId ? String(form.technicalGroupId) : ""}
                      onValueChange={(val) => setForm((p) => ({ ...p, technicalGroupId: Number(val) }))}
                    >
                      <SelectTrigger id="technicalGroup" className="w-full h-8 text-xs">
                        <SelectValue placeholder="Select" />
                      </SelectTrigger>
                      <SelectContent>
                        {technicalGroups.map((tg: any) => (
                          <SelectItem key={tg.id} value={String(tg.id)} className="text-xs">
                            {tg.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Row 3: Program Name */}
                <div className="space-y-1">
                  <Label htmlFor="name" className="text-xs font-semibold">
                    Program Name <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="name"
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    required
                    className="h-8 text-xs font-medium"
                  />
                </div>

                {/* Row 4: Target Academy Campus */}
                <div className="space-y-1">
                  <Label htmlFor="academyBrand" className="text-xs font-semibold">
                    Target Academy Campus
                  </Label>
                  <Select
                    key={form.academyBrandId ? `campus-${form.academyBrandId}` : "campus-all"}
                    value={form.academyBrandId ? String(form.academyBrandId) : "ALL"}
                    onValueChange={(val) =>
                      setForm((p) => ({ ...p, academyBrandId: val === "ALL" ? null : Number(val) }))
                    }
                  >
                    <SelectTrigger id="academyBrand" className="w-full h-8 text-xs">
                      <SelectValue placeholder="Select campus" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL" className="text-xs">Universal (All Branches)</SelectItem>
                      {academyBrands?.map((brand: any) => (
                        <SelectItem key={brand.id} value={String(brand.id)} className="text-xs">
                          {brand.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Row 5: Content Link */}
                <div className="space-y-1">
                  <Label htmlFor="contentLink" className="text-xs font-semibold">
                    LMS / Curriculum Link
                  </Label>
                  <Input
                    id="contentLink"
                    placeholder="https://lms.fpt-software.com/..."
                    value={form.contentLink || ""}
                    onChange={(e) => setForm((p) => ({ ...p, contentLink: e.target.value }))}
                    className="h-8 text-xs"
                  />
                </div>

                {/* Row 6: Description */}
                <div className="space-y-1">
                  <Label htmlFor="description" className="text-xs font-semibold">
                    Description
                  </Label>
                  <Textarea
                    id="description"
                    rows={3}
                    placeholder="Provide overview of this program..."
                    value={form.description || ""}
                    onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                    className="text-xs resize-y h-20 min-h-[60px] overflow-y-auto [field-sizing:normal]"
                  />
                </div>

                {/* Curriculum Calculation Stats Box */}
                <div className="pt-2 border-t space-y-1.5 text-xs bg-muted/30 p-2.5 rounded-lg border">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-foreground mb-1">
                    <Layers className="h-3.5 w-3.5 text-primary" />
                    <span>Curriculum Stats</span>
                  </div>
                  <div className="flex items-center justify-between text-muted-foreground text-[11px]">
                    <span>Topics Chosen:</span>
                    <span className="font-bold text-foreground">{selectedTopicIds.length} topics</span>
                  </div>
                  <div className="flex items-center justify-between text-muted-foreground text-[11px]">
                    <span>Estimated Sessions:</span>
                    <span className="font-bold text-foreground">{estimatedSessions} sessions</span>
                  </div>
                  <div className="flex items-center justify-between text-muted-foreground text-[11px]">
                    <span>Estimated Duration:</span>
                    <span className="font-bold text-foreground">{estimatedHours} hours</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Column 2: Topic Picker taking remaining space */}
            <div className="flex-1 min-h-0 h-full">
              <ProgramTopicPicker
                allTopics={allTopics}
                selectedIds={selectedTopicIds}
                onChange={setSelectedTopicIds}
                disabled={updateMutation.isPending}
              />
            </div>
          </div>
        </form>
      </div>
    </MainLayout>
  );
}

