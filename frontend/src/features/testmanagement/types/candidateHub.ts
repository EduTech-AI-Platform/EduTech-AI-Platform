import type { CandidateMemberDTO } from "@/features/testmanagement/types/candidateGroup";
import type { InviteLinkDTO } from "@/features/testmanagement/types/inviteLink";
import type { CandidateAssessmentOverviewDTO } from "@/features/testmanagement/types/candidateOverview";

export type PersonStatus = "NOT_STARTED" | "IN_PROGRESS" | "SUBMITTED";
export type PeopleSort = "RECENT" | "NAME" | "SUBMITTED" | "SCORE";

export interface CandidateAssessmentDetailDTO {
  assessment: CandidateAssessmentOverviewDTO;
  toGrade?: number | null;
  averagePercent?: number | null;
  gradesAvailable: boolean;
}

export interface CandidateLinkOverviewDTO {
  link: InviteLinkDTO;
  submitted: number;
  inProgress: number;
  toGrade?: number | null;
  averagePercent?: number | null;
  gradesAvailable: boolean;
}

export interface CandidatePersonDTO {
  linkId: string;
  linkName: string;
  member: CandidateMemberDTO;
}

export interface CandidatePeoplePageDTO {
  items: CandidatePersonDTO[];
  page: number;
  size: number;
  total: number;
  statusCounts: Record<string, number>;
  gradesAvailable: boolean;
}

export interface PeopleQuery {
  q: string;
  linkId: string;
  status: PersonStatus | "";
  sort: PeopleSort;
  needsGrading: boolean;
  page: number;
  size: number;
}
