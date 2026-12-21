import type { OnlineLesson } from "@/features/coursemanagement/types/online-course.types";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { BookOpen, Clock, Download, FileText, Info } from "lucide-react";

interface LessonReadingViewerProps {
  lesson: OnlineLesson;
}

export function LessonReadingViewer({ lesson }: LessonReadingViewerProps) {
  const sections = lesson.readingSections ?? [
    {
      heading: lesson.title,
      paragraphs: [lesson.summary],
    },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <Badge className="border-emerald-200 bg-emerald-50 text-emerald-700" variant="outline">
          <BookOpen className="h-3.5 w-3.5" />
          Reading Article
        </Badge>
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
          <Clock className="h-3.5 w-3.5" />
          Estimated {lesson.durationMinutes} min read
        </span>
      </div>

      <Card className="py-6">
        <CardContent className="space-y-7">
          {sections.map((section, idx) => (
            <section key={idx} className="space-y-3">
              <h3 className="text-lg font-semibold text-foreground">{section.heading}</h3>
              {section.paragraphs.map((paragraph, pIdx) => (
                <p key={pIdx} className="text-sm leading-7 text-foreground/90 sm:text-base">
                  {paragraph}
                </p>
              ))}
              {section.callout ? (
                <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-sm text-blue-950">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                  <p>{section.callout}</p>
                </div>
              ) : null}
              {section.codeSnippet ? (
                <pre className="overflow-x-auto rounded-xl bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
                  <code>{section.codeSnippet}</code>
                </pre>
              ) : null}
            </section>
          ))}
        </CardContent>
      </Card>

      {lesson.resources?.length ? (
        <Card className="py-4">
          <CardContent className="space-y-3">
            <h4 className="text-sm font-semibold text-foreground">Downloadable Materials</h4>
            <div className="divide-y rounded-lg border">
              {lesson.resources.map((resource) => (
                <div
                  key={resource.label}
                  className="flex items-center justify-between px-4 py-3 text-sm"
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
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
