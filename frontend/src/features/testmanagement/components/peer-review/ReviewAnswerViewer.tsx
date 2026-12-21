import { BookOpen, Check, Code2, Copy, FileText, LockKeyhole } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader } from "@/shared/components/ui/card";
import type { AssignedReviewAnswerPreview } from "../../types/assigned_review";

function sourceLine(line: string) {
  const keywords = new Set(["class", "public", "private", "protected", "int", "void", "return", "if", "else", "for", "while", "const", "bool", "new", "delete", "include", "import", "package", "static", "function", "let", "export", "true", "false", "null", "nullptr"]);
  return line.split(/("(?:[^"\\]|\\.)*"|\/\/.*$|\b(?:class|public|private|protected|int|void|return|if|else|for|while|const|bool|new|delete|include|import|package|static|function|let|export|true|false|null|nullptr)\b)/g).map((token, index) => <span key={index} className={token.startsWith("//") ? "text-slate-400" : token.startsWith('"') ? "text-blue-200" : keywords.has(token) ? "text-teal-300" : undefined}>{token}</span>);
}

export function ReviewAnswerViewer({ answer, questionNumber }: { answer: AssignedReviewAnswerPreview; questionNumber: number }) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const copy = async () => {
    try { await navigator.clipboard.writeText(answer.answerContent); setCopyState("copied"); }
    catch { setCopyState("failed"); }
  };
  const lines = answer.answerContent.split("\n");
  return <div className="review-answer-viewer min-w-0 space-y-4">
    <Card className="rounded-xl border border-slate-200 bg-background shadow-none dark:border-slate-800"><CardHeader className="mx-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[#eff4ff] px-4 py-3 dark:bg-blue-950/30"><h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-[#00288e] sm:text-xl dark:text-blue-200"><BookOpen className="size-5 text-[#00288e] dark:text-blue-200" />Question {questionNumber}</h2><Badge className="rounded bg-[#eff4ff] text-xs font-normal text-foreground dark:bg-blue-950/30">{answer.type === "CODING" ? "Coding" : "Essay"}</Badge></CardHeader><CardContent><p className="whitespace-pre-wrap break-words text-base leading-relaxed">{answer.questionContent}</p></CardContent></Card>
    {answer.type === "CODING" ? <section aria-label="Submitted source code" className="min-w-0 overflow-hidden rounded-lg bg-[#213145] text-[#eaf1ff] shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3"><div className="flex items-center gap-2"><span aria-hidden="true" className="flex gap-1.5"><span className="size-2.5 rounded-full bg-red-400" /><span className="size-2.5 rounded-full bg-slate-300" /><span className="size-2.5 rounded-full bg-emerald-300" /></span><Code2 className="size-5 text-blue-200" /><h2 className="text-lg font-bold tracking-tight text-white sm:text-xl">Answer · Source code · {answer.language ?? "Unknown language"}</h2></div><Button variant="ghost" size="sm" className="h-8 text-xs text-blue-100 hover:bg-white/10 hover:text-white" onClick={copy}>{copyState === "copied" ? <Check /> : <Copy />}{copyState === "copied" ? "Copied" : "Copy code"}</Button></div>
      <div className="flex flex-wrap items-start justify-between gap-2 px-4 py-3 text-[11px] leading-5 text-blue-100"><p className="flex items-start gap-2"><LockKeyhole className="mt-0.5 size-3.5 shrink-0" />Read-only submission viewer. Compare the source code with the rubric; code cannot be run here.</p><span className="font-mono text-slate-400">{lines.length} lines</span></div>
      <div className="max-h-[680px] max-w-full overflow-auto px-4 pb-5"><pre className="min-w-max font-mono text-[13px] leading-6">{lines.map((line, index) => <div key={index}><span aria-hidden="true" className="mr-5 inline-block w-5 select-none text-right text-slate-400">{index + 1}</span><code>{sourceLine(line || " ")}</code></div>)}</pre></div>
      <div className="border-t border-white/10 px-4 py-2 font-mono text-[10px] text-slate-400">{answer.language ?? "Source code"} · Read-only mode</div>
      {copyState === "failed" && <p role="status" className="px-4 pb-3 text-xs text-red-200">Unable to copy. Select the source code and copy it manually.</p>}
    </section> : <Card className="rounded-xl border border-slate-200 bg-background shadow-none dark:border-slate-800"><CardHeader className="mx-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[#eff4ff] px-4 py-3 dark:bg-blue-950/30"><h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-[#00288e] sm:text-xl dark:text-blue-200"><FileText className="size-5 text-[#00288e] dark:text-blue-200" />Answer</h2><Badge className="gap-1 bg-[#eff4ff] text-xs text-[#00288e] dark:bg-blue-950 dark:text-blue-200"><LockKeyhole className="size-3" />Read-only</Badge></CardHeader><CardContent><article className="whitespace-pre-wrap break-words text-sm leading-8">{answer.answerContent}</article></CardContent></Card>}
  </div>;
}
