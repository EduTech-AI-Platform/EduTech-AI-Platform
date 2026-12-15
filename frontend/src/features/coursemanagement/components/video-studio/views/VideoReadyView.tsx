import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { buildTranscriptFromSlides, lessonMediaApi, transcriptFromCues } from "../../../api/lesson-media.api";
import { SignedLectureVideo } from "../../online-course/LessonVideoPlayer";
import type { useVideoStudio } from "../../../hooks/useVideoStudio";
import { isPromptVideoJob } from "../../../types/lesson-media.types";
import type { OnlineLesson } from "../../../types/online-course.types";
import { copy, linkStyle } from "../video-studio.copy";
import { ChapterList } from "./ChapterList";
import { RegenerateSlidesDialog } from "./RegenerateSlidesDialog";
import { TranscriptPanel } from "./TranscriptPanel";
import { VersionList } from "./VersionList";
import { VideoMetaBar } from "./VideoMetaBar";

const streamUrl = (id: string) => `/api/v1/lesson-media/videos/${id}/stream`;

async function downloadVideo(url: string, videoId?: string) {
  const signed = /^\/api\/v1\/lesson-media\/videos\/([\da-f-]+)\/stream$/i.exec(url)?.[1];
  const response = await fetch(signed ? await lessonMediaApi.getVideoStreamUrl(signed) : url);
  if (!response.ok) throw new Error(copy.downloadFailed);
  const objectUrl = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = videoId ? `video-${videoId}.mp4` : "video.mp4";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

export function VideoReadyView({ studio, lesson, learnerLink, onNew }: {
  studio: ReturnType<typeof useVideoStudio>;
  lesson: OnlineLesson;
  learnerLink?: string;
  onNew: () => void;
}) {
  const { activeJob, versions, busy, deck, slides } = studio;
  const history = versions.data ?? [];
  const [previewId, setPreviewId] = useState<string>();
  const [showRegenerate, setShowRegenerate] = useState(false);
  const [position, setPosition] = useState<{ url?: string; seconds: number }>({ seconds: 0 });
  const video = useRef<HTMLVideoElement | null>(null);

  const activeVersion = history.find(item => item.active);
  const historical = history.find(item => item.videoId === previewId && !item.active);
  const job = !historical && (activeJob === studio.job || !activeVersion || activeJob?.videoId === activeVersion.videoId) ? activeJob : undefined;
  const listed = historical ?? (job?.videoId && job.videoId !== activeVersion?.videoId ? undefined : activeVersion);
  const snapshot = listed?.snapshot;
  const videoId = listed?.videoId ?? job?.videoId;
  const url = job?.videoUrl ?? (videoId ? streamUrl(videoId) : lesson.videoUrl);
  const subtitles = job?.subtitlesUrl ?? (videoId && snapshot?.subtitlesPath
    ? `/api/v1/lesson-media/videos/${videoId}/subtitles.vtt` : undefined);
  const chapters = job?.chapters ?? snapshot?.chapters ?? [];
  const transcript = job?.transcript ?? (snapshot?.transcript ? transcriptFromCues(snapshot.transcript)
    : job?.slideDeck.length ? buildTranscriptFromSlides(job.slideDeck) : historical ? [] : lesson.transcript ?? []);
  const sceneJob = job?.rendererVersion === "chromium-timeline-v3" && job.planId ? job : undefined;
  const isSlideVideo = job ? !isPromptVideoJob(job) : snapshot?.rendererVersion === "ffmpeg-slide-animation-v1";
  const canRegenerateSlides = !historical && isSlideVideo && slides.length > 0 && (!job?.deckId || job.deckId === deck?.deckId);
  const seek = (seconds: number) => {
    if (video.current) video.current.currentTime = seconds;
    setPosition({ url, seconds });
  };

  return (
    <div className="space-y-6">
      <h3 data-view-heading tabIndex={-1} className="sr-only">{copy.hasVideo}</h3>
      <div className="relative overflow-hidden rounded-lg bg-slate-950">
        {url ? <SignedLectureVideo key={url} url={url} videoRef={video} subtitlesUrl={subtitles} preciseTime
          onTimeChange={seconds => setPosition({ url, seconds })} />
          : <div className="grid aspect-video place-items-center px-5 text-center text-sm text-slate-200">{copy.noVideoFile}</div>}
      </div>
      <VideoMetaBar duration={historical?.durationSeconds ?? job?.videoDurationSeconds ?? listed?.durationSeconds}
        voiceId={historical?.voiceId ?? job?.voiceId ?? listed?.voiceId ?? lesson.voiceId}
        date={listed?.createdAt ?? job?.updatedAt} busy={busy} syncing={activeJob?.syncStatus === "PENDING"}
        learnerLink={learnerLink} onNew={onNew}
        onDownload={url ? () => { void downloadVideo(url, videoId).catch(() => toast.error(copy.downloadFailed)); } : undefined}
        onRegenerate={canRegenerateSlides ? () => setShowRegenerate(true) : undefined} />
      {activeJob?.syncStatus === "FAILED" && <div role="status" className="flex flex-wrap gap-3 rounded-md bg-red-50 p-3 text-sm text-red-800">
        <span>{studio.syncError ? copy.syncRetryFailed : copy.syncFailed}</span>
        <button type="button" className={linkStyle} disabled={studio.syncing} onClick={() => void studio.retrySync()}>{copy.retry}</button>
      </div>}
      <Tabs defaultValue="contents">
        <TabsList aria-label={copy.videoActions} className="h-auto max-w-full flex-wrap justify-start bg-slate-100">
          <TabsTrigger value="contents">{copy.contents}</TabsTrigger>
          <TabsTrigger value="transcript">{copy.transcript}</TabsTrigger>
          <TabsTrigger value="versions">{history.length ? copy.versionCount(history.length) : copy.versions}</TabsTrigger>
        </TabsList>
        <TabsContent value="contents" className="pt-3">
          <ChapterList chapters={chapters} busy={busy} onSeek={seek} onRegenerate={sceneJob
            ? (sceneId, instruction) => studio.run({ type: "prompt", action: { type: "regenerate", jobId: sceneJob.id, sceneId, instruction } })
            : undefined} />
        </TabsContent>
        <TabsContent value="transcript" className="pt-3">
          <TranscriptPanel cues={transcript} currentTime={position.url === url ? position.seconds : 0} onSeek={seek} />
        </TabsContent>
        <TabsContent value="versions" className="pt-3">
          {versions.isLoading && <p role="status" className="text-sm text-slate-500">{copy.loadingVersions}</p>}
          {versions.isError && <p role="alert" className="text-sm text-red-700">{copy.versionError}</p>}
          {!versions.isLoading && !versions.isError && <VersionList versions={history} selectedId={historical?.videoId} busy={busy}
            onPreview={setPreviewId} onRestore={async version => {
              const restored = await studio.restore(version);
              if (restored) setPreviewId(undefined);
              return restored;
            }} />}
        </TabsContent>
      </Tabs>
      {showRegenerate && <RegenerateSlidesDialog slides={slides} busy={busy}
        onClose={() => setShowRegenerate(false)} onRegenerate={slideIds =>
          studio.run({ type: "regenerateSlides", slideIds, voiceId: job?.voiceId ?? listed?.voiceId ?? studio.defaultVoiceId })} />}
    </div>
  );
}
