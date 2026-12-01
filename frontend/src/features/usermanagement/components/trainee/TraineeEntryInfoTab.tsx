import {
  Award,
  Code2,
  Globe2,
  Layers,
  Sparkles,
  Trophy,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";
import type { TraineeProfile } from "@/features/coursemanagement/types/trainee.types";

interface Props {
  trainee: TraineeProfile;
  onEditClick?: () => void;
}

const rankColors: Record<string, string> = {
  A: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-300",
  B: "bg-blue-500/15 text-blue-700 dark:text-blue-400 border-blue-300",
  C: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-300",
  D: "bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-300",
};

export function TraineeEntryInfoTab({ trainee }: Props) {

  return (
    <div className="space-y-6">
      {/* Overview Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* 1. TOEIC Score Card */}
        <Card className="border shadow-xs">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                English Proficiency
              </span>
              <Globe2 className="h-4 w-4 text-primary" />
            </div>
            <CardTitle className="text-lg">TOEIC Score</CardTitle>
          </CardHeader>
          <CardContent>
            {trainee.toeicScore != null ? (
              <div className="space-y-2">
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-primary font-mono">
                    {trainee.toeicScore}
                  </span>
                  <span className="text-xs text-muted-foreground">/ 990</span>
                </div>
                {/* Visual bar */}
                <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.round((trainee.toeicScore / 990) * 100))}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  {trainee.toeicScore >= 750
                    ? "Advanced Professional Proficiency"
                    : trainee.toeicScore >= 600
                    ? "Working Proficiency"
                    : "Elementary Proficiency"}
                </p>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground italic">No TOEIC score recorded.</p>
            )}
          </CardContent>
        </Card>

        {/* 2. Interview Rank & Result */}
        <Card className="border shadow-xs">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Admission Evaluation
              </span>
              <Trophy className="h-4 w-4 text-amber-500" />
            </div>
            <CardTitle className="text-lg">Interview Grade & Rank</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="flex flex-col">
                <span className="text-xs text-muted-foreground">Rank</span>
                <Badge
                  variant="outline"
                  className={`text-base px-3 py-0.5 font-bold border ${
                    trainee.interviewRank
                      ? rankColors[trainee.interviewRank.toUpperCase()] || "border-primary"
                      : ""
                  }`}
                >
                  {trainee.interviewRank ? `Rank ${trainee.interviewRank.toUpperCase()}` : "Not Ranked"}
                </Badge>
              </div>

              <div className="flex flex-col border-l pl-3">
                <span className="text-xs text-muted-foreground">Result</span>
                <span className="text-sm font-semibold text-foreground">
                  {trainee.interviewResult || "Pending Evaluation"}
                </span>
              </div>
            </div>

            <p className="text-xs text-muted-foreground">
              Official intake interview outcome approved by Academy Board.
            </p>
          </CardContent>
        </Card>

        {/* 3. English Communication */}
        <Card className="border shadow-xs">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Verbal Skill
              </span>
              <Award className="h-4 w-4 text-emerald-500" />
            </div>
            <CardTitle className="text-lg">Communication Skill</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-base font-semibold text-foreground">
              {trainee.englishCommunicationSkill || "Not Evaluated"}
            </p>
            <p className="text-xs text-muted-foreground">
              Evaluated during candidate entry assessment and interactive interview.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 4. Detailed Technical Assessment Section */}
      <Card>
        <CardHeader className="border-b pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Code2 className="h-4 w-4 text-primary" />
            <span>Technical Competency Assessment</span>
          </CardTitle>
          <CardDescription>
            Core technologies, programming skills, and foundational evaluations recorded upon entry.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4 space-y-4">
          {trainee.technicalSkill ? (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                {trainee.technicalSkill.split(",").map((skill, idx) => (
                  <Badge key={idx} variant="secondary" className="px-2.5 py-1 text-xs font-medium">
                    <Sparkles className="mr-1 h-3 w-3 text-primary" />
                    {skill.trim()}
                  </Badge>
                ))}
              </div>
              <div className="rounded-md bg-muted/40 p-3 text-xs text-muted-foreground">
                <strong>Detailed Notes:</strong> {trainee.technicalSkill}
              </div>
            </div>
          ) : (
            <div className="rounded-md border border-dashed p-6 text-center text-muted-foreground text-sm">
              <Layers className="h-8 w-8 mx-auto mb-2 text-muted-foreground/60" />
              No technical entry evaluation has been recorded yet.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
