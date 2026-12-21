import { useState, useEffect, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Save,
  Loader2,
  Info,
  BookOpen,
  Award,
  ShieldCheck,
} from "lucide-react";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { Switch } from "@/shared/components/ui/switch";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/shared/components/ui/tabs";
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
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card";
import { toast } from "sonner";
import { extractApiErrorMessage } from "@/shared/utils/error.utils";
import { topicApi } from "../../api/topic.api";
import { technicalGroupApi } from "../../api/technical-group.api";
import type { TopicRequestDTO, TopicStatus } from "../../types/topic.types";

export function TopicCreatePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [form, setForm] = useState<TopicRequestDTO>({
    code: "",
    name: "",
    version: "1.0",
    technicalGroupId: 0,
    status: "DRAFT",
    sourceTopicId: null,
    passingScore: 6.0,
    passCriteriaNote: "",
    maxRetakeCount: 2,
    retakeScoreCap: 7.0,
    trainingAudience: "",
    courseObjectives: "",
    topicOutline: "",
    textbook: "",
    referenceMaterials: "",
    technicalRequirements: "",
    traineePrinciples: "",
    trainerPrinciples: "",
    trainingPrinciples: "",
    markingPrinciples: "",
    waiverCriteria: "",
    otherPrinciples: "",
    isActive: true,
  });

  const { data: tgData } = useQuery({
    queryKey: ["technical-groups-select-create"],
    queryFn: () => technicalGroupApi.getPage({ page: 0, size: 100 }),
  });

  const technicalGroups = tgData?.content || [];

  useEffect(() => {
    if (!form.technicalGroupId && tgData?.content && tgData.content.length > 0) {
      setForm((prev) => ({
        ...prev,
        technicalGroupId: prev.technicalGroupId || tgData.content[0].id,
      }));
    }
  }, [tgData?.content, form.technicalGroupId]);

  const createMutation = useMutation({
    mutationFn: (payload: TopicRequestDTO) => topicApi.createTopic(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["topics-configuration-list"] });
      toast.success("Topic created successfully.");
      navigate("/topics");
    },
    onError: (err: any) => {
      const msg = extractApiErrorMessage(err, "Failed to create topic.");
      toast.error(msg);
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.code.trim()) {
      toast.error("Topic code is required.");
      return;
    }
    if (!form.name.trim()) {
      toast.error("Topic name is required.");
      return;
    }
    if (form.status === "ACTIVE") {
      toast.error(
        "A new topic cannot be Active without assessments. Please create as Draft first, configure Assessment Schemes totaling 100% (Rule 5), then activate.",
      );
      return;
    }
    if (!form.technicalGroupId) {
      toast.error("Technical group is required.");
      return;
    }

    createMutation.mutate({
      ...form,
      sourceTopicId: form.sourceTopicId || null,
    });
  };

  return (
    <MainLayout pathName={{ topics: "Topic Configuration", create: "Create Topic" }}>
      <div className="max-w-5xl mx-auto w-full pb-8">
        <form onSubmit={handleSubmit}>
          <Card className="border shadow-xs">
            <CardHeader className="border-b bg-muted/10 pb-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <CardTitle className="text-xl font-bold tracking-tight">Create New Topic</CardTitle>
                  <CardDescription className="text-sm text-muted-foreground mt-0.5">
                    Define topic specifications, syllabus, pass criteria, and academic principles.
                  </CardDescription>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => navigate("/topics")}
                    disabled={createMutation.isPending}
                  >
                    <ArrowLeft className="h-4 w-4 mr-1.5" />
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    className="bg-primary text-primary-foreground gap-1.5 font-medium shadow-xs"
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
                        Save Topic
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-6">
              <Tabs defaultValue="general" className="w-full space-y-6">
                <TabsList className="grid grid-cols-2 sm:grid-cols-4 w-full h-auto p-1 bg-muted/60 rounded-xl">
                  <TabsTrigger value="general" className="gap-2 py-2 text-xs sm:text-sm font-medium">
                    <Info className="h-4 w-4" />
                    <span>General Info</span>
                  </TabsTrigger>
                  <TabsTrigger value="syllabus" className="gap-2 py-2 text-xs sm:text-sm font-medium">
                    <BookOpen className="h-4 w-4" />
                    <span>Syllabus & Content</span>
                  </TabsTrigger>
                  <TabsTrigger value="criteria" className="gap-2 py-2 text-xs sm:text-sm font-medium">
                    <Award className="h-4 w-4" />
                    <span>Pass & Retake</span>
                  </TabsTrigger>
                  <TabsTrigger value="principles" className="gap-2 py-2 text-xs sm:text-sm font-medium">
                    <ShieldCheck className="h-4 w-4" />
                    <span>Principles</span>
                  </TabsTrigger>
                </TabsList>

                {/* TAB 1: General Info */}
                <TabsContent value="general" className="space-y-5 pt-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="code" className="font-medium text-sm">
                        Topic Code <span className="text-destructive">*</span>
                      </Label>
                      <Input
                        id="code"
                        placeholder="e.g. L4_AIQE_PSFR"
                        value={form.code}
                        onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))}
                        required
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="version" className="font-medium text-sm">
                        Version <span className="text-destructive">*</span>
                      </Label>
                      <Input
                        id="version"
                        placeholder="e.g. 1.0, 1.1"
                        value={form.version}
                        onChange={(e) => setForm((p) => ({ ...p, version: e.target.value }))}
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="name" className="font-medium text-sm">
                      Topic Name <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="name"
                      placeholder="e.g. AIQE Professional Skills & Final Readiness"
                      value={form.name}
                      onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label className="font-medium text-sm">
                        Technical Group <span className="text-destructive">*</span>
                      </Label>
                      <Select
                        value={form.technicalGroupId ? String(form.technicalGroupId) : ""}
                        onValueChange={(val) =>
                          setForm((p) => ({ ...p, technicalGroupId: Number(val) }))
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select group" />
                        </SelectTrigger>
                        <SelectContent>
                          {technicalGroups.map((tg: any) => (
                            <SelectItem key={tg.id} value={String(tg.id)}>
                              {tg.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label className="font-medium text-sm">Status</Label>
                      <Select
                        value={form.status}
                        onValueChange={(val) =>
                          setForm((p) => ({ ...p, status: val as TopicStatus }))
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="DRAFT">Draft (Recommended for new)</SelectItem>
                          <SelectItem value="ACTIVE">Active</SelectItem>
                          <SelectItem value="INACTIVE">Inactive</SelectItem>
                        </SelectContent>
                      </Select>
                      {form.status === "ACTIVE" && (
                        <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1">
                          Rule 5: Topic requires assessment schemes totaling 100% to be Active. Please create as Draft first, configure assessments, then activate.
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 pt-3 border-t">
                    <Switch
                      id="isActive"
                      checked={form.isActive ?? true}
                      onCheckedChange={(checked) => setForm((p) => ({ ...p, isActive: checked }))}
                    />
                    <Label htmlFor="isActive" className="text-sm font-medium cursor-pointer">
                      Mark as active and enable in course curricula
                    </Label>
                  </div>
                </TabsContent>

                {/* TAB 2: Syllabus & Content Description */}
                <TabsContent value="syllabus" className="space-y-4 pt-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="trainingAudience" className="font-medium text-sm">
                      Training Audience
                    </Label>
                    <Input
                      id="trainingAudience"
                      placeholder="e.g. Final-year software engineering students, fresh QA/QC engineers..."
                      value={form.trainingAudience || ""}
                      onChange={(e) => setForm((p) => ({ ...p, trainingAudience: e.target.value }))}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="courseObjectives" className="font-medium text-sm">
                      Course Objectives
                    </Label>
                    <Textarea
                      id="courseObjectives"
                      rows={3}
                      placeholder="Equip trainees with core abilities and competencies..."
                      value={form.courseObjectives || ""}
                      onChange={(e) => setForm((p) => ({ ...p, courseObjectives: e.target.value }))}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="topicOutline" className="font-medium text-sm">
                      Topic Outline & Syllabus
                    </Label>
                    <Textarea
                      id="topicOutline"
                      rows={4}
                      placeholder="Detail chapter breakdown, lesson plans, and laboratory schedules..."
                      value={form.topicOutline || ""}
                      onChange={(e) => setForm((p) => ({ ...p, topicOutline: e.target.value }))}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="textbook" className="font-medium text-sm">
                        Textbook
                      </Label>
                      <Input
                        id="textbook"
                        placeholder="e.g. Core Java Volume I – Fundamentals"
                        value={form.textbook || ""}
                        onChange={(e) => setForm((p) => ({ ...p, textbook: e.target.value }))}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="referenceMaterials" className="font-medium text-sm">
                        Reference Materials
                      </Label>
                      <Input
                        id="referenceMaterials"
                        placeholder="e.g. Official Documentation, ISO/IEC/IEEE 29119"
                        value={form.referenceMaterials || ""}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, referenceMaterials: e.target.value }))
                        }
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="technicalRequirements" className="font-medium text-sm">
                      Technical Requirements
                    </Label>
                    <Input
                      id="technicalRequirements"
                      placeholder="e.g. Laptop 16GB RAM, JDK 21, VS Code, Docker, Git"
                      value={form.technicalRequirements || ""}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, technicalRequirements: e.target.value }))
                      }
                    />
                  </div>
                </TabsContent>

                {/* TAB 3: Pass Criteria & Retake */}
                <TabsContent value="criteria" className="space-y-4 pt-2">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="passingScore" className="font-medium text-sm">
                        Passing Score (Scale 0-10)
                      </Label>
                      <Input
                        id="passingScore"
                        type="number"
                        step="0.1"
                        min="0"
                        max="10"
                        value={form.passingScore ?? 6.0}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            passingScore: parseFloat(e.target.value) || 0,
                          }))
                        }
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="maxRetakeCount" className="font-medium text-sm">
                        Max Retake Count
                      </Label>
                      <Input
                        id="maxRetakeCount"
                        type="number"
                        min="0"
                        max="10"
                        value={form.maxRetakeCount ?? 2}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            maxRetakeCount: parseInt(e.target.value, 10) || 0,
                          }))
                        }
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="retakeScoreCap" className="font-medium text-sm">
                        Retake Score Cap
                      </Label>
                      <Input
                        id="retakeScoreCap"
                        type="number"
                        step="0.1"
                        min="0"
                        max="10"
                        value={form.retakeScoreCap ?? 7.0}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            retakeScoreCap: parseFloat(e.target.value) || 0,
                          }))
                        }
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="passCriteriaNote" className="font-medium text-sm">
                      Pass Criteria Note
                    </Label>
                    <Textarea
                      id="passCriteriaNote"
                      rows={3}
                      placeholder="Must achieve >= 6.0 in final practical and submit all mandatory lab exercises..."
                      value={form.passCriteriaNote || ""}
                      onChange={(e) => setForm((p) => ({ ...p, passCriteriaNote: e.target.value }))}
                    />
                  </div>
                </TabsContent>

                {/* TAB 4: Principles */}
                <TabsContent value="principles" className="space-y-4 pt-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="traineePrinciples" className="font-medium text-sm">
                        Trainee Principles
                      </Label>
                      <Textarea
                        id="traineePrinciples"
                        rows={3}
                        placeholder="Attendance rules, daily stand-up contribution, coding standards..."
                        value={form.traineePrinciples || ""}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, traineePrinciples: e.target.value }))
                        }
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="trainerPrinciples" className="font-medium text-sm">
                        Trainer Principles
                      </Label>
                      <Textarea
                        id="trainerPrinciples"
                        rows={3}
                        placeholder="Mentor SLA, feedback turnaround, 1-on-1 review cadence..."
                        value={form.trainerPrinciples || ""}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, trainerPrinciples: e.target.value }))
                        }
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="trainingPrinciples" className="font-medium text-sm">
                        Training Principles
                      </Label>
                      <Textarea
                        id="trainingPrinciples"
                        rows={3}
                        placeholder="Hands-on approach, project simulation, peer learning..."
                        value={form.trainingPrinciples || ""}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, trainingPrinciples: e.target.value }))
                        }
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="markingPrinciples" className="font-medium text-sm">
                        Marking Principles
                      </Label>
                      <Textarea
                        id="markingPrinciples"
                        rows={3}
                        placeholder="e.g. 30% Continuous Assessment, 70% Final Project Defense..."
                        value={form.markingPrinciples || ""}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, markingPrinciples: e.target.value }))
                        }
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="waiverCriteria" className="font-medium text-sm">
                        Waiver Criteria
                      </Label>
                      <Textarea
                        id="waiverCriteria"
                        rows={2}
                        placeholder="Certifications or equivalent credits that grant topic waiver..."
                        value={form.waiverCriteria || ""}
                        onChange={(e) => setForm((p) => ({ ...p, waiverCriteria: e.target.value }))}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="otherPrinciples" className="font-medium text-sm">
                        Other Principles
                      </Label>
                      <Textarea
                        id="otherPrinciples"
                        rows={2}
                        placeholder="Intellectual property, confidentiality, tool usage..."
                        value={form.otherPrinciples || ""}
                        onChange={(e) => setForm((p) => ({ ...p, otherPrinciples: e.target.value }))}
                      />
                    </div>
                  </div>
                </TabsContent>
              </Tabs>
            </CardContent>

            <CardFooter className="flex justify-between border-t bg-muted/5 py-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate("/topics")}
                disabled={createMutation.isPending}
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Topics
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
                    Save Topic
                  </>
                )}
              </Button>
            </CardFooter>
          </Card>
        </form>
      </div>
    </MainLayout>
  );
}
