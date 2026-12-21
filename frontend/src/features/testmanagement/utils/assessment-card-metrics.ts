export interface AssessmentCardMetrics {
  qualifyingRate: number;
  challengeCount: number;
  freeFormCount: number;
  invitedCount: number;
  assessedCount: number;
  qualifiedCount: number;
}

const demoMetrics: AssessmentCardMetrics[] = [
  { qualifyingRate: 0, challengeCount: 0, freeFormCount: 0, invitedCount: 0, assessedCount: 0, qualifiedCount: 0 },
  { qualifyingRate: 29, challengeCount: 2, freeFormCount: 1, invitedCount: 7, assessedCount: 2, qualifiedCount: 2 },
  { qualifyingRate: 97, challengeCount: 0, freeFormCount: 0, invitedCount: 38, assessedCount: 38, qualifiedCount: 37 },
  { qualifyingRate: 64, challengeCount: 1, freeFormCount: 2, invitedCount: 16, assessedCount: 12, qualifiedCount: 8 },
];

/** Temporary presentation data until participant and section statistics are available from the API. */
export function getAssessmentCardMetrics(assessmentId: string): AssessmentCardMetrics {
  let stableHash = 0;
  for (const character of assessmentId) {
    stableHash = (stableHash * 31 + character.charCodeAt(0)) >>> 0;
  }
  return demoMetrics[stableHash % demoMetrics.length];
}
