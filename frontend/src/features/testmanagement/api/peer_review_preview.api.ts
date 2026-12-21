import { latestReviewRounds } from "../utils/review_display.utils";
import type {
  ReviewAllocationInput, ReviewAllocationPreview, ReviewAllocationResult,
  ReviewAssignmentOptions, ReviewAssignmentPreviewGateway,
} from "@/features/testmanagement/types/peer_review";

// Explicitly local-only. No HTTP requests, credentials, or writes to grading-service.
export function createReviewAssignmentPreviewGateway(initialProgress: Record<string, number> = {}): ReviewAssignmentPreviewGateway {
  const learners = [
    { id: "alice", name: "Alice Smith", email: "alice.student@example.com", hasSubmission: true },
    { id: "bob", name: "Bob Brown", email: "bob.dev@example.com", hasSubmission: true },
    { id: "charlie", name: "Charlie", email: "charlie.student@example.com", hasSubmission: false },
  ];
  const options: ReviewAssignmentOptions = {
    assessments: [
      { id: "java-oop", title: "Java OOP Assignment", rubricId: "java-rubric", rubricVersionNumber: 1, learners },
      { id: "java-practice", title: "Java Practice Assignment", rubricId: "java-rubric", rubricVersionNumber: 2, learners },
    ],
    rubrics: [{ id: "java-rubric", name: "Essay & Coding Rubric", versions: [
      { number: 1, criteria: [
        { id: "accuracy", name: "Accuracy", description: "Evaluate algorithm correctness, edge-case handling and compliance with the requirements.", maxScore: 5 },
        { id: "reasoning", name: "Reasoning & Problem Solving", description: "Evaluate clear structure, organization of methods and variables, and sound algorithmic reasoning.", maxScore: 3 },
        { id: "presentation", name: "Presentation", description: "Use clear explanations, readable code, consistent indentation and helpful comments.", maxScore: 2 },
      ] },
      { number: 2, criteria: [
        { id: "accuracy-v2", name: "Accuracy", description: "Meet the requirements and handle all relevant edge cases.", maxScore: 4 },
        { id: "reasoning-v2", name: "Reasoning & Problem Solving", description: "Explain design choices and justify the problem-solving approach convincingly.", maxScore: 4 },
        { id: "presentation-v2", name: "Presentation", description: "Present clear, consistent content that is easy to follow.", maxScore: 2 },
      ] },
    ] }],
    assignments: {},
  };
  const allocateRows = (input: ReviewAllocationInput, roundNumber = 1, configurationVersion = 0): ReviewAllocationPreview[] => {
    const assessment = options.assessments.find(item => item.id === input.assessmentId)!;
    const rubric = options.rubrics.find(item => item.id === input.rubricId)!;
    const submitted = assessment.learners.filter(item => item.hasSubmission).sort((a, b) => a.id.localeCompare(b.id));
    const type = input.type ?? "PEER";
    return submitted.map((author, index) => ({
      type, anonymous: type === "PEER" && (input.anonymous ?? false), configurationVersion, roundNumber,
      assignmentId: `${input.assessmentId}-${type.toLowerCase()}-${author.id}${roundNumber === 1 ? "" : `-round-${roundNumber}`}`,
      assessmentId: input.assessmentId, managementVersion: 0,
      reviewedAnswers: roundNumber > 1 ? 0 : initialProgress[`${input.assessmentId}-${type.toLowerCase()}-${author.id}`] ?? 0,
      reviewer: type === "SELF" ? author : type === "INSTRUCTOR" ? { id: "instructor", name: "Instructor", email: "teacher@example.com", hasSubmission: true } : submitted[(index + 1) % submitted.length], author, answerCount: 3,
      rubricId: input.rubricId, rubricName: rubric.name, versionNumber: input.versionNumber,
      opensAt: input.opensAt ?? null, dueAt: input.dueAt, status: roundNumber > 1 ? "ASSIGNED" : (initialProgress[`${input.assessmentId}-${type.toLowerCase()}-${author.id}`] ?? 0) >= 3 ? "SUBMITTED" : (initialProgress[`${input.assessmentId}-${type.toLowerCase()}-${author.id}`] ?? 0) > 0 ? "PARTIALLY_SUBMITTED" : "ASSIGNED",
    }));
  };
  const deadline = new Date();
  deadline.setDate(deadline.getDate() + 7);
  deadline.setHours(23, 59, 0, 0);
  options.assignments["java-oop"] = allocateRows({ assessmentId: "java-oop", rubricId: "java-rubric", versionNumber: 1, dueAt: deadline.toISOString() });
  const replace = (row: ReviewAllocationPreview) => {
    options.assignments[row.assessmentId] = options.assignments[row.assessmentId].map(item => item.assignmentId === row.assignmentId ? row : item);
    return structuredClone(row);
  };
  const wait = () => new Promise(resolve => window.setTimeout(resolve, 350));
  return {
    load: async () => structuredClone(options),
    updateDeadline: async input => {
      await wait();
      const members = latestReviewRounds(options.assignments[input.assessmentId] ?? []).filter(row => row.type === input.type);
      if (!members.length) throw new Error("No review request exists for the selected assessment and type.");
      if (members.some(row => row.status === "CANCELLED")) throw new Error("The request is cancelled; its deadline cannot be changed.");
      const editable = members.filter(row => row.status !== "SUBMITTED");
      if (!editable.length) throw new Error("All assignments are complete; their deadlines cannot be changed.");
      if (input.dueAt && (!Number.isFinite(Date.parse(input.dueAt)) || Date.parse(input.dueAt) <= Date.now())) throw new Error("The deadline must be in the future.");
      if (input.opensAt && !Number.isFinite(Date.parse(input.opensAt))) throw new Error("Enter a valid opening date.");
      if (input.dueAt && editable.some(row => {
        const opening = input.opensAt === undefined ? row.opensAt : input.opensAt;
        return opening && Date.parse(input.dueAt!) <= Date.parse(opening);
      })) throw new Error("End date must be after the opening date.");
      if (!Number.isInteger(input.expectedVersion) || input.expectedVersion < 0) throw new Error("Invalid request version.");
      const currentVersion = members[0].configurationVersion;
      if (input.expectedVersion <= currentVersion && editable.every(row => row.dueAt === input.dueAt && (input.opensAt === undefined || (row.opensAt ?? null) === input.opensAt))) return structuredClone(members);
      if (members.some(row => row.configurationVersion !== input.expectedVersion)) throw new Error("The review request has changed. Reload before editing.");
      return members.map(row => replace({ ...row,
        configurationVersion: currentVersion + 1,
        opensAt: row.status === "SUBMITTED" || input.opensAt === undefined ? row.opensAt : input.opensAt,
        dueAt: row.status === "SUBMITTED" ? row.dueAt : input.dueAt,
        managementVersion: row.status !== "SUBMITTED" && (row.dueAt !== input.dueAt || (input.opensAt !== undefined && (row.opensAt ?? null) !== input.opensAt)) ? row.managementVersion + 1 : row.managementVersion,
      }));
    },
    cancel: async (assessmentId, type, expectedVersion) => {
      await wait();
      const members = latestReviewRounds(options.assignments[assessmentId] ?? []).filter(item => item.type === type);
      if (!members.length) throw new Error("No review request exists for the selected assessment and type.");
      if (members.every(item => item.status === "CANCELLED")) return structuredClone(members);
      if (members.some(item => item.configurationVersion !== expectedVersion)) throw new Error("The review request has changed. Reload before cancelling.");
      return members.map(member => replace({ ...member, status: "CANCELLED", managementVersion: member.managementVersion + 1, configurationVersion: member.configurationVersion + 1 }));
    },
    allocate: async (input): Promise<ReviewAllocationResult> => {
      await new Promise(resolve => window.setTimeout(resolve, 450));
      if ((input.type === "SELF" || input.type === "INSTRUCTOR") && input.anonymous) throw new Error("Anonymity is not used for SELF reviews.");
      const assessment = options.assessments.find(item => item.id === input.assessmentId);
      const rubric = options.rubrics.find(item => item.id === input.rubricId);
      if (!assessment || !rubric?.versions.some(version => version.number === input.versionNumber)) {
        throw new Error("Assessment or rubric version not found. Please select again.");
      }
      if (assessment.learners.filter(item => item.hasSubmission).length < ((input.type ?? "PEER") === "PEER" ? 2 : 1)) {
        throw new Error("At least two students with eligible submissions are required for peer allocation.");
      }
      if (input.dueAt && new Date(input.dueAt).getTime() <= Date.now()) {
        throw new Error("The deadline must be in the future.");
      }
      const all = options.assignments[input.assessmentId] ?? [];
      const type = input.type ?? "PEER";
      const previous = latestReviewRounds(all).filter(item => item.type === type);
      const existing = previous.every(item => item.status === "CANCELLED") ? [] : previous;
      if (existing.some(item => item.rubricId !== input.rubricId || item.versionNumber !== input.versionNumber || !!item.anonymous !== (input.anonymous ?? false))) {
        throw new Error("Existing assignments use a different rubric version. Their assignments and snapshots are retained.");
      }
      const assignments = existing.length ? existing : allocateRows(input,
        previous.length ? (previous[0].roundNumber ?? 1) + 1 : 1,
        previous.length ? previous[0].configurationVersion + 1 : 0);
      options.assignments[input.assessmentId] = existing.length ? all : [...all, ...assignments];
      return structuredClone({
        type,
        assessmentId: input.assessmentId, createdCount: existing.length ? 0 : assignments.length,
        reusedCount: existing.length, assignments: options.assignments[input.assessmentId],
        excludedLearners: assessment.learners.filter(item => !item.hasSubmission),
      });
    },
  };
}
