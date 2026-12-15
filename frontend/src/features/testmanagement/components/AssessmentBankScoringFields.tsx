import { NumericInput } from "./NumericInput";
import type { AssessmentBankQuestionStats, AssessmentBankScoring } from "../types/assessment";
import { formatScore, getBankScoringPreview, totalBankWeight, validateBankScoring } from "../utils/assessment-scoring.utils";
import { Label } from "@/shared/components/ui/label";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/shared/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { Eye } from "lucide-react";

type BankConfiguration = AssessmentBankScoring & { easyCount: number; mediumCount: number; hardCount: number };

export function AssessmentBankAvailability({ bank, stats }: { bank: BankConfiguration; stats?: AssessmentBankQuestionStats }) {
  return <span className="text-xs text-muted-foreground">
    <strong className="font-semibold text-foreground">{bank.easyCount + bank.mediumCount + bank.hardCount}/{stats?.availableQuestionCount ?? "—"}</strong>
  </span>;
}

export function AssessmentBankScoringFields({ id, bank, stats, onChange }: {
  id: string;
  bank: BankConfiguration;
  stats?: AssessmentBankQuestionStats;
  onChange: (changes: Partial<BankConfiguration>) => void;
}) {
  const preview = getBankScoringPreview(bank, stats);
  return <div className="space-y-2">
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {preview.groups.map((group) => {
        const { difficulty } = group;
        const name = difficulty.charAt(0).toUpperCase() + difficulty.slice(1);
        const countKey = `${difficulty}Count` as const;
        const pointsKey = `${difficulty}Points` as const;
        const max = group.available ?? 100;
        const color = {
          easy: "text-emerald-800 dark:text-emerald-200",
          medium: "text-amber-900 dark:text-amber-200",
          hard: "text-rose-800 dark:text-rose-200",
        }[difficulty];
        const background = {
          easy: "bg-emerald-100 dark:bg-emerald-950",
          medium: "bg-amber-100 dark:bg-amber-950",
          hard: "bg-rose-100 dark:bg-rose-950",
        }[difficulty];
        return <fieldset key={difficulty} aria-labelledby={`${id}-${difficulty}-heading`} className="min-w-0 space-y-3 rounded-lg border bg-card p-3">
          <div id={`${id}-${difficulty}-heading`} className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-base ${color}`}>
            <span className={`rounded-lg px-2.5 py-1 font-semibold ${background}`}>{name}</span>
            <span className="font-semibold">{group.count}/{group.available ?? "—"}</span>
            <span aria-hidden="true" className="opacity-40">·</span>
            <span className="text-sm">{group.points == null ? group.originalLabel : `${formatScore(group.points)} ${group.points === 1 ? "point" : "points"}`}</span>
          </div>
          <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3">
            <div className="space-y-1">
              <Label htmlFor={`${id}-${difficulty}`} className="text-sm text-muted-foreground">Questions</Label>
              <NumericInput id={`${id}-${difficulty}`} aria-label={`${name} questions`} min={0} max={max} step="1"
                className="h-9 bg-background text-sm text-foreground"
                value={bank[countKey]} onValueChange={(value) => onChange({ [countKey]: value === "" ? 0 : value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`${id}-${difficulty}-points`} className="text-sm text-muted-foreground">Points</Label>
              <NumericInput id={`${id}-${difficulty}-points`} aria-label={`${name} points/question`} min={0.25} max={100} step="0.01" placeholder={group.available ? "Mixed" : "—"}
                className="h-9 bg-background text-sm text-foreground"
                disabled={bank[countKey] === 0} value={group.points ?? ""}
                onValueChange={(value) => onChange({ [pointsKey]: value === "" ? null : value })} />
            </div>
          </div>
          <div className="flex items-center justify-end gap-1 text-sm text-muted-foreground">
            <span>Total:</span>
            <output aria-label={`${name} total points`} className="font-semibold text-foreground">{formatScore(group.rawTotal)} {group.rawTotal === 1 ? "point" : "points"}</output>
          </div>
        </fieldset>;
      })}
    </div>
  </div>;
}

export function AssessmentBankWeightField({ id, bank, onChange }: {
  id: string;
  bank: AssessmentBankScoring;
  onChange: (changes: Partial<AssessmentBankScoring>) => void;
}) {
  return <div className="grid gap-2">
    <Label htmlFor={`${id}-weight`} className="text-sm font-semibold text-blue-800 dark:text-blue-200">Weight</Label>
    <div className="relative">
      <NumericInput id={`${id}-weight`} aria-label="Assessment weight (%)" min={0} max={100} step="0.01" required
        value={bank.weightPercent ?? ""} placeholder="—" className="h-12 bg-background pr-8 text-center text-2xl font-semibold text-blue-900 md:text-2xl dark:text-blue-100"
        onValueChange={(value) => onChange({ weightPercent: value === "" ? null : value })} />
      <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-lg text-muted-foreground" aria-hidden="true">%</span>
    </div>
  </div>;
}

export function AssessmentBankScoringDetails({ bank, stats }: { bank: BankConfiguration & { bankName: string }; stats?: AssessmentBankQuestionStats }) {
  const preview = getBankScoringPreview(bank, stats);
  return <Dialog>
    <DialogTrigger asChild>
      <Button type="button" variant="outline" size="icon" className="h-11 w-11" title="Scoring details" aria-label="Scoring details">
        <Eye className="h-4 w-4" />
      </Button>
    </DialogTrigger>
    <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
      <DialogHeader>
        <DialogTitle>{bank.bankName} · Points</DialogTitle>
        <DialogDescription className="sr-only">Question counts and configured points for this assessment.</DialogDescription>
      </DialogHeader>
      <div className="flex flex-wrap gap-x-6 gap-y-2 rounded-lg bg-muted/50 px-3 py-2 text-sm">
        <span>Total questions: <strong>{bank.easyCount + bank.mediumCount + bank.hardCount}</strong></span>
        <span>Total points: <strong>{formatScore(preview.rawTotal)}</strong></span>
      </div>
      <Table>
        <TableHeader><TableRow>
          <TableHead>Difficulty</TableHead><TableHead>Calculation</TableHead><TableHead>Points</TableHead>
        </TableRow></TableHeader>
        <TableBody>{preview.groups.filter((group) => group.count > 0).map((group) => <TableRow key={group.difficulty}>
          <TableCell className="capitalize">{group.difficulty}</TableCell>
          <TableCell>{group.count} {group.count === 1 ? "question" : "questions"} × {formatScore(group.points)} {group.points === 1 ? "point" : "points"}</TableCell>
          <TableCell className="font-semibold">{formatScore(group.rawTotal)}</TableCell>
        </TableRow>)}</TableBody>
      </Table>
      {preview.rawTotal == null && <p className="text-xs text-muted-foreground">Set points for each difficulty to see the total.</p>}
    </DialogContent>
  </Dialog>;
}

export function AssessmentScoringNotice({ banks }: { banks: BankConfiguration[] }) {
  const total = totalBankWeight(banks);
  const invalid = banks.length > 0 && validateBankScoring(banks.map(({ weightPercent }) => ({ weightPercent }))) !== null;
  const easy = banks.reduce((sum, bank) => sum + bank.easyCount, 0);
  const medium = banks.reduce((sum, bank) => sum + bank.mediumCount, 0);
  const hard = banks.reduce((sum, bank) => sum + bank.hardCount, 0);
  return <div className="flex w-fit max-w-full flex-wrap items-center gap-x-5 gap-y-1 rounded-lg border bg-muted/50 px-3 py-2 text-sm">
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <p className="font-semibold text-foreground">Assessment total: {easy + medium + hard}/100 questions</p>
      {banks.length > 0 && <>
        <span aria-hidden="true" className="text-muted-foreground/30">|</span>
        <p className="text-muted-foreground">
        <span className="text-emerald-700 dark:text-emerald-300">Easy {easy}</span>
        {" · "}<span className="text-amber-800 dark:text-amber-300">Medium {medium}</span>
        {" · "}<span className="text-rose-700 dark:text-rose-300">Hard {hard}</span>
        </p>
      </>}
    </div>
    <span aria-hidden="true" className="text-muted-foreground/30">|</span>
    <div className={invalid ? "text-destructive" : banks.length > 0 ? "text-emerald-700 dark:text-emerald-300" : "text-foreground"} role={invalid ? "status" : undefined}>
      <p className="font-semibold">Total weight: {total}% / 100%</p>
      {invalid && <p className="text-xs">{total === 100 ? "Enter a valid weight for each bank." : "Weights must total 100%."}</p>}
    </div>
  </div>;
}
