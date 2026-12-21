import { Button } from "@/shared/components/ui/button";
import { useEffect, useState } from "react";
import { Link, type To } from "react-router-dom";
import { lessonMediaApi } from "../../../api/lesson-media.api";
import type { SlideAssetStatus } from "../../../types/lesson-media.types";
import type { OnlineSlideItem } from "../../../types/online-course.types";
import { VoiceSelect } from "../shared/VoiceSelect";
import { copy, linkStyle, primary } from "../video-studio.copy";

function slidePreview(slide: OnlineSlideItem) {
  const escape = (text: string) => text.replace(/[&<>]/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[char]!);
  const lines = [slide.subtitle, ...slide.bullets].filter(Boolean).slice(0, 4);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180">
    <rect width="320" height="180" fill="#f8fafc"/>
    <rect x="18" y="18" width="24" height="4" rx="2" fill="#1d4ed8"/>
    <text x="18" y="43" font-family="sans-serif" font-size="14" font-weight="bold" fill="#0f172a">${escape(slide.title.slice(0, 38))}</text>
    ${lines.map((line, position) => `<text x="20" y="${68 + position * 19}" font-family="sans-serif" font-size="10" fill="#475569">• ${escape(line!.slice(0, 51))}</text>`).join("")}
  </svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function SlideThumbnail({ slide, index, url }: { slide: OnlineSlideItem; index: number; url?: string }) {
  const [image, setImage] = useState<string>();
  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    let objectUrl: string | undefined;
    void lessonMediaApi.fetchSlideImageObjectUrl(url).then(result => {
      if (cancelled) URL.revokeObjectURL(result);
      else { objectUrl = result; setImage(result); }
    }).catch(() => {});
    return () => { cancelled = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [url]);
  return (
    <li className="min-w-0 space-y-1">
      <img src={image ?? slidePreview(slide)} alt={copy.slidePreview(index + 1)} loading="lazy"
        className="aspect-video w-full rounded-md border border-slate-200 bg-slate-50 object-contain" />
      <p className="truncate text-xs text-slate-500" title={slide.title}>{slide.title}</p>
    </li>
  );
}

export function SlideSourcePanel({ slides, assets, slideLink, voiceId, busy, loading, loadError, onVoiceChange, onSubmit }: {
  slides: OnlineSlideItem[];
  assets?: SlideAssetStatus[];
  slideLink: To;
  voiceId: string;
  busy: boolean;
  loading: boolean;
  loadError: boolean;
  onVoiceChange: (voice?: string) => void;
  onSubmit: () => void;
}) {
  if (loading) return <p role="status">{copy.loading}</p>;
  if (loadError) return <p role="alert">{copy.loadFailed}</p>;
  return slides.length ? (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-medium text-slate-700">{copy.savedSlides(slides.length)}</h3>
            {slides.some(s => (s.citations?.length ?? 0) > 0) ? (
              <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                Grounded in Knowledge Base
              </span>
            ) : null}
          </div>
          <Link to={slideLink} className={linkStyle}>{copy.editSlides}</Link>
        </div>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {slides.map((slide, index) => {
            const url = assets?.find(asset => asset.slideId === slide.id && asset.imageReady)?.imageUrl;
            return <SlideThumbnail key={`${slide.id}-${url ?? ""}`} slide={slide} index={index} url={url} />;
          })}
        </ul>
      </div>
      <VoiceSelect value={voiceId} onChange={onVoiceChange} />
      <div className="flex justify-end"><Button type="button" className={primary} disabled={busy} onClick={onSubmit}>{copy.create}</Button></div>
    </div>
  ) : (
    <div className="space-y-3 rounded-md bg-slate-50 p-5">
      <p className="text-sm text-slate-600">{copy.missingSlides}</p>
      <Link to={slideLink} className={linkStyle}>{copy.createSlides}</Link>
    </div>
  );
}
