import { createReviewAssignmentPreviewGateway } from "./peer_review_preview.api";
import type { AssignedReviewsPreviewData } from "../types/assigned_review";
import type { ReviewScoreBatch, ReviewScoringForm, ReviewScoringPreviewGateway } from "../types/review_scoring";
import { commentError, rubricError, scoreError } from "../utils/review_scoring.utils";

// Fictional data isolated from the Admin preview and from all real backend writes.
export function createAssignedReviewsPreviewGateway(): ReviewScoringPreviewGateway {
  const results = new Map<string, ReviewScoringForm>();
  const initialData = async (): Promise<AssignedReviewsPreviewData> => {
      const configuration = await createReviewAssignmentPreviewGateway().load();
      const allocation = configuration.assignments["java-oop"].find(item => item.reviewer.id === "bob")!;
      const rubric = configuration.rubrics[0].versions.find(item => item.number === allocation.versionNumber)!;
      return {
        learnerName: "Bob Brown",
        courseName: "Data Structures & Algorithms — Class K21",
        assignments: [{
          id: "demo-review-oop", code: "ASSG-EXM-01", assessmentTitle: "Java OOP Assignment — Set 1",
          authorDisplayName: "Peer A", anonymous: true, dueAt: allocation.dueAt,
          status: "ASSIGNED", reviewedAnswers: 0, rubricVersion: allocation.versionNumber,
          answers: [
            {
              id: "essay-encapsulation", type: "ESSAY",
              questionContent: "Explain encapsulation in object-oriented programming.",
              answerContent: [
                "Encapsulation groups an object's state and behavior and controls access to that state.",
                "In Java, fields are usually private. Public methods expose operations and validate changes before updating the fields.",
                "Example: a BankAccount stores its balance in a private field. A deposit(amount) method rejects non-positive amounts, while getBalance() allows callers to read the balance without changing it directly.",
                "This protects invariants and lets the internal implementation change without affecting callers. Getters and setters alone are not enough; the methods must also enforce the object's rules.",
              ].join("\n\n"),
              language: null, rubric: { versionNumber: rubric.number, criteria: rubric.criteria },
            },
            {
              id: "essay-polymorphism", type: "ESSAY",
              questionContent: "Explain polymorphism in object-oriented programming and provide an example.",
              answerContent: [
                "Polymorphism allows code to use a common type while the runtime object determines the behavior of an overridden method.",
                "For example, Circle and Rectangle can both extend Shape and implement area(). A loop over List<Shape> can call shape.area() without checking each concrete class.",
                "Shape shape = new Circle(2.0);\ndouble result = shape.area(); // Calls Circle.area() at runtime.",
                "Overriding supports runtime polymorphism. Overloading is different: Java chooses an overloaded method signature at compile time.",
                "This makes it easier to add new shapes without rewriting code that works with the Shape abstraction.",
              ].join("\n\n"),
              language: null, rubric: { versionNumber: rubric.number, criteria: rubric.criteria },
            },
            {
              id: "coding-shape", type: "CODING",
              questionContent: "Implement a Shape class and a Circle subclass with an area() method.",
              answerContent: [
                "abstract class Shape {",
                "    public abstract double area();",
                "}",
                "",
                "final class Circle extends Shape {",
                "    private final double radius;",
                "",
                "    public Circle(double radius) {",
                "        if (!Double.isFinite(radius) || radius < 0) {",
                '            throw new IllegalArgumentException("Radius must be finite and non-negative");',
                "        }",
                "        this.radius = radius;",
                "    }",
                "",
                "    public double getRadius() {",
                "        return radius;",
                "    }",
                "",
                "    @Override",
                "    public double area() {",
                "        return Math.PI * radius * radius;",
                "    }",
                "}",
                "",
                "public class Main {",
                "    public static void main(String[] args) {",
                "        Shape shape = new Circle(2.0);",
                '        System.out.printf("Area: %.2f%n", shape.area());',
                "    }",
                "}",
              ].join("\n"),
              language: "Java", rubric: { versionNumber: rubric.number, criteria: rubric.criteria },
            },
          ],
        }],
      };
  };
  // Lazy state lasts for this preview session; a reload resets all fictional results.
  let state: Promise<AssignedReviewsPreviewData> | undefined;
  const data = () => state ??= initialData();
  const getForm = async (id: string): Promise<ReviewScoringForm> => {
    const assignment = (await data()).assignments.find(item => item.id === id);
    if (!assignment) throw new Error("Assigned review not found in the demo data.");
    return structuredClone(results.get(id) ?? { assignment, results: [], submittedAt: null, canSubmit: true });
  };
  return {
    load: async () => structuredClone(await data()),
    getForm,
    submit: async (id: string, batch: ReviewScoreBatch): Promise<ReviewScoringForm> => {
      await new Promise(resolve => window.setTimeout(resolve, 450));
      const form = await getForm(id);
      const previous = results.get(id);
      if (previous) {
        const same = JSON.stringify(previous.results.map(item => ({ answerId: item.answerId, requestId: item.requestId, criteria: item.criteria }))) === JSON.stringify(batch.answers.map(item => ({ answerId: item.answerId, requestId: item.requestId, criteria: item.criteria })));
        if (same) return structuredClone(previous);
        throw new Error("This review has been submitted and is read-only.");
      }
      if (form.assignment.status === "CANCELLED" || !form.canSubmit || (form.assignment.dueAt && Date.parse(form.assignment.dueAt) <= Date.now())) throw new Error("The review has expired or submission is no longer allowed.");
      if (rubricError(form.assignment) || batch.answers.length !== form.assignment.answers.length || new Set(batch.answers.map(item => item.answerId)).size !== batch.answers.length) throw new Error("Submit all answers with valid rubrics.");
      const answerResults = form.assignment.answers.map(answer => {
        const input = batch.answers.find(item => item.answerId === answer.id);
        if (!input || input.type !== (form.assignment.type ?? "PEER") || !input.requestId || input.criteria.length !== answer.rubric.criteria.length || new Set(input.criteria.map(item => item.criterionId)).size !== input.criteria.length) throw new Error("Score every criterion for each question.");
        for (const criterion of answer.rubric.criteria) {
          const scored = input.criteria.find(item => item.criterionId === criterion.id);
          if (!scored || scoreError(String(scored.score), criterion.maxScore)) throw new Error("Invalid criterion score.");
          const feedbackError = commentError(scored.comment);
          if (feedbackError) throw new Error(feedbackError);
        }
        return { answerId: answer.id, requestId: input.requestId, criteria: input.criteria, totalScore: input.criteria.reduce((sum, item) => sum + Math.round(item.score * 100), 0) / 100 };
      });
      const saved: ReviewScoringForm = { assignment: { ...form.assignment, status: "SUBMITTED", reviewedAnswers: answerResults.length }, results: answerResults, submittedAt: new Date().toISOString(), canSubmit: false };
      results.set(id, structuredClone(saved));
      const dataset = await data();
      dataset.assignments = dataset.assignments.map(item => item.id === id ? saved.assignment : item);
      return structuredClone(saved);
    },
  };
}
let previewSession: ReviewScoringPreviewGateway | undefined;
export function getAssignedReviewsPreviewSession(): ReviewScoringPreviewGateway {
  return previewSession ??= createAssignedReviewsPreviewGateway();
}
