export type AttentionKind = "CLOSING_SOON" | "TO_GRADE" | "POSSIBLE_DUPLICATES";

export interface AttentionItemDTO {
  kind: AttentionKind;
  assessmentId: string;
  assessmentTitle: string;
  linkId?: string | null;
  linkName?: string | null;
  affectedCount: number;
  closesAt?: string | null;
}
