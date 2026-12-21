export const candidatePaths = {
  list: () => "/candidates",
  hub: (assessmentId: string) => "/candidates/" + assessmentId,
  link: (assessmentId: string, linkId: string) =>
    "/candidates/" + assessmentId + "/" + linkId,
  member: (assessmentId: string, linkId: string, memberId: string) =>
    "/candidates/" + assessmentId + "/" + linkId + "/" + memberId,
  attempt: (assessmentId: string, linkId: string, attemptId: string) =>
    "/candidates/" + assessmentId + "/" + linkId + "/attempts/" + attemptId,
  grade: (assessmentId: string, linkId: string, attemptId: string) =>
    "/candidates/" + assessmentId + "/" + linkId + "/attempts/" + attemptId + "/grade",
};
