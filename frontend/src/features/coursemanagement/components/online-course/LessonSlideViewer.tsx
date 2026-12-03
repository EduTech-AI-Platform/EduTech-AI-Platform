import type { OnlineLesson } from "@/features/coursemanagement/types/online-course.types";
import { downloadPptxFile } from "@/features/coursemanagement/utils/pptx-exporter.utils";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { cn } from "@/shared/lib/utils";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Mic,
  Presentation,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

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
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xs">
        <div className="h-1.5 w-full bg-blue-700" />
        <div className="p-6 sm:p-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
            <Badge variant="outline" className="border-slate-200 text-slate-700">
              <Presentation className="h-3.5 w-3.5 text-blue-700" />
              Slide {currentIndex + 1} of {slides.length}
            </Badge>
            <div className="flex items-center gap-2">
              {activeSlide.durationSeconds ? (
                <span className="text-xs text-slate-500">
                  ~{activeSlide.durationSeconds}s
                </span>
              ) : null}
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => {
                  const { filename } = downloadPptxFile(lesson.title, slides);
                  toast.success(`Downloaded ${filename}`);
                }}
              >
                <Download className="h-3.5 w-3.5" />
                Download .pptx
              </Button>
            </div>
          </div>

          <div className="min-h-[220px] space-y-5">
            <div>
              <h3 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                {activeSlide.title}
              </h3>
              {activeSlide.subtitle ? (
                <p className="mt-1 text-sm text-slate-600">
                  {activeSlide.subtitle}
                </p>
              ) : null}
            </div>

            <ul className="space-y-2.5">
              {activeSlide.bullets.map((bullet, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3 rounded-md border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-sm leading-relaxed text-slate-800"
                >
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-700" />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-slate-200 pt-4">
            <Button
              type="button"
              size="sm"
              variant="outline"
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
                    idx === currentIndex
                      ? "w-6 bg-blue-700"
                      : "w-2 bg-slate-300 hover:bg-slate-400",
                  )}
                />
              ))}
            </div>

            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!hasNext}
              onClick={() => setCurrentIndex((prev) => Math.min(slides.length - 1, prev + 1))}
            >
              Next Slide
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      <Card className="border-slate-200 bg-slate-50/60 py-4">
        <CardContent className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-600">
            <Mic className="h-3.5 w-3.5 text-blue-700" />
            Speaker Narration Script
          </div>
          <p className="text-sm leading-relaxed text-slate-800">
            {activeSlide.narrationScript}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
