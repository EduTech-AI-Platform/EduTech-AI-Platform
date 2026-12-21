import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { QuestionMediaContext } from "./QuestionMediaContext";
import { getQuestionMedia } from "@/features/testmanagement/api/questionMedia.api";

export function QuestionMedia({ id, kind, context }: { id: string; kind: string; context?: Record<string, string> }) {
  const mediaContext = useContext(QuestionMediaContext);
  const [url, setUrl] = useState("");
  const [contentType, setContentType] = useState("");
  const [failed, setFailed] = useState(false);
  const player = useRef<HTMLMediaElement | null>(null);
  const resumeAt = useRef(0);
  const wasPlaying = useRef(false);
  const retryCount = useRef(0);
  const contextKey = JSON.stringify(context ?? mediaContext.params ?? {});
  const refresh = useCallback(() => {
    void getQuestionMedia(id, JSON.parse(contextKey) as Record<string, string>, mediaContext.guest)
      .then((media) => { resumeAt.current = player.current?.currentTime ?? 0; wasPlaying.current = player.current != null && !player.current.paused; setContentType(media.contentType); setUrl(media.url); setFailed(false); })
      .catch(() => setFailed(true));
  }, [id, contextKey, mediaContext.guest]);

  useEffect(() => {
    refresh();
    const timer = window.setInterval(refresh, 12 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const onMediaError = () => { if (retryCount.current++ === 0) refresh(); else setFailed(true); };
  const onLoaded = () => { if (player.current && resumeAt.current) player.current.currentTime = resumeAt.current; if (player.current && wasPlaying.current) void player.current.play().catch(() => {}); retryCount.current = 0; };
  if (failed) return <span role="alert">Media unavailable. <button type="button" onClick={() => { retryCount.current = 0; refresh(); }}>Retry</button></span>;
  if (!url) return <span>Loading media…</span>;
  if (contentType.startsWith("audio/") || (!contentType && kind === "audio")) return <audio ref={(element) => { player.current = element; }} controls src={url} onError={onMediaError} onLoadedMetadata={onLoaded} />;
  if (contentType.startsWith("video/") || (!contentType && kind === "video")) return <video ref={(element) => { player.current = element; }} controls src={url} onError={onMediaError} onLoadedMetadata={onLoaded} className="max-h-96 max-w-full" />;
  return <img src={url} onError={onMediaError} onLoad={() => { retryCount.current = 0; }} alt="Question media" className="max-h-96 max-w-full" />;
}
