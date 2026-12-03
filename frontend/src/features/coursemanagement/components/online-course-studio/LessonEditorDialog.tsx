import { AiLessonMediaStudio } from "@/features/coursemanagement/components/online-course-studio/AiLessonMediaStudio";
import type {
  LessonType,
  LessonUpsertInput,
  OnlineLesson,
  OnlineQuizQuestion,
  OnlineSlideItem,
  OnlineTranscriptCue,
} from "@/features/coursemanagement/types/online-course.types";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import { Textarea } from "@/shared/components/ui/textarea";
import { Plus, Save, Trash2 } from "lucide-react";
import { useState } from "react";

interface LessonEditorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  courseId: string;
  lesson?: OnlineLesson | null;
  isSaving?: boolean;
  onSave: (input: LessonUpsertInput) => void;
}

const DEFAULT_QUESTION = (): OnlineQuizQuestion => ({
  id: `q-${Date.now().toString(36)}`,
  prompt: "",
  options: ["", "", ""],
  correctIndex: 0,
  explanation: "",
});

function LessonEditorForm({
  courseId,
  lesson,
  isSaving,
  onSave,
  onClose,
}: {
  courseId: string;
  lesson?: OnlineLesson | null;
  isSaving?: boolean;
  onSave: (input: LessonUpsertInput) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(lesson?.title ?? "");
  const [type, setType] = useState<LessonType>(lesson?.type ?? "VIDEO");
  const [durationMinutes, setDurationMinutes] = useState(
    String(lesson?.durationMinutes ?? 10),
  );
  const [summary, setSummary] = useState(lesson?.summary ?? "");
  const [videoUrl, setVideoUrl] = useState(lesson?.videoUrl ?? "");
  const [voiceId, setVoiceId] = useState(lesson?.voiceId);
  const [mediaVersion, setMediaVersion] = useState(lesson?.mediaVersion);
  const [transcript, setTranscript] = useState<OnlineTranscriptCue[]>(
    lesson?.transcript ?? [],
  );
  const [slides, setSlides] = useState<OnlineSlideItem[]>(lesson?.slides ?? []);

  // Reading state
  const firstSection = lesson?.readingSections?.[0];
  const [readingHeading, setReadingHeading] = useState(
    firstSection?.heading ?? "Core Concepts",
  );
  const [readingBody, setReadingBody] = useState(
    firstSection?.paragraphs.join("\n\n") ?? "",
  );
  const [readingCallout, setReadingCallout] = useState(firstSection?.callout ?? "");
  const [readingCode, setReadingCode] = useState(firstSection?.codeSnippet ?? "");

  // Quiz state
  const [passingScore, setPassingScore] = useState(
    String(lesson?.quizMeta?.passingScore ?? 70),
  );
  const [timeLimitMinutes, setTimeLimitMinutes] = useState(
    String(lesson?.quizMeta?.timeLimitMinutes ?? 10),
  );
  const [questions, setQuestions] = useState<OnlineQuizQuestion[]>(
    lesson?.quizMeta?.questions?.length
      ? lesson.quizMeta.questions
      : [DEFAULT_QUESTION()],
  );

  const syntheticLessonId = lesson?.id ?? `draft-lesson-${courseId}`;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;

    const payload: LessonUpsertInput = {
      id: lesson?.id,
      title: title.trim(),
      type,
      durationMinutes: Number(durationMinutes) || 5,
      summary: summary.trim(),
    };

    if (type === "VIDEO") {
      payload.videoUrl = videoUrl.trim() || undefined;
      payload.voiceId = voiceId;
      payload.mediaVersion = mediaVersion;
      payload.transcript = transcript;
      payload.slides = slides;
    } else if (type === "SLIDE") {
      payload.voiceId = voiceId;
      payload.mediaVersion = mediaVersion;
      payload.slides = slides;
      payload.transcript = transcript;
    } else if (type === "READING") {
      payload.readingSections = [
        {
          heading: readingHeading.trim() || title.trim(),
          paragraphs: readingBody
            .split(/\n{2,}/)
            .map((p) => p.trim())
            .filter(Boolean),
          callout: readingCallout.trim() || undefined,
          codeSnippet: readingCode.trim() || undefined,
        },
      ];
    } else if (type === "QUIZ") {
      const cleanedQuestions = questions
        .filter((q) => q.prompt.trim())
        .map((q) => ({
          ...q,
          prompt: q.prompt.trim(),
          options: q.options.map((opt) => opt.trim()).filter(Boolean),
        }));
      payload.quizMeta = {
        questionCount: cleanedQuestions.length,
        passingScore: Math.min(100, Math.max(1, Number(passingScore) || 70)),
        timeLimitMinutes: Math.max(1, Number(timeLimitMinutes) || 10),
        questions: cleanedQuestions,
      };
    }

    onSave(payload);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-[1fr_160px_120px]">
        <div className="space-y-1.5">
          <Label htmlFor="lesson-title">Lesson Title</Label>
          <Input
            id="lesson-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Designing Idempotent Event Consumers"
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="lesson-type">Lesson Type</Label>
          <select
            id="lesson-type"
            value={type}
            onChange={(e) => setType(e.target.value as LessonType)}
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
          >
            <option value="VIDEO">Video</option>
            <option value="SLIDE">Slide Deck</option>
            <option value="READING">Reading</option>
            <option value="QUIZ">Quiz</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="lesson-duration">Minutes</Label>
          <Input
            id="lesson-duration"
            type="number"
            min={1}
            max={180}
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(e.target.value)}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="lesson-summary">Summary</Label>
        <Textarea
          id="lesson-summary"
          rows={2}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="Brief overview shown in the lesson header..."
        />
      </div>

      {type === "VIDEO" || type === "SLIDE" ? (
        <Tabs defaultValue="ai-studio" className="w-full">
          <TabsList>
            <TabsTrigger value="ai-studio">AI Slide & Video Studio</TabsTrigger>
            <TabsTrigger value="manual-media">Manual Media Settings</TabsTrigger>
          </TabsList>

          <TabsContent value="ai-studio" className="mt-3">
            <AiLessonMediaStudio
              key={syntheticLessonId}
              courseId={courseId}
              lessonId={syntheticLessonId}
              initialTopic={title}
              initialSlides={slides}
              initialVoiceId={voiceId}
              onApplyToLesson={({
                slides: nextSlides,
                transcript: nextTranscript,
                estimatedMinutes,
                voiceId: nextVoiceId,
                mediaVersion: nextVersion,
              }) => {
                setSlides(nextSlides);
                setTranscript(nextTranscript);
                setDurationMinutes(String(estimatedMinutes));
                setVoiceId(nextVoiceId);
                setMediaVersion(nextVersion);
              }}
            />
          </TabsContent>

          <TabsContent value="manual-media" className="mt-3 space-y-4">
            {type === "VIDEO" ? (
              <div className="space-y-1.5">
                <Label htmlFor="lesson-video-url">Video Stream URL (optional)</Label>
                <Input
                  id="lesson-video-url"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://.../lecture.mp4 (leave blank for interactive player stage)"
                />
              </div>
            ) : null}

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Slides Attached ({slides.length})</Label>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() =>
                    setSlides((prev) => [
                      ...prev,
                      {
                        id: `slide-manual-${Date.now().toString(36)}`,
                        order: prev.length + 1,
                        title: `Slide ${prev.length + 1}`,
                        bullets: ["Key point 1"],
                        narrationScript: "Narration script...",
                      },
                    ])
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Blank Slide
                </Button>
              </div>
              {slides.length === 0 ? (
                <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                  No slides attached yet. Use the AI Slide & Video Studio tab or add a slide manually.
                </p>
              ) : (
                <div className="space-y-2">
                  {slides.map((slide, idx) => (
                    <div
                      key={slide.id}
                      className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm"
                    >
                      <span className="truncate font-medium">
                        {idx + 1}. {slide.title}
                      </span>
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        aria-label="Remove slide"
                        onClick={() =>
                          setSlides((prev) => prev.filter((item) => item.id !== slide.id))
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      ) : null}

      {type === "READING" ? (
        <div className="space-y-4 rounded-xl border bg-muted/20 p-4">
          <div className="space-y-1.5">
            <Label htmlFor="reading-heading">Section Heading</Label>
            <Input
              id="reading-heading"
              value={readingHeading}
              onChange={(e) => setReadingHeading(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reading-body">Article Content (blank line separates paragraphs)</Label>
            <Textarea
              id="reading-body"
              rows={5}
              value={readingBody}
              onChange={(e) => setReadingBody(e.target.value)}
              placeholder="Write article paragraphs here..."
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="reading-callout">Key Callout (optional)</Label>
              <Input
                id="reading-callout"
                value={readingCallout}
                onChange={(e) => setReadingCallout(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="reading-code">Code Example (optional)</Label>
              <Textarea
                id="reading-code"
                rows={2}
                value={readingCode}
                onChange={(e) => setReadingCode(e.target.value)}
                className="font-mono text-xs"
              />
            </div>
          </div>
        </div>
      ) : null}

      {type === "QUIZ" ? (
        <div className="space-y-4 rounded-xl border bg-muted/20 p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="quiz-passing">Passing Score (%)</Label>
              <Input
                id="quiz-passing"
                type="number"
                min={1}
                max={100}
                value={passingScore}
                onChange={(e) => setPassingScore(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="quiz-limit">Suggested Time (min)</Label>
              <Input
                id="quiz-limit"
                type="number"
                min={1}
                max={120}
                value={timeLimitMinutes}
                onChange={(e) => setTimeLimitMinutes(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Questions ({questions.length})</Label>
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => setQuestions((prev) => [...prev, DEFAULT_QUESTION()])}
              >
                <Plus className="h-3.5 w-3.5" />
                Add Question
              </Button>
            </div>

            {questions.map((question, qIndex) => (
              <div key={question.id} className="space-y-2.5 rounded-lg border bg-background p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-xs font-semibold">Question {qIndex + 1}</Label>
                  {questions.length > 1 ? (
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      onClick={() =>
                        setQuestions((prev) =>
                          prev.filter((item) => item.id !== question.id),
                        )
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                    </Button>
                  ) : null}
                </div>

                <Input
                  value={question.prompt}
                  placeholder="Enter question prompt..."
                  onChange={(e) =>
                    setQuestions((prev) =>
                      prev.map((item) =>
                        item.id === question.id
                          ? { ...item, prompt: e.target.value }
                          : item,
                      ),
                    )
                  }
                />

                <div className="space-y-1.5">
                  {question.options.map((opt, optIdx) => (
                    <div key={optIdx} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name={`correct-${question.id}`}
                        checked={question.correctIndex === optIdx}
                        onChange={() =>
                          setQuestions((prev) =>
                            prev.map((item) =>
                              item.id === question.id
                                ? { ...item, correctIndex: optIdx }
                                : item,
                            ),
                          )
                        }
                        aria-label={`Mark option ${optIdx + 1} as correct`}
                      />
                      <Input
                        value={opt}
                        placeholder={`Option ${String.fromCharCode(65 + optIdx)}`}
                        onChange={(e) =>
                          setQuestions((prev) =>
                            prev.map((item) =>
                              item.id === question.id
                                ? {
                                    ...item,
                                    options: item.options.map((o, idx) =>
                                      idx === optIdx ? e.target.value : o,
                                    ),
                                  }
                                : item,
                            ),
                          )
                        }
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={isSaving}
          className="bg-blue-700 text-white hover:bg-blue-800"
        >
          <Save className="h-4 w-4" />
          {isSaving ? "Saving..." : lesson ? "Save Lesson" : "Create Lesson"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function LessonEditorDialog({
  open,
  onOpenChange,
  courseId,
  lesson,
  isSaving = false,
  onSave,
}: LessonEditorDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>{lesson ? `Edit Lesson: ${lesson.title}` : "Add New Lesson"}</DialogTitle>
          <DialogDescription>
            Configure lesson content or generate AI slide decks and narrated lecture videos.
          </DialogDescription>
        </DialogHeader>

        {open ? (
          <LessonEditorForm
            key={lesson?.id ?? "new-lesson"}
            courseId={courseId}
            lesson={lesson}
            isSaving={isSaving}
            onSave={onSave}
            onClose={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
