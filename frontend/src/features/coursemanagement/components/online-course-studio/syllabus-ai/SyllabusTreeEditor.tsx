import { LESSON_TYPE_META } from "@/features/coursemanagement/components/online-course/lesson-type-meta";
import { CategorySelect } from "@/features/coursemanagement/components/online-course-studio/CategorySelect";
import { useCourseCategoryOptions } from "@/features/coursemanagement/hooks/useOnlineCourses";
import type {
  CourseLevel,
  LessonType,
} from "@/features/coursemanagement/types/online-course.types";
import type {
  SyllabusDraft,
  SyllabusLessonDraft,
  SyllabusModuleDraft,
} from "@/features/coursemanagement/types/online-course-syllabus-ai.types";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { cn } from "@/shared/lib/utils";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";

interface SyllabusTreeEditorProps {
  draft: SyllabusDraft | null;
  onChange: (nextDraft: SyllabusDraft) => void;
}

const ALL_LESSON_TYPES: LessonType[] = ["VIDEO", "SLIDE", "READING", "QUIZ"];

export function SyllabusTreeEditor({
  draft,
  onChange,
}: SyllabusTreeEditorProps) {
  const [collapsedModules, setCollapsedModules] = useState<Record<number, boolean>>({});
  const [skillInput, setSkillInput] = useState("");
  const [showCourseDetails, setShowCourseDetails] = useState(true);

  const baseCategories = useCourseCategoryOptions();
  const categoryOptions = [...baseCategories];
  if (draft?.category && !categoryOptions.includes(draft.category)) {
    categoryOptions.push(draft.category);
  }

  if (!draft) {
    return (
      <Card className="border-dashed py-16 text-center">
        <CardContent className="space-y-2">
          <BookOpen className="mx-auto h-10 w-10 text-muted-foreground" />
          <p className="text-base font-medium text-foreground">
            No syllabus draft yet
          </p>
          <p className="mx-auto max-w-md text-sm text-muted-foreground">
            Send a prompt in the AI Syllabus Assistant on the left to generate a structured course tree, or switch to the JSON Editor tab to paste/author a draft directly.
          </p>
        </CardContent>
      </Card>
    );
  }

  const totalLessons = draft.modules.reduce(
    (sum, mod) => sum + mod.lessons.length,
    0,
  );
  const totalMinutes = draft.modules.reduce(
    (sum, mod) =>
      sum +
      mod.lessons.reduce((lSum, lesson) => lSum + (lesson.durationMinutes || 0), 0),
    0,
  );

  const updateDraft = (patch: Partial<SyllabusDraft>) => {
    onChange({
      ...draft,
      ...patch,
    });
  };

  const updateModule = (modIndex: number, patch: Partial<SyllabusModuleDraft>) => {
    const nextModules = draft.modules.map((mod, idx) =>
      idx === modIndex ? { ...mod, ...patch } : mod,
    );
    updateDraft({ modules: nextModules });
  };

  const moveModule = (modIndex: number, direction: "UP" | "DOWN") => {
    const targetIdx = direction === "UP" ? modIndex - 1 : modIndex + 1;
    if (targetIdx < 0 || targetIdx >= draft.modules.length) return;
    const nextModules = [...draft.modules];
    [nextModules[modIndex], nextModules[targetIdx]] = [
      nextModules[targetIdx],
      nextModules[modIndex],
    ];
    updateDraft({ modules: nextModules });
  };

  const deleteModule = (modIndex: number) => {
    if (draft.modules.length <= 1) return;
    updateDraft({
      modules: draft.modules.filter((_, idx) => idx !== modIndex),
    });
  };

  const addModule = () => {
    const nextNumber = draft.modules.length + 1;
    const newModule: SyllabusModuleDraft = {
      title: `Module ${nextNumber}: New Module`,
      description: "",
      lessons: [
        {
          title: `Lesson ${nextNumber}.1: Introduction`,
          type: "VIDEO",
          durationMinutes: 10,
          summary: "",
        },
      ],
    };
    updateDraft({ modules: [...draft.modules, newModule] });
  };

  const updateLesson = (
    modIndex: number,
    lessonIndex: number,
    patch: Partial<SyllabusLessonDraft>,
  ) => {
    const mod = draft.modules[modIndex];
    if (!mod) return;
    const nextLessons = mod.lessons.map((lesson, idx) =>
      idx === lessonIndex ? { ...lesson, ...patch } : lesson,
    );
    updateModule(modIndex, { lessons: nextLessons });
  };

  const moveLesson = (
    modIndex: number,
    lessonIndex: number,
    direction: "UP" | "DOWN",
  ) => {
    const mod = draft.modules[modIndex];
    if (!mod) return;
    const targetIdx = direction === "UP" ? lessonIndex - 1 : lessonIndex + 1;
    if (targetIdx < 0 || targetIdx >= mod.lessons.length) return;
    const nextLessons = [...mod.lessons];
    [nextLessons[lessonIndex], nextLessons[targetIdx]] = [
      nextLessons[targetIdx],
      nextLessons[lessonIndex],
    ];
    updateModule(modIndex, { lessons: nextLessons });
  };

  const deleteLesson = (modIndex: number, lessonIndex: number) => {
    const mod = draft.modules[modIndex];
    if (!mod || mod.lessons.length <= 1) return;
    updateModule(modIndex, {
      lessons: mod.lessons.filter((_, idx) => idx !== lessonIndex),
    });
  };

  const addLesson = (modIndex: number) => {
    const mod = draft.modules[modIndex];
    if (!mod) return;
    const nextLesson: SyllabusLessonDraft = {
      title: `Lesson ${modIndex + 1}.${mod.lessons.length + 1}: New Lesson`,
      type: "VIDEO",
      durationMinutes: 10,
      summary: "",
    };
    updateModule(modIndex, { lessons: [...mod.lessons, nextLesson] });
  };

  const handleAddSkill = () => {
    const trimmed = skillInput.trim();
    if (!trimmed || draft.skills.includes(trimmed)) return;
    updateDraft({ skills: [...draft.skills, trimmed] });
    setSkillInput("");
  };

  return (
    <div className="space-y-4">
      <Card className="py-4">
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-foreground">
                Course Outline Summary
              </h3>
              <p className="text-xs text-muted-foreground">
                {draft.modules.length} modules • {totalLessons} lessons • {totalMinutes} min total
              </p>
            </div>
            <Button
              type="button"
              size="xs"
              variant="ghost"
              onClick={() => setShowCourseDetails((prev) => !prev)}
            >
              {showCourseDetails ? (
                <>
                  <ChevronDown className="h-3.5 w-3.5" />
                  Hide Details
                </>
              ) : (
                <>
                  <ChevronRight className="h-3.5 w-3.5" />
                  Show Details
                </>
              )}
            </Button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="draft-course-title">Course Title</Label>
              <Input
                id="draft-course-title"
                value={draft.title}
                onChange={(e) => updateDraft({ title: e.target.value })}
                placeholder="Course title"
              />
            </div>

            {showCourseDetails ? (
              <>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="draft-course-subtitle">Subtitle</Label>
                  <Input
                    id="draft-course-subtitle"
                    value={draft.subtitle}
                    onChange={(e) => updateDraft({ subtitle: e.target.value })}
                    placeholder="Concise course pitch"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="draft-course-category">Category</Label>
                  <CategorySelect
                    id="draft-course-category"
                    value={draft.category}
                    options={categoryOptions}
                    onChange={(value) => updateDraft({ category: value })}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="draft-course-level">Level</Label>
                    <select
                      id="draft-course-level"
                      value={draft.level}
                      onChange={(e) =>
                        updateDraft({ level: e.target.value as CourseLevel })
                      }
                      className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                    >
                      <option value="BEGINNER">Beginner</option>
                      <option value="INTERMEDIATE">Intermediate</option>
                      <option value="ADVANCED">Advanced</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="draft-course-hours">Est. Hours</Label>
                    <Input
                      id="draft-course-hours"
                      type="number"
                      min={1}
                      max={500}
                      value={draft.estimatedHours}
                      onChange={(e) => {
                        const parsed = Number.parseInt(e.target.value, 10);
                        updateDraft({
                          estimatedHours: Number.isNaN(parsed)
                            ? 1
                            : Math.min(500, Math.max(1, parsed)),
                        });
                      }}
                    />
                  </div>
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="draft-course-description">Description</Label>
                  <Textarea
                    id="draft-course-description"
                    rows={3}
                    value={draft.description}
                    onChange={(e) => updateDraft({ description: e.target.value })}
                    placeholder="Course overview"
                    className="min-h-[72px] resize-y text-sm"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Skills</Label>
                  <div className="flex gap-2">
                    <Input
                      value={skillInput}
                      onChange={(e) => setSkillInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddSkill();
                        }
                      }}
                      placeholder="Add skill tag..."
                      className="h-8 text-sm"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleAddSkill}
                    >
                      Add
                    </Button>
                  </div>
                  {draft.skills.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {draft.skills.map((skill) => (
                        <Badge
                          key={skill}
                          variant="secondary"
                          className="gap-1 pr-1.5"
                        >
                          <span>{skill}</span>
                          <button
                            type="button"
                            aria-label={`Remove skill ${skill}`}
                            onClick={() =>
                              updateDraft({
                                skills: draft.skills.filter((s) => s !== skill),
                              })
                            }
                            className="rounded-full p-0.5 hover:bg-muted"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </Badge>
                      ))}
                    </div>
                  ) : null}
                </div>
              </>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-900">
          Modules &amp; Lessons ({draft.modules.length})
        </h3>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={addModule}
        >
          <Plus className="h-3.5 w-3.5" />
          Add Module
        </Button>
      </div>

      <div className="space-y-3">
        {draft.modules.map((mod, modIdx) => {
          const isCollapsed = Boolean(collapsedModules[modIdx]);

          return (
            <Card key={modIdx} className="overflow-hidden py-0">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b bg-muted/30 px-4 py-3">
                <div className="flex min-w-0 flex-1 items-start gap-2">
                  <button
                    type="button"
                    aria-label={
                      isCollapsed
                        ? `Expand Module ${modIdx + 1}`
                        : `Collapse Module ${modIdx + 1}`
                    }
                    onClick={() =>
                      setCollapsedModules((prev) => ({
                        ...prev,
                        [modIdx]: !prev[modIdx],
                      }))
                    }
                    className="mt-1.5 rounded p-0.5 text-slate-500 hover:bg-slate-200/70"
                  >
                    {isCollapsed ? (
                      <ChevronRight className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </button>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="shrink-0 text-xs">
                        Module {modIdx + 1}
                      </Badge>
                      <Input
                        aria-label={`Module ${modIdx + 1} title`}
                        value={mod.title}
                        onChange={(e) =>
                          updateModule(modIdx, { title: e.target.value })
                        }
                        className="h-8 bg-white text-sm font-semibold"
                      />
                    </div>
                    {!isCollapsed ? (
                      <Textarea
                        aria-label={`Module ${modIdx + 1} description`}
                        rows={2}
                        value={mod.description}
                        onChange={(e) =>
                          updateModule(modIdx, { description: e.target.value })
                        }
                        placeholder="Module description (optional)"
                        className="min-h-[52px] resize-y bg-white text-xs text-muted-foreground"
                      />
                    ) : null}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    disabled={modIdx === 0}
                    aria-label={`Move module ${modIdx + 1} up`}
                    onClick={() => moveModule(modIdx, "UP")}
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    disabled={modIdx === draft.modules.length - 1}
                    aria-label={`Move module ${modIdx + 1} down`}
                    onClick={() => moveModule(modIdx, "DOWN")}
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    disabled={draft.modules.length <= 1}
                    aria-label={`Delete module ${modIdx + 1}`}
                    onClick={() => deleteModule(modIdx)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                  </Button>
                </div>
              </div>

              {!isCollapsed ? (
                <>
                  <div className="divide-y">
                    {mod.lessons.map((lesson, lessonIdx) => {
                      const meta = LESSON_TYPE_META[lesson.type];
                      const Icon = meta.icon;

                      return (
                        <div
                          key={lessonIdx}
                          className="space-y-2 px-4 py-3 hover:bg-muted/15"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-medium text-muted-foreground w-7">
                              {modIdx + 1}.{lessonIdx + 1}
                            </span>
                            <Icon className="h-4 w-4 shrink-0 text-blue-600" />
                            <Input
                              aria-label={`Module ${modIdx + 1} lesson ${lessonIdx + 1} title`}
                              value={lesson.title}
                              onChange={(e) =>
                                updateLesson(modIdx, lessonIdx, {
                                  title: e.target.value,
                                })
                              }
                              className="h-8 flex-1 min-w-[180px] text-sm"
                            />
                            <select
                              aria-label={`Module ${modIdx + 1} lesson ${lessonIdx + 1} type`}
                              value={lesson.type}
                              onChange={(e) =>
                                updateLesson(modIdx, lessonIdx, {
                                  type: e.target.value as LessonType,
                                })
                              }
                              className={cn(
                                "h-8 rounded-md border px-2.5 text-xs font-medium transition-colors",
                                meta.badgeClassName,
                              )}
                            >
                              {ALL_LESSON_TYPES.map((typeOption) => (
                                <option key={typeOption} value={typeOption} className="bg-white text-slate-900">
                                  {LESSON_TYPE_META[typeOption].label}
                                </option>
                              ))}
                            </select>

                            <div className="flex items-center gap-1">
                              <Input
                                aria-label={`Module ${modIdx + 1} lesson ${lessonIdx + 1} duration`}
                                type="number"
                                min={1}
                                max={180}
                                value={lesson.durationMinutes}
                                onChange={(e) => {
                                  const parsed = Number.parseInt(
                                    e.target.value,
                                    10,
                                  );
                                  updateLesson(modIdx, lessonIdx, {
                                    durationMinutes: Number.isNaN(parsed)
                                      ? 1
                                      : Math.min(180, Math.max(1, parsed)),
                                  });
                                }}
                                className="h-8 w-16 text-xs"
                              />
                              <span className="text-xs text-muted-foreground">
                                min
                              </span>
                            </div>

                            <div className="flex items-center gap-0.5">
                              <Button
                                type="button"
                                size="icon-sm"
                                variant="ghost"
                                disabled={lessonIdx === 0}
                                aria-label={`Move lesson ${modIdx + 1}.${lessonIdx + 1} up`}
                                onClick={() =>
                                  moveLesson(modIdx, lessonIdx, "UP")
                                }
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                type="button"
                                size="icon-sm"
                                variant="ghost"
                                disabled={lessonIdx === mod.lessons.length - 1}
                                aria-label={`Move lesson ${modIdx + 1}.${lessonIdx + 1} down`}
                                onClick={() =>
                                  moveLesson(modIdx, lessonIdx, "DOWN")
                                }
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                type="button"
                                size="icon-sm"
                                variant="ghost"
                                disabled={mod.lessons.length <= 1}
                                aria-label={`Delete lesson ${modIdx + 1}.${lessonIdx + 1}`}
                                onClick={() => deleteLesson(modIdx, lessonIdx)}
                              >
                                <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                              </Button>
                            </div>
                          </div>

                          <div className="pl-9">
                            <Textarea
                              aria-label={`Module ${modIdx + 1} lesson ${lessonIdx + 1} summary`}
                              rows={2}
                              value={lesson.summary}
                              onChange={(e) =>
                                updateLesson(modIdx, lessonIdx, {
                                  summary: e.target.value,
                                })
                              }
                              placeholder="Brief lesson summary..."
                              className="min-h-[52px] resize-y text-xs text-muted-foreground"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="border-t bg-muted/10 px-4 py-2.5">
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      className="text-blue-700 hover:bg-blue-50 hover:text-blue-800"
                      onClick={() => addLesson(modIdx)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Lesson to Module {modIdx + 1}
                    </Button>
                  </div>
                </>
              ) : null}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
