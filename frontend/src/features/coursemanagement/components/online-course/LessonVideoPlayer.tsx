import type { OnlineLesson } from "@/features/coursemanagement/types/online-course.types";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import {
  Download,
  FileText,
  Pause,
  Play,
  RotateCcw,
  Volume2,
} from "lucide-react";
import { useState } from "react";

interface LessonVideoPlayerProps {
  lesson: OnlineLesson;
}

export function LessonVideoPlayer({ lesson }: LessonVideoPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<"1x" | "1.25x" | "1.5x">("1x");
  const [activeCueIndex, setActiveCueIndex] = useState(0);
  const [notes, setNotes] = useState("");

  const transcript = lesson.transcript ?? [
    {
      timestamp: "00:00",
      text: `Welcome to "${lesson.title}". ${lesson.summary}`,
    },
    {
      timestamp: "03:15",
      text: "Let's review the key architectural concepts and practical trade-offs covered in this lecture.",
    },
  ];

  const cycleSpeed = () => {
    setPlaybackSpeed((prev) =>
      prev === "1x" ? "1.25x" : prev === "1.25x" ? "1.5x" : "1x",
    );
  };

  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-2xl border bg-slate-950 text-white shadow-sm">
        {lesson.videoUrl ? (
          <video
            src={lesson.videoUrl}
            controls
            className="aspect-video w-full bg-black"
          />
        ) : (
          <div className="relative flex aspect-video flex-col justify-between bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 p-6 sm:p-8">
            <div className="flex items-center justify-between">
              <Badge className="border-blue-400/30 bg-blue-500/20 text-blue-100">
                Video Lecture • {lesson.durationMinutes} min
              </Badge>
              <Badge variant="outline" className="border-white/20 text-white/80">
                {playbackSpeed}
              </Badge>
            </div>

            <div className="mx-auto flex max-w-xl flex-col items-center text-center">
              <button
                type="button"
                aria-label={isPlaying ? "Pause lecture" : "Play lecture"}
                onClick={() => setIsPlaying((prev) => !prev)}
                className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg transition hover:scale-105 hover:bg-blue-500"
              >
                {isPlaying ? (
                  <Pause className="h-7 w-7" />
                ) : (
                  <Play className="ml-0.5 h-7 w-7" />
                )}
              </button>
              <h3 className="text-lg font-semibold text-white sm:text-xl">
                {lesson.title}
              </h3>
              <p className="mt-2 line-clamp-2 text-sm text-blue-100/80">
                {transcript[activeCueIndex]?.text ?? lesson.summary}
              </p>
            </div>

            <div className="space-y-2">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-blue-400 transition-all"
                  style={{
                    width: `${Math.round(((activeCueIndex + 1) / transcript.length) * 100)}%`,
                  }}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-slate-300">
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-white hover:bg-white/10 hover:text-white"
                    onClick={() => setIsPlaying((prev) => !prev)}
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
                    className="h-7 px-2 text-white hover:bg-white/10 hover:text-white"
                    onClick={() => {
                      setActiveCueIndex(0);
                      setIsPlaying(false);
                    }}
                  >
                    <RotateCcw className="mr-1 h-3.5 w-3.5" /> Restart
                  </Button>
                </div>

                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1">
                    <Volume2 className="h-3.5 w-3.5" />
                    {transcript[activeCueIndex]?.timestamp ?? "00:00"}
                  </span>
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
                    setActiveCueIndex(index);
                    setIsPlaying(true);
                  }}
                  className={`flex w-full items-start gap-4 px-5 py-3.5 text-left transition-colors hover:bg-muted/40 ${
                    index === activeCueIndex ? "bg-blue-50/70" : ""
                  }`}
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
