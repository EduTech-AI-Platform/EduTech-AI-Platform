import type {
  OnlineLesson,
  OnlineSlideItem,
} from "@/features/coursemanagement/types/online-course.types";
import {
  speakNarration,
  stopNarration,
} from "@/features/coursemanagement/utils/speech-tts.utils";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import { cn } from "@/shared/lib/utils";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

interface LessonVideoPlayerProps {
  lesson: OnlineLesson;
}

const SPEED_NUMERIC: Record<"1x" | "1.25x" | "1.5x", number> = {
  "1x": 1,
  "1.25x": 1.25,
  "1.5x": 1.5,
};

export function LessonVideoPlayer({ lesson }: LessonVideoPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<"1x" | "1.25x" | "1.5x">("1x");
  const [activeIndex, setActiveIndex] = useState(0);
  const [notes, setNotes] = useState("");

  const transcript = useMemo(
    () =>
      lesson.transcript?.length
        ? lesson.transcript
        : [
            {
              timestamp: "00:00",
              text: `Welcome to "${lesson.title}". ${lesson.summary}`,
            },
            {
              timestamp: "02:30",
              text: "Let's review the core architectural patterns and practical takeaways covered in this lecture.",
            },
          ],
    [lesson.summary, lesson.title, lesson.transcript],
  );

  const lectureFrames: OnlineSlideItem[] = useMemo(() => {
    if (lesson.slides && lesson.slides.length > 0) {
      return [...lesson.slides].sort((a, b) => a.order - b.order);
    }
    return transcript.map((cue, index) => ({
      id: `${lesson.id}-frame-${index}`,
      order: index + 1,
      title: lesson.title,
      subtitle: `Segment ${index + 1} (${cue.timestamp})`,
      bullets: [lesson.summary],
      narrationScript: cue.text,
    }));
  }, [lesson.id, lesson.slides, lesson.summary, lesson.title, transcript]);

  const safeIndex = Math.min(activeIndex, Math.max(0, lectureFrames.length - 1));
  const activeFrame = lectureFrames[safeIndex];
  const voiceId = lesson.voiceId ?? "en-US-Aria";

  useEffect(() => {
    if (!isPlaying || lesson.videoUrl || !activeFrame) {
      stopNarration();
      return;
    }

    const cancel = speakNarration(activeFrame.narrationScript, {
      voiceId,
      rate: SPEED_NUMERIC[playbackSpeed],
      muted: isMuted,
      fallbackDurationMs: Math.min(
        7000,
        Math.max(2500, (activeFrame.durationSeconds ?? 4) * 100),
      ),
      onEnd: () => {
        if (safeIndex < lectureFrames.length - 1) {
          setActiveIndex((prev) => Math.min(lectureFrames.length - 1, prev + 1));
        } else {
          setIsPlaying(false);
        }
      },
    });

    return () => {
      cancel();
    };
  }, [
    activeFrame,
    isMuted,
    isPlaying,
    lectureFrames.length,
    lesson.videoUrl,
    playbackSpeed,
    safeIndex,
    voiceId,
  ]);

  useEffect(() => () => stopNarration(), []);

  const cycleSpeed = () => {
    setPlaybackSpeed((prev) =>
      prev === "1x" ? "1.25x" : prev === "1.25x" ? "1.5x" : "1x",
    );
  };

  const handleTogglePlay = () => {
    if (isPlaying) {
      stopNarration();
      setIsPlaying(false);
    } else {
      setIsPlaying(true);
    }
  };

  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-lg border border-slate-800 bg-slate-950 text-white">
        {lesson.videoUrl ? (
          <video
            src={lesson.videoUrl}
            controls
            className="aspect-video w-full bg-black"
          />
        ) : (
          <div className="relative flex aspect-video flex-col justify-between bg-slate-900 p-5 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="border-white/20 bg-white/10 text-slate-100">
                  Lecture Video • {lesson.durationMinutes} min
                </Badge>
                <Badge variant="outline" className="border-white/20 text-blue-100">
                  <Mic className="h-3 w-3" />
                  {voiceId}
                </Badge>
                {lesson.mediaVersion ? (
                  <Badge variant="outline" className="border-white/20 text-white/80">
                    v{lesson.mediaVersion}
                  </Badge>
                ) : null}
              </div>

              <span className="text-xs font-medium text-slate-300">
                Slide {safeIndex + 1} / {lectureFrames.length}
              </span>
            </div>

            {activeFrame ? (
              <div className="my-auto flex flex-col justify-center gap-3 py-3">
                <div className="rounded-lg border border-white/15 bg-white/5 p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <h3 className="text-lg font-bold tracking-tight text-white sm:text-2xl">
                        {activeFrame.title}
                      </h3>
                      {activeFrame.subtitle ? (
                        <p className="text-xs text-slate-300 sm:text-sm">
                          {activeFrame.subtitle}
                        </p>
                      ) : null}
                    </div>

                    <button
                      type="button"
                      aria-label={isPlaying ? "Pause lecture" : "Play lecture"}
                      onClick={handleTogglePlay}
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-blue-700 text-white transition hover:bg-blue-600"
                    >
                      {isPlaying ? (
                        <Pause className="h-5 w-5" />
                      ) : (
                        <Play className="ml-0.5 h-5 w-5" />
                      )}
                    </button>
                  </div>

                  {activeFrame.bullets.length > 0 ? (
                    <ul className="mt-4 space-y-2">
                      {activeFrame.bullets.map((bullet, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2.5 text-xs leading-relaxed text-slate-100 sm:text-sm"
                        >
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-400" />
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>

                <div className="rounded-lg bg-black/45 px-4 py-2 text-center text-xs leading-relaxed text-blue-100 sm:text-sm">
                  {activeFrame.narrationScript}
                </div>
              </div>
            ) : null}

            <div className="space-y-2.5">
              <div className="flex gap-1">
                {lectureFrames.map((frame, idx) => (
                  <button
                    key={frame.id}
                    type="button"
                    aria-label={`Jump to slide ${idx + 1}`}
                    onClick={() => setActiveIndex(idx)}
                    className={cn(
                      "h-1.5 flex-1 rounded-full transition-colors",
                      idx < safeIndex
                        ? "bg-blue-500"
                        : idx === safeIndex
                          ? "bg-blue-300"
                          : "bg-white/20 hover:bg-white/35",
                    )}
                  />
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-white hover:bg-white/10 hover:text-white"
                    onClick={handleTogglePlay}
                  >
                    {isPlaying ? (
                      <>
                        <Pause className="mr-1 h-3.5 w-3.5" /> Pause
                      </>
                    ) : (
                      <>
                        <Play className="mr-1 h-3.5 w-3.5" /> Play
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={safeIndex === 0}
                    className="h-7 px-2 text-white hover:bg-white/10 hover:text-white disabled:opacity-40"
                    onClick={() => setActiveIndex((prev) => Math.max(0, prev - 1))}
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={safeIndex >= lectureFrames.length - 1}
                    className="h-7 px-2 text-white hover:bg-white/10 hover:text-white disabled:opacity-40"
                    onClick={() =>
                      setActiveIndex((prev) =>
                        Math.min(lectureFrames.length - 1, prev + 1),
                      )
                    }
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-white hover:bg-white/10 hover:text-white"
                    onClick={() => {
                      stopNarration();
                      setIsPlaying(false);
                      setActiveIndex(0);
                    }}
                  >
                    <RotateCcw className="mr-1 h-3.5 w-3.5" /> Restart
                  </Button>
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    aria-label={isMuted ? "Unmute narration" : "Mute narration"}
                    className="h-7 px-2 text-white hover:bg-white/10 hover:text-white"
                    onClick={() => setIsMuted((prev) => !prev)}
                  >
                    {isMuted ? (
                      <>
                        <VolumeX className="mr-1 h-3.5 w-3.5" /> Muted
                      </>
                    ) : (
                      <>
                        <Volume2 className="mr-1 h-3.5 w-3.5" /> Voice On
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-white hover:bg-white/10 hover:text-white"
                    onClick={cycleSpeed}
                  >
                    Speed: {playbackSpeed}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <Tabs defaultValue="transcript" className="w-full">
        <TabsList>
          <TabsTrigger value="transcript">Transcript</TabsTrigger>
          <TabsTrigger value="notes">My Notes</TabsTrigger>
          {lesson.resources?.length ? (
            <TabsTrigger value="resources">Resources ({lesson.resources.length})</TabsTrigger>
          ) : null}
        </TabsList>

        <TabsContent value="transcript" className="mt-3">
          <Card className="py-0">
            <CardContent className="divide-y p-0">
              {transcript.map((cue, index) => (
                <button
                  key={`${cue.timestamp}-${index}`}
                  type="button"
                  onClick={() => {
                    setActiveIndex(Math.min(index, lectureFrames.length - 1));
                    setIsPlaying(true);
                  }}
                  className={cn(
                    "flex w-full items-start gap-4 px-5 py-3.5 text-left transition-colors hover:bg-muted/40",
                    index === safeIndex && "bg-blue-50/70",
                  )}
                >
                  <span className="shrink-0 rounded bg-muted px-2 py-0.5 font-mono text-xs font-medium text-blue-700">
                    {cue.timestamp}
                  </span>
                  <p className="text-sm leading-relaxed text-foreground">{cue.text}</p>
                </button>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notes" className="mt-3">
          <Card className="py-4">
            <CardContent className="space-y-2">
              <label
                htmlFor={`notes-${lesson.id}`}
                className="text-sm font-medium text-foreground"
              >
                Personal Study Notes
              </label>
              <textarea
                id={`notes-${lesson.id}`}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Capture key takeaways or timestamps while watching..."
                rows={4}
                className="w-full rounded-lg border bg-background p-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-blue-500 focus:outline-none"
              />
            </CardContent>
          </Card>
        </TabsContent>

        {lesson.resources?.length ? (
          <TabsContent value="resources" className="mt-3">
            <Card className="py-2">
              <CardContent className="divide-y p-0">
                {lesson.resources.map((resource) => (
                  <div
                    key={resource.label}
                    className="flex items-center justify-between px-5 py-3 text-sm"
                  >
                    <div className="flex items-center gap-3">
                      <FileText className="h-4 w-4 text-blue-600" />
                      <div>
                        <p className="font-medium text-foreground">{resource.label}</p>
                        <p className="text-xs text-muted-foreground">
                          {resource.type} • {resource.size}
                        </p>
                      </div>
                    </div>
                    <Button type="button" size="sm" variant="outline">
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>
        ) : null}
      </Tabs>
    </div>
  );
}
