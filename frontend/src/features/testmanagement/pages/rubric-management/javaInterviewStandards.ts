import { targetLevelLabel, type InterviewTargetLevel } from "../../utils/interview_target_levels";
import type { Criterion } from "./rubric-preview.data";

const skills = [
  ["Data consistency", 2.5],
  ["API performance", 2],
  ["Testing and diagnosis", 2],
  ["Access control", 1.5],
  ["Ownership and communication", 2],
] as const;

const anchors: Record<InterviewTargetLevel, [string, string, string, string, string]> = {
  INTERN: [
    "Recognizes duplicate payments in a simple example and explains the risk with guidance.",
    "Distinguishes client, API and database steps in a slow request.",
    "Describes an expected result and a simple failing input.",
    "Explains why one user must not see another user’s order.",
    "Identifies their task and asks for clarification when blocked.",
  ],
  FRESHER: [
    "Explains a transaction and a unique constraint using a small repeat-order example.",
    "Times a request, identifies a slow query and describes how to check the improvement.",
    "Writes or describes a Java unit test for success, failure and a boundary case.",
    "Distinguishes authentication from authorization and checks ownership of a resource.",
    "Names a personal contribution, explains a decision and describes a lesson learned.",
  ],
  JUNIOR: [
    "Implements duplicate handling for concurrent inserts and tests the conflict path.",
    "Diagnoses N+1 queries from SQL logs and verifies a bounded fix.",
    "Reproduces a defect, isolates a dependency and adds a regression test.",
    "Implements a resource permission check and tests denied access.",
    "Explains an independently delivered change and its review feedback.",
  ],
  MIDDLE: [
    "Designs a payment state transition and reconciliation after an ambiguous timeout.",
    "Compares pagination strategies under measured load and justifies an index.",
    "Tests integration failures and verifies recovery and data invariants.",
    "Explains how downstream services verify identity and enforce resource scope.",
    "Owns a feature across services and explains a trade-off and its measured impact.",
  ],
  SENIOR: [
    "Defines cross-service invariants, reconciliation, residual risks and a production recovery decision.",
    "Selects a design using latency objectives, workload data, cost and a safe rollout.",
    "Validates failure isolation at scale and defines observable rollback thresholds.",
    "Maps trust boundaries and verifies a safe migration of service identity controls.",
    "Explains an operational decision they led, alternatives and measurable consequences.",
  ],
  TEAM_LEAD: [
    "Coordinates payment recovery ownership and defines the go-live decision across teams.",
    "Prioritizes latency improvements across teams using impact, budgets and accountable owners.",
    "Assigns incident and validation responsibilities and defines release criteria.",
    "Plans a service identity rollout with audit, escalation and team ownership.",
    "Shows how delegation, mentoring and feedback changed a team outcome.",
  ],
};

const scores = ["Incorrect", "Emerging", "Partial", "Meets", "Exceeds"];
const round = (n: number) => Math.round(n * 100) / 100;

export function javaInterviewStandard(targetLevel: InterviewTargetLevel) {
  const criteria: Criterion[] = skills.map(([name, max], index) => {
    const description = anchors[targetLevel][index];
    const bands = [
      "A material error remains after clarification. Do not select this for missing evidence.",
      "Recognizes the main concept but cannot apply it to the example.",
      "Explains part of the expected behavior but misses a key condition.",
      description,
      "Meets the target and independently verifies an alternative or boundary case with evidence.",
    ];
    const thresholds = [0, 0.125, 0.375, 0.625, 0.875].map(fraction => round(fraction * max));
    return {
      id: crypto.randomUUID(), name, targetLevel, description, points: String(max),
      levels: scores.map((label, step) => ({
        label, minScore: thresholds[step],
        maxScore: step === scores.length - 1 ? max : round(thresholds[step + 1] - 0.01),
        description: bands[step],
      })),
    };
  });
  return {
    title: `Java Backend · ${targetLevelLabel(targetLevel)}`,
    description: "Use independent evidence for each skill. Leave missing evidence unscored. Do not penalize a missed stretch question.",
    criteria,
  };
}
