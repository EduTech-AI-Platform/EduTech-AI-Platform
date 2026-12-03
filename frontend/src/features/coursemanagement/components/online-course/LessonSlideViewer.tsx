import type { OnlineLesson } from "@/features/coursemanagement/types/online-course.types";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { cn } from "@/shared/lib/utils";
import {
  ChevronLeft,
  ChevronRight,
  Mic,
  Presentation,
  Sparkles,
} from "lucide-react";
import { useState } from "react";

interface LessonSlideViewerProps {
  lesson: OnlineLesson;
}

export function LessonSlideViewer({ lesson }: LessonSlideViewerProps) {
  const slides = lesson.slides ?? [
    {
      id: `${lesson.id}-default-1`,
      order: 1,
      title: lesson.title,
      bullets: [lesson.summary],
      narrationScript: lesson.summary,
    },
  ];

  const [currentIndex, setCurrentIndex] = useState(0);

  const activeSlide = slides[currentIndex] ?? slides[0];
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex < slides.length - 1;

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-2xl border bg-gradient-to-br from-slate-900 via-slate-800 to-blue-950 p-6 text-white shadow-sm sm:p-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
          <Badge className="border-indigo-300/30 bg-indigo-500/25 text-indigo-100">
            <Presentation className="h-3.5 w-3.5" />
            Slide {currentIndex + 1} of {slides.length}
          </Badge>
          {activeSlide.durationSeconds ? (
            <span className="text-xs text-slate-300">
              Narration ~{activeSlide.durationSeconds}s
            </span>
          ) : null}
        </div>

        <div className="min-h-[240px] space-y-5">
          <div>
            <h3 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {activeSlide.title}
            </h3>
            {activeSlide.subtitle ? (
              <p className="mt-1.5 text-sm text-blue-200 sm:text-base">
                {activeSlide.subtitle}
              </p>
            ) : null}
          </div>

          <ul className="space-y-3">
            {activeSlide.bullets.map((bullet, idx) => (
              <li
                key={idx}
                className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm leading-relaxed text-slate-100 sm:text-base"
              >
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-blue-400" />
                <span>{bullet}</span>
              </li>
            ))}
          </ul>

          {activeSlide.visualHint ? (
            <div className="inline-flex items-center gap-2 rounded-lg border border-blue-400/25 bg-blue-500/10 px-3 py-1.5 text-xs text-blue-200">
              <Sparkles className="h-3.5 w-3.5" />
              Visual layout: {activeSlide.visualHint}
            </div>
          ) : null}
        </div>

        <div className="mt-8 flex items-center justify-between border-t border-white/10 pt-4">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={!hasPrev}
            onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
          >
            <ChevronLeft className="h-4 w-4" />
            Previous Slide
          </Button>

          <div className="flex items-center gap-1.5">
            {slides.map((slide, idx) => (
              <button
                key={slide.id}
                type="button"
                aria-label={`Go to slide ${idx + 1}`}
                onClick={() => setCurrentIndex(idx)}
                className={cn(
                  "h-2 rounded-full transition-all",
                  idx === currentIndex ? "w-6 bg-blue-400" : "w-2 bg-white/30 hover:bg-white/50",
                )}
              />
            ))}
          </div>

          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={!hasNext}
            onClick={() => setCurrentIndex((prev) => Math.min(slides.length - 1, prev + 1))}
          >
            Next Slide
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <Card className="border-indigo-100 bg-indigo-50/40 py-4">
        <CardContent className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-indigo-700">
            <Mic className="h-3.5 w-3.5" />
            Speaker Narration Script
          </div>
          <p className="text-sm leading-relaxed text-foreground">
            {activeSlide.narrationScript}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
