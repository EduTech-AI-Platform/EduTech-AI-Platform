import type { InterviewResultPolicy } from "../types/exam-policy";

export const resultFields = {
  SUMMARY: "Summary", SCORE: "Overall score", DECISION: "Review status", RANK: "Rank",
  TARGET: "Target level", LEVEL: "Demonstrated level", CRITERIA: "Criteria breakdown",
  STRENGTHS: "Strengths", IMPROVEMENTS: "Areas to improve", TRANSCRIPT: "Transcript",
  REPLAY: "Recording in report", PDF: "PDF export",
};

export const deliveries = { MANUAL: "Send manually", AFTER_APPROVAL: "Send after approval", DISABLED: "Do not share" };

export function resultPreset(name: string): InterviewResultPolicy {
  const mock = name === "Mock interview";
  const audit = name === "Course audit";
  const visible = ["SUMMARY", "STRENGTHS", "IMPROVEMENTS"];
  if (!mock) visible.push("SCORE", "CRITERIA", "DECISION");
  if (audit || mock) visible.push("REPLAY");
  if (mock) visible.push("LEVEL", "TRANSCRIPT");
  return { approval: mock ? "AUTO" : "MANUAL", delivery: mock || audit ? "AFTER_APPROVAL" : "MANUAL",
    linkDays: 30, replayDays: 7, retentionDays: 21, download: false, visible };
}

export function validResultPolicy(value: unknown, replay: boolean): value is InterviewResultPolicy {
  if (!value || typeof value !== "object") return false;
  const p = value as InterviewResultPolicy;
  return Object.keys(p).length === 7 && ["AUTO", "MANUAL"].includes(p.approval) &&
    Object.hasOwn(deliveries, p.delivery) && [7, 14, 30].includes(p.linkDays) &&
    Number.isInteger(p.retentionDays) && p.retentionDays >= 1 && p.retentionDays <= 21 &&
    Number.isInteger(p.replayDays) && p.replayDays >= 1 && p.replayDays <= Math.min(7, p.retentionDays) &&
    Array.isArray(p.visible) && p.visible.every(key => typeof key === "string" && (Object.hasOwn(resultFields, key) || key === "RECOMMENDATIONS")) &&
    p.visible.length === new Set(p.visible).size && typeof p.download === "boolean" &&
    (replay || (!p.download && !p.visible.includes("REPLAY"))) &&
    (p.delivery === "DISABLED" || p.visible.some(key => key !== "PDF"));
}
