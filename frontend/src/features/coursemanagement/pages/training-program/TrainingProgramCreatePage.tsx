import { useState, useEffect, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Save,
  Loader2,
  Layers,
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

export function TrainingProgramCreatePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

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
  });

  const [selectedTopicIds, setSelectedTopicIds] = useState<number[]>([]);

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

  useEffect(() => {
    if (!form.technicalGroupId && techGroups && techGroups.length > 0) {
      setForm((prev) => ({
        ...prev,
        technicalGroupId: techGroups[0].id,
      }));
    }
  }, [techGroups, form.technicalGroupId]);

  // Fetch Academy Brands with fallback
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

  const createMutation = useMutation({
    mutationFn: (payload: TrainingProgramRequestDTO) => trainingProgramApi.createProgram(payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["training-program"] }),
        queryClient.invalidateQueries({ queryKey: ["training-programs-list"] }),
      ]);
      toast.success("Training Program created successfully.");
      navigate("/training-programs");
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message || "Failed to create training program.";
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
    };

    createMutation.mutate(payload);
  };

  const estimatedSessions = selectedTopicIds.length * 4;
  const estimatedHours = estimatedSessions * 4;

  return (
    <MainLayout pathName={{ "training-programs": "Training Programs", create: "Create" }}>
      <div className="max-w-6xl mx-auto w-full pb-12">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Top Header Bar */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => navigate("/training-programs")}
                className="h-9 w-9 rounded-lg"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  Create Training Program
                </h1>
                <p className="text-xs text-muted-foreground">
                  Define a new training curriculum and assign topics in order
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate("/training-programs")}
                disabled={createMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="bg-primary text-primary-foreground gap-2 font-medium"
                disabled={createMutation.isPending}
              >
                {createMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    Save Program
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Program Details: Full Width 3-Column Responsive Grid */}
          <Card className="border shadow-xs">
            <CardHeader className="border-b bg-muted/10 pb-3">
              <CardTitle className="text-base font-bold">Program Details</CardTitle>
              <CardDescription className="text-xs">
                Basic identification and curriculum metadata
              </CardDescription>
            </CardHeader>

            <CardContent className="pt-4 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="code" className="text-xs font-semibold">
                    Code <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="code"
                    placeholder="e.g. JAVA_BE"
                    value={form.code}
                    onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="version" className="text-xs font-semibold">
                    Version <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="version"
                    placeholder="e.g. 1.0"
                    value={form.version}
                    onChange={(e) => setForm((p) => ({ ...p, version: e.target.value }))}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="status" className="text-xs font-semibold">
                    Initial Status
                  </Label>
                  <Select
                    value={form.status || "DRAFT"}
                    onValueChange={(val) => setForm((p) => ({ ...p, status: val as ProgramStatus }))}
                  >
                    <SelectTrigger id="status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="DRAFT">Draft (Under construction)</SelectItem>
                      <SelectItem value="ACTIVE">Active (In use)</SelectItem>
                      <SelectItem value="INACTIVE">Inactive (Archived)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5 md:col-span-2">
                  <Label htmlFor="name" className="text-xs font-semibold">
                    Program Name <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="name"
                    placeholder="e.g. Java Backend Fresher"
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="technicalGroup" className="text-xs font-semibold">
                    Technical Group <span className="text-destructive">*</span>
                  </Label>
                  <Select
                    key={form.technicalGroupId ? `tg-${form.technicalGroupId}` : "tg-empty"}
                    value={form.technicalGroupId ? String(form.technicalGroupId) : ""}
                    onValueChange={(val) => setForm((p) => ({ ...p, technicalGroupId: Number(val) }))}
                  >
                    <SelectTrigger id="technicalGroup">
                      <SelectValue placeholder="Select technical group" />
                    </SelectTrigger>
                    <SelectContent>
                      {techGroups?.map((tg: any) => (
                        <SelectItem key={tg.id} value={String(tg.id)}>
                          {tg.name} {tg.code ? `(${tg.code})` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="academyBrand" className="text-xs font-semibold">
                    Target Academy Campus
                  </Label>
                  <Select
                    value={form.academyBrandId ? String(form.academyBrandId) : "ALL"}
                    onValueChange={(val) =>
                      setForm((p) => ({ ...p, academyBrandId: val === "ALL" ? null : Number(val) }))
                    }
                  >
                    <SelectTrigger id="academyBrand">
                      <SelectValue placeholder="Select campus" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">Universal (All Branches Nationwide)</SelectItem>
                      {academyBrands?.map((brand: any) => (
                        <SelectItem key={brand.id} value={String(brand.id)}>
                          {brand.name} ({brand.code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5 md:col-span-2">
                  <Label htmlFor="contentLink" className="text-xs font-semibold">
                    LMS / Curriculum Link
                  </Label>
                  <Input
                    id="contentLink"
                    placeholder="https://lms.fpt-software.com/..."
                    value={form.contentLink || ""}
                    onChange={(e) => setForm((p) => ({ ...p, contentLink: e.target.value }))}
                  />
                </div>

                <div className="space-y-1.5 col-span-full">
                  <Label htmlFor="description" className="text-xs font-semibold">
                    Description
                  </Label>
                  <Textarea
                    id="description"
                    placeholder="Overview of the program objectives and roadmap..."
                    rows={3}
                    value={form.description || ""}
                    onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Curriculum Calculation: Compact 1-Row Summary */}
          <Card className="border bg-primary/5 border-primary/20 shadow-xs">
            <CardContent className="p-3 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-4 text-xs">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-primary shrink-0" />
                  <span className="font-bold text-foreground">Curriculum Calculation:</span>
                </div>
                <div className="flex flex-wrap items-center gap-6">
                  <div>
                    <span className="text-muted-foreground mr-1.5">Topics Chosen:</span>
                    <span className="font-bold text-foreground">{selectedTopicIds.length} topics</span>
                  </div>
                  <div className="hidden sm:block h-3 w-px bg-border" />
                  <div>
                    <span className="text-muted-foreground mr-1.5">Estimated Sessions:</span>
                    <span className="font-bold text-foreground">{estimatedSessions} sessions</span>
                  </div>
                  <div className="hidden sm:block h-3 w-px bg-border" />
                  <div>
                    <span className="text-muted-foreground mr-1.5">Estimated Total Duration:</span>
                    <span className="font-bold text-foreground">{estimatedHours} hours</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Topic Picker: 2-Column Side-by-Side Component */}
          <ProgramTopicPicker
            allTopics={allTopics}
            selectedIds={selectedTopicIds}
            onChange={setSelectedTopicIds}
            disabled={createMutation.isPending}
          />

          {/* Bottom Action Footer */}
          <div className="flex items-center justify-between pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate("/training-programs")}
            >
              Back to Training Program List
            </Button>

            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate("/training-programs")}
                disabled={createMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="bg-primary text-primary-foreground gap-2 font-medium"
                disabled={createMutation.isPending}
              >
                {createMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    Save Program
                  </>
                )}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </MainLayout>
  );
}

