import { LessonNotesPanel } from "@/features/coursemanagement/components/online-course/LessonNotesPanel";
import { useLessonNotesQuery } from "@/features/coursemanagement/hooks/useLessonNotes";
import {
  formatVideoTimestamp,
  parseVideoTimestamp,
} from "@/features/coursemanagement/types/lesson-note.types";
import type {
  OnlineLesson,
  OnlineSlideItem,
} from "@/features/coursemanagement/types/online-course.types";
import type { Chapter } from "@/features/coursemanagement/types/lesson-media.types";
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
  BookmarkPlus,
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
import { useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import { lessonMediaApi } from "@/features/coursemanagement/api/lesson-media.api";

interface SignedLectureVideoProps {
  url: string;
  subtitlesUrl?: string;
  videoRef: MutableRefObject<HTMLVideoElement | null>;
  onTimeChange: (seconds: number) => void;
  preciseTime?: boolean;
}

function SubtitleTrack({ url }: { url: string }) {
  const [source, setSource] = useState<string>();
  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | undefined;
    void lessonMediaApi.fetchSubtitlesObjectUrl(url, controller.signal).then(next => {
      if (controller.signal.aborted) URL.revokeObjectURL(next);
      else {
        objectUrl = next;
        setSource(next);
      }
    }).catch(() => { /* Video playback is still available if subtitles expire. */ });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url]);
  return source ? <track kind="captions" label="Subtitles" src={source} /> : null;
}

export function SignedLectureVideo({ url, subtitlesUrl, videoRef, onTimeChange, preciseTime = false }: SignedLectureVideoProps) {
  const videoId = /^\/api\/v1\/lesson-media\/videos\/([a-fA-F0-9-]+)\/stream$/.exec(url)?.[1];
  const [signedSource, setSignedSource] = useState<{ videoId: string; url: string }>();
  const source = videoId ? (signedSource?.videoId === videoId ? signedSource.url : undefined) : url;
  const [error, setError] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [videoOrientation, setVideoOrientation] = useState<"landscape" | "portrait_9_16" | "portrait_4_5">("landscape");
  const resume = useRef({ time: 0, playing: false });
  const ticket = useRef({ issued: 0, attempts: 0 });
  useEffect(() => {
    if (!videoId) return;
    let cancelled = false;
    lessonMediaApi.getVideoStreamUrl(videoId).then(next => {
      if (!cancelled) { ticket.current.issued = Date.now(); setSignedSource({ videoId, url: next }); }
    }).catch(() => { if (!cancelled) setError(true); });
    return () => { cancelled = true; };
  }, [url, videoId, refresh]);
  if (error) return <p role="alert" className="p-4">Video unavailable. Check your course access or try again.</p>;
  const videoClassName =
    videoOrientation === "portrait_9_16"
      ? "mx-auto aspect-[9/16] max-h-[80vh] w-full max-w-[420px] bg-black"
      : videoOrientation === "portrait_4_5"
        ? "mx-auto aspect-[4/5] max-h-[80vh] w-full max-w-[500px] bg-black"
        : "aspect-video w-full bg-black";

  return (
    <video
      ref={videoRef}
      src={source}
      controls
      preload="metadata"
      className={videoClassName}
      onTimeUpdate={(event) => {
        const time = event.currentTarget.currentTime;
        onTimeChange(preciseTime ? time : Math.floor(time));
      }}
      onSeeked={(event) => {
        const time = event.currentTarget.currentTime;
        onTimeChange(preciseTime ? time : Math.floor(time));
      }}
      onLoadedMetadata={(event) => {
        const vw = event.currentTarget.videoWidth;
        const vh = event.currentTarget.videoHeight;
        if (vw > 0 && vh > 0 && vh > vw) {
          setVideoOrientation(vh / vw >= 1.5 ? "portrait_9_16" : "portrait_4_5");
        } else {
          setVideoOrientation("landscape");
        }
        if (videoRef.current && resume.current.time > 0) {
          videoRef.current.currentTime = resume.current.time;
          if (resume.current.playing) void videoRef.current.play().catch(() => { });
        }
      }}
      onError={() => {
        if (!videoId) { setError(true); return; }
        if (Date.now() - ticket.current.issued > 60000) ticket.current.attempts = 0;
        if (ticket.current.attempts++ >= 2) { setError(true); return; }
        resume.current = {
          time: videoRef.current?.currentTime ?? 0,
          playing: !(videoRef.current?.paused ?? true),
        };
        setRefresh(value => value + 1);
      }}
    >
      {subtitlesUrl && <SubtitleTrack key={subtitlesUrl} url={subtitlesUrl} />}
    </video>
  );
}

interface LessonVideoPlayerProps {
  lesson: OnlineLesson;
  courseId?: string;
  chapters?: Chapter[];
  subtitlesUrl?: string;
  renderChapterActions?: (chapter: Chapter) => ReactNode;
}

const SPEED_NUMERIC: Record<"1x" | "1.25x" | "1.5x", number> = {
  "1x": 1,
  "1.25x": 1.25,
  "1.5x": 1.5,
};

export function LessonVideoPlayer({ lesson, courseId, chapters, subtitlesUrl, renderChapterActions }: LessonVideoPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<"1x" | "1.25x" | "1.5x">("1x");
  const [activeIndex, setActiveIndex] = useState(0);
  const [currentTimeSeconds, setCurrentTimeSeconds] = useState(0);
  const [activeTab, setActiveTab] = useState("transcript");
  const [noteFocusTrigger, setNoteFocusTrigger] = useState(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const playerContainerRef = useRef<HTMLDivElement | null>(null);

  const { data: lessonNotes = [] } = useLessonNotesQuery(
    courseId,
    lesson.id,
    "timestamp",
  );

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

  const frameStartTimestamps = useMemo(() => {
    const starts: number[] = [];
    let cumulative = 0;
    for (let i = 0; i < lectureFrames.length; i += 1) {
      const cueSeconds = parseVideoTimestamp(transcript[i]?.timestamp);
      if (cueSeconds !== null) {
        starts.push(cueSeconds);
        cumulative = cueSeconds + Math.max(1, lectureFrames[i].durationSeconds ?? 30);
      } else {
        starts.push(cumulative);
        cumulative += Math.max(1, lectureFrames[i].durationSeconds ?? 30);
      }
    }
    return starts;
  }, [lectureFrames, transcript]);

  const jumpToFrame = (index: number, shouldPlay?: boolean) => {
    const clamped = Math.max(0, Math.min(lectureFrames.length - 1, index));
    setActiveIndex(clamped);
    setCurrentTimeSeconds(frameStartTimestamps[clamped] ?? 0);
    if (shouldPlay !== undefined) {
      setIsPlaying(shouldPlay);
    }
  };

  useEffect(() => {
    if (!isPlaying || lesson.videoUrl) return;
    const stepMs = Math.max(250, Math.round(1000 / SPEED_NUMERIC[playbackSpeed]));
    const timer = window.setInterval(() => {
      setCurrentTimeSeconds((prev) => prev + 1);
    }, stepMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, lesson.videoUrl, playbackSpeed]);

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
          const nextIdx = Math.min(lectureFrames.length - 1, safeIndex + 1);
          setActiveIndex(nextIdx);
          setCurrentTimeSeconds(frameStartTimestamps[nextIdx] ?? 0);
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
    frameStartTimestamps,
    isMuted,
    isPlaying,
    lectureFrames.length,
    lesson.videoUrl,
    playbackSpeed,
    safeIndex,
    voiceId,
  ]);

  useEffect(() => () => stopNarration(), []);

  const handleSeekTo = (timestampSeconds: number, play = true) => {
    const target = Math.max(0, timestampSeconds);
    setCurrentTimeSeconds(Math.floor(target));

    if (lesson.videoUrl && videoRef.current) {
      videoRef.current.currentTime = target;
      if (play) void videoRef.current.play().catch(() => { });
      playerContainerRef.current?.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
      return;
    }

    let targetFrameIndex = 0;
    for (let i = 0; i < frameStartTimestamps.length; i += 1) {
      if (frameStartTimestamps[i] <= target) {
        targetFrameIndex = i;
      } else {
        break;
      }
    }
    setActiveIndex(targetFrameIndex);
    setIsPlaying(play);
    playerContainerRef.current?.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
  };

  const handleQuickAddNote = () => {
    setActiveTab("notes");
    setNoteFocusTrigger((prev) => prev + 1);
  };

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
      <div
        ref={playerContainerRef}
        className="overflow-hidden rounded-lg border border-slate-800 bg-slate-950 text-white"
      >
        {lesson.videoUrl ? (
          <SignedLectureVideo
            url={lesson.videoUrl}
            subtitlesUrl={subtitlesUrl}
            videoRef={videoRef}
            onTimeChange={(nextSec) =>
              setCurrentTimeSeconds((prev) => (prev === nextSec ? prev : nextSec))
            }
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
                    onClick={() => jumpToFrame(idx)}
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
                    onClick={() => jumpToFrame(safeIndex - 1)}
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
                    onClick={() => jumpToFrame(safeIndex + 1)}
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
                      jumpToFrame(0, false);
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

      {chapters?.length ? <section aria-label="Video chapters" className="space-y-2">
        <h3 className="text-sm font-semibold">Chapters</h3>
        <ul className="space-y-1">
          {chapters.map(chapter => <li key={chapter.sceneId ?? chapter.startSeconds} className="flex flex-wrap items-center justify-between gap-2">
            <Button type="button" size="sm" variant="ghost" onClick={() => handleSeekTo(chapter.startSeconds, false)}>
              <span className="font-mono">{formatVideoTimestamp(chapter.startSeconds)}</span> {chapter.title}
            </Button>
            {renderChapterActions?.(chapter)}
          </li>)}
        </ul>
      </section> : null}

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TabsList>
            <TabsTrigger value="transcript">Transcript</TabsTrigger>
            <TabsTrigger value="notes">
              My Notes{courseId && lessonNotes.length > 0 ? ` (${lessonNotes.length})` : ""}
            </TabsTrigger>
            {lesson.resources?.length ? (
              <TabsTrigger value="resources">Resources ({lesson.resources.length})</TabsTrigger>
            ) : null}
          </TabsList>

          {courseId ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleQuickAddNote}
              className="h-8 gap-1.5 text-xs"
            >
              <BookmarkPlus className="h-3.5 w-3.5 text-blue-600" />
              Add note at {formatVideoTimestamp(currentTimeSeconds)}
            </Button>
          ) : null}
        </div>

        <TabsContent value="transcript" className="mt-3">
          <Card className="py-0">
            <CardContent className="divide-y p-0">
              {transcript.map((cue, index) => (
                <button
                  key={`${cue.timestamp}-${index}`}
                  type="button"
                  onClick={() => {
                    const cueSeconds = cue.startSeconds ?? parseVideoTimestamp(cue.timestamp);
                    if (lesson.videoUrl && cueSeconds !== null) {
                      handleSeekTo(cueSeconds);
                    } else {
                      jumpToFrame(index, true);
                    }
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
          {courseId ? (
            <LessonNotesPanel
              courseId={courseId}
              lessonId={lesson.id}
              currentTimeSeconds={currentTimeSeconds}
              onSeekTo={handleSeekTo}
              focusTrigger={noteFocusTrigger}
            />
          ) : (
            <Card className="py-6">
              <CardContent className="text-center text-sm text-muted-foreground">
                Personal video notes are available while studying a published course.
              </CardContent>
            </Card>
          )}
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
