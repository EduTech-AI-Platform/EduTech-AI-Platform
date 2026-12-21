import { useState, useEffect, useMemo, type FormEvent } from "react";
import { useParams, useNavigate, useLocation, Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Save,
  Loader2,
  Info,
  BookOpen,
  Award,
  ShieldCheck,
  GitFork,
  ExternalLink,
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
import type { TopicRequestDTO, TopicStatus, TopicDetailDTO } from "../../types/topic.types";

export function TopicEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  // Return to the page that opened Edit; fallback to detail when opened directly
  const backTo =
    (location.state as { from?: string } | null)?.from ??
    (id ? `/topics/${id}/detail` : "/topics");

  const handleBack = () => navigate(backTo);

  const [form, setForm] = useState<TopicRequestDTO>({
    code: "",
    name: "",
    version: "1.0",
    technicalGroupId: 0,
    status: "ACTIVE",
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

  const { data: topic, isLoading: isLoadingTopic } = useQuery<TopicDetailDTO>({
    queryKey: ["topic-edit-fetch", id],
    queryFn: () => topicApi.getById(id as string) as Promise<TopicDetailDTO>,
    enabled: !!id,
  });

  const { data: tgData } = useQuery({
    queryKey: ["technical-groups-select-edit"],
    queryFn: () => technicalGroupApi.getPage({ page: 0, size: 100 }),
  });

  const technicalGroups = useMemo(() => {
    const list = Array.isArray(tgData?.content) ? [...tgData.content] : [];

    // Ensure current topic's technical group is in the options list dynamically from backend topic data
    const currentId = form.technicalGroupId || topic?.technicalGroupId;
    if (currentId && !list.some((tg: any) => String(tg.id) === String(currentId))) {
      list.unshift({
        id: Number(currentId),
        name: topic?.technicalGroupName || topic?.technicalGroupCode || `Technical Group #${currentId}`,
        code: topic?.technicalGroupCode,
        isActive: true,
      } as any);
    }

    return list;
  }, [tgData?.content, form.technicalGroupId, topic]);

  useEffect(() => {
    if (topic) {
      let tgId =
        topic.technicalGroupId ??
        (topic as any).technicalGroup?.id ??
        (topic as any).technical_group_id;

      // If tgId is missing, try matching dynamically against groups returned from API
      if (!tgId && tgData?.content && (topic.technicalGroupCode || topic.technicalGroupName)) {
        const matched = tgData.content.find(
          (g: any) =>
            (topic.technicalGroupCode && g.code?.toUpperCase() === topic.technicalGroupCode.toUpperCase()) ||
            (topic.technicalGroupName && g.name?.toLowerCase() === topic.technicalGroupName.toLowerCase()),
        );
        if (matched) tgId = matched.id;
      }

      const normalizedStatus = (
        topic.status ? String(topic.status).toUpperCase() : "DRAFT"
      ) as TopicStatus;

      setForm((prev) => ({
        ...prev,
        id: topic.id,
        code: topic.code,
        name: topic.name,
        version: topic.version,
        technicalGroupId: tgId != null ? Number(tgId) : prev.technicalGroupId,
        status: normalizedStatus,
        sourceTopicId: topic.sourceTopicId || null,
        passingScore: topic.passingScore ?? 6.0,
        passCriteriaNote: topic.passCriteriaNote || "",
        maxRetakeCount: topic.maxRetakeCount ?? 2,
        retakeScoreCap: topic.retakeScoreCap ?? 7.0,
        trainingAudience: topic.trainingAudience || "",
        courseObjectives: topic.courseObjectives || "",
        topicOutline: topic.topicOutline || "",
        textbook: topic.textbook || "",
        referenceMaterials: topic.referenceMaterials || "",
        technicalRequirements: topic.technicalRequirements || "",
        traineePrinciples: topic.traineePrinciples || "",
        trainerPrinciples: topic.trainerPrinciples || "",
        trainingPrinciples: topic.trainingPrinciples || "",
        markingPrinciples: topic.markingPrinciples || "",
        waiverCriteria: topic.waiverCriteria || "",
        otherPrinciples: topic.otherPrinciples || "",
        isActive: topic.isActive ?? true,
      }));
    }
  }, [topic, tgData?.content]);

  const updateMutation = useMutation({
    mutationFn: (payload: TopicRequestDTO) => topicApi.updateTopic(id as string, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["topics-configuration-list"] });
      await queryClient.invalidateQueries({ queryKey: ["topic-detail", id] });
      toast.success("Topic updated successfully.");
      navigate(backTo);
    },
    onError: (err: any) => {
      const msg = extractApiErrorMessage(err, "Failed to update topic.");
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
    // Omit sourceTopicId from update payload as it is an immutable provenance attribute
    const { sourceTopicId: _ignored, ...updatePayload } = form;
    updateMutation.mutate(updatePayload);
  };

  if (!id) {
    return (
      <MainLayout pathName={{ topics: "Topics", edit: "Edit" }}>
        <Card className="max-w-xl mx-auto mt-8">
          <CardHeader>
            <CardTitle>Missing Topic ID</CardTitle>
          </CardHeader>
          <CardFooter>
            <Button variant="outline" onClick={() => navigate("/topics")}>
              Back to Topics
            </Button>
          </CardFooter>
        </Card>
      </MainLayout>
    );
  }

  return (
    <MainLayout pathName={{ topics: "Topic Configuration", edit: `Edit ${form.code || "Topic"}` }}>
      <div className="max-w-5xl mx-auto w-full pb-8">
        {isLoadingTopic ? (
          <div className="h-48 flex items-center justify-center text-muted-foreground gap-2">
            <Loader2 className="h-5 w-5 animate-spin" />
            <span>Loading topic data...</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <Card className="border shadow-xs">
              <CardHeader className="border-b bg-muted/10 pb-4">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <CardTitle className="text-xl font-bold tracking-tight">
                      Edit Topic: {form.code}
                    </CardTitle>
                    <CardDescription className="text-sm text-muted-foreground mt-0.5">
                      Update specifications, outline, passing criteria, and policies.
                    </CardDescription>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleBack}
                      disabled={updateMutation.isPending}
                    >
                      <ArrowLeft className="h-4 w-4 mr-1.5" />
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      size="sm"
                      className="bg-primary text-primary-foreground gap-1.5 font-medium shadow-xs"
                      disabled={updateMutation.isPending}
                    >
                      {updateMutation.isPending ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Updating...
                        </>
                      ) : (
                        <>
                          <Save className="h-4 w-4" />
                          Update Topic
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
                        value={form.name}
                        onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                        required
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="space-y-1.5">
                        <Label className="font-medium text-sm">Technical Group</Label>
                        <Select
                          key={form.technicalGroupId ? `tg-${form.technicalGroupId}` : "tg-empty"}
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
                          key={form.status ? `status-${form.status}` : "status-empty"}
                          value={form.status ? String(form.status).toUpperCase() : "DRAFT"}
                          onValueChange={(val) =>
                            setForm((p) => ({ ...p, status: val as TopicStatus }))
                          }
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select status" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="ACTIVE">Active</SelectItem>
                            <SelectItem value="DRAFT">Draft</SelectItem>
                            <SelectItem value="INACTIVE">Inactive</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1.5">
                        <Label className="font-medium text-sm text-muted-foreground">
                          Source Topic (Version Fork)
                        </Label>
                        <div className="h-9 px-3 flex items-center rounded-md border border-input bg-muted/40 text-sm">
                          {topic?.sourceTopicId ? (
                            <Link
                              to={`/topics/${topic.sourceTopicId}/detail`}
                              className="inline-flex items-center gap-1.5 text-primary hover:underline font-medium text-xs sm:text-sm truncate"
                              title={`View ${topic.sourceTopicCode || "source topic"} v${topic.sourceTopicVersion || "1.0"}`}
                            >
                              <GitFork className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate">
                                Cloned from {topic.sourceTopicCode || `Topic #${topic.sourceTopicId}`} v{topic.sourceTopicVersion || "1.0"}
                              </span>
                              <ExternalLink className="h-3 w-3 shrink-0 ml-0.5 opacity-70" />
                            </Link>
                          ) : (
                            <span className="text-muted-foreground text-xs sm:text-sm italic">
                              Original version
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 pt-3 border-t">
                      <Switch
                        id="isActive"
                        checked={form.isActive ?? true}
                        onCheckedChange={(checked) =>
                          setForm((p) => ({ ...p, isActive: checked }))
                        }
                      />
                      <Label htmlFor="isActive" className="text-sm font-medium cursor-pointer">
                        Active
                      </Label>
                    </div>
                  </TabsContent>

                  {/* TAB 2: Syllabus & Content */}
                  <TabsContent value="syllabus" className="space-y-4 pt-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="trainingAudience" className="font-medium text-sm">
                        Training Audience
                      </Label>
                      <Input
                        id="trainingAudience"
                        value={form.trainingAudience || ""}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, trainingAudience: e.target.value }))
                        }
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="courseObjectives" className="font-medium text-sm">
                        Course Objectives
                      </Label>
                      <Textarea
                        id="courseObjectives"
                        rows={3}
                        value={form.courseObjectives || ""}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, courseObjectives: e.target.value }))
                        }
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="topicOutline" className="font-medium text-sm">
                        Topic Outline & Syllabus
                      </Label>
                      <Textarea
                        id="topicOutline"
                        rows={4}
                        value={form.topicOutline || ""}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, topicOutline: e.target.value }))
                        }
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="textbook" className="font-medium text-sm">
                          Textbook
                        </Label>
                        <Input
                          id="textbook"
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
                          Passing Score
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
                        value={form.passCriteriaNote || ""}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, passCriteriaNote: e.target.value }))
                        }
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
                          value={form.waiverCriteria || ""}
                          onChange={(e) =>
                            setForm((p) => ({ ...p, waiverCriteria: e.target.value }))
                          }
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="otherPrinciples" className="font-medium text-sm">
                          Other Principles
                        </Label>
                        <Textarea
                          id="otherPrinciples"
                          rows={2}
                          value={form.otherPrinciples || ""}
                          onChange={(e) =>
                            setForm((p) => ({ ...p, otherPrinciples: e.target.value }))
                          }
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
                  onClick={handleBack}
                  disabled={updateMutation.isPending}
                >
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back
                </Button>
                <Button
                  type="submit"
                  className="bg-primary text-primary-foreground gap-2 font-medium"
                  disabled={updateMutation.isPending}
                >
                  {updateMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Updating...
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4" />
                      Update Topic
                    </>
                  )}
                </Button>
              </CardFooter>
            </Card>
          </form>
        )}
      </div>
    </MainLayout>
  );
}
