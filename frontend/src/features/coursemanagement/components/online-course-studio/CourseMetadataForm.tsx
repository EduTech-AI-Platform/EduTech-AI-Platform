import { CategorySelect } from "@/features/coursemanagement/components/online-course-studio/CategorySelect";
import {
  COURSE_GRADIENT_PRESETS,
} from "@/features/coursemanagement/components/online-course-studio/course-studio-constants";
import { useCourseCategoryOptions } from "@/features/coursemanagement/hooks/useOnlineCourses";
import type {
  CourseLevel,
  CourseUpsertInput,
  OnlineCourse,
} from "@/features/coursemanagement/types/online-course.types";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { cn } from "@/shared/lib/utils";
import { Plus, Save, X } from "lucide-react";
import { useState } from "react";

interface CourseMetadataFormProps {
  course: OnlineCourse;
  isSaving?: boolean;
  onSave: (input: CourseUpsertInput) => void;
}

export function CourseMetadataForm({
  course,
  isSaving = false,
  onSave,
}: CourseMetadataFormProps) {
  const categoryOptions = useCourseCategoryOptions();
  const [title, setTitle] = useState(course.title);
  const [subtitle, setSubtitle] = useState(course.subtitle);
  const [description, setDescription] = useState(course.description);
  const [category, setCategory] = useState(course.category);
  const [level, setLevel] = useState<CourseLevel>(course.level);
  const [estimatedHours, setEstimatedHours] = useState(String(course.estimatedHours));
  const [price, setPrice] = useState(String(course.price ?? 0));
  const [instructorName, setInstructorName] = useState(course.instructor.name);
  const [instructorTitle, setInstructorTitle] = useState(course.instructor.title);
  const [thumbnailGradient, setThumbnailGradient] = useState(course.thumbnailGradient);
  const [skills, setSkills] = useState<string[]>(course.skills);
  const [skillInput, setSkillInput] = useState("");
  const [outcomes, setOutcomes] = useState<string[]>(
    course.learningOutcomes.length > 0 ? course.learningOutcomes : [""],
  );

  const handleAddSkill = () => {
    const trimmed = skillInput.trim();
    if (!trimmed || skills.includes(trimmed)) return;
    setSkills((prev) => [...prev, trimmed]);
    setSkillInput("");
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    onSave({
      title,
      subtitle,
      description,
      category,
      level,
      estimatedHours: Number(estimatedHours) || 1,
      price: Math.max(0, Number(price) || 0),
      currency: course.currency ?? "VND",
      instructorName,
      instructorTitle,
      thumbnailGradient,
      skills,
      learningOutcomes: outcomes.map((item) => item.trim()).filter(Boolean),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card className="py-5">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Course Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="course-title">Course Title</Label>
              <Input
                id="course-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="course-subtitle">Short Subtitle</Label>
              <Input
                id="course-subtitle"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="course-description">Full Description</Label>
              <Textarea
                id="course-description"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="course-category">Category</Label>
                <CategorySelect
                  id="course-category"
                  value={category}
                  options={categoryOptions}
                  onChange={setCategory}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="course-level">Difficulty Level</Label>
                <select
                  id="course-level"
                  value={level}
                  onChange={(e) => setLevel(e.target.value as CourseLevel)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="BEGINNER">Beginner</option>
                  <option value="INTERMEDIATE">Intermediate</option>
                  <option value="ADVANCED">Advanced</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="course-hours">Estimated Hours</Label>
                <Input
                  id="course-hours"
                  type="number"
                  min={1}
                  max={200}
                  value={estimatedHours}
                  onChange={(e) => setEstimatedHours(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="course-price">Price (VND — 0 for Free)</Label>
              <Input
                id="course-price"
                type="number"
                min={0}
                step={1000}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            </div>

            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between">
                <Label>What Learners Will Achieve</Label>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => setOutcomes((prev) => [...prev, ""])}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Outcome
                </Button>
              </div>
              <div className="space-y-2">
                {outcomes.map((outcome, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <Input
                      value={outcome}
                      placeholder={`Learning outcome #${index + 1}`}
                      onChange={(e) =>
                        setOutcomes((prev) =>
                          prev.map((item, idx) => (idx === index ? e.target.value : item)),
                        )
                      }
                    />
                    {outcomes.length > 1 ? (
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        aria-label="Remove outcome"
                        onClick={() =>
                          setOutcomes((prev) => prev.filter((_, idx) => idx !== index))
                        }
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card className="py-5">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Instructor & Branding</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="instructor-name">Instructor Name</Label>
                <Input
                  id="instructor-name"
                  value={instructorName}
                  onChange={(e) => setInstructorName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="instructor-title">Instructor Title</Label>
                <Input
                  id="instructor-title"
                  value={instructorTitle}
                  onChange={(e) => setInstructorTitle(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label>Cover Theme</Label>
                <div className="grid grid-cols-3 gap-2">
                  {COURSE_GRADIENT_PRESETS.map((preset) => (
                    <button
                      key={preset.value}
                      type="button"
                      title={preset.label}
                      onClick={() => setThumbnailGradient(preset.value)}
                      className={cn(
                        `h-10 rounded-md ${preset.value} border-2 transition`,
                        thumbnailGradient === preset.value
                          ? "border-slate-900 ring-2 ring-blue-700 ring-offset-1"
                          : "border-transparent opacity-85 hover:opacity-100",
                      )}
                    />
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="py-5">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Skills Covered</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex gap-2">
                <Input
                  value={skillInput}
                  placeholder="Add skill (e.g., Spring Boot)"
                  onChange={(e) => setSkillInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddSkill();
                    }
                  }}
                />
                <Button type="button" size="sm" variant="outline" onClick={handleAddSkill}>
                  Add
                </Button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {skills.map((skill) => (
                  <Badge key={skill} variant="secondary" className="gap-1 pr-1.5">
                    <span>{skill}</span>
                    <button
                      type="button"
                      aria-label={`Remove ${skill}`}
                      onClick={() =>
                        setSkills((prev) => prev.filter((item) => item !== skill))
                      }
                      className="rounded-full p-0.5 hover:bg-muted"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="flex justify-end">
        <Button
          type="submit"
          disabled={isSaving}
          className="bg-blue-700 text-white hover:bg-blue-800"
        >
          <Save className="h-4 w-4" />
          {isSaving ? "Saving..." : "Save Course Details"}
        </Button>
      </div>
    </form>
  );
}
