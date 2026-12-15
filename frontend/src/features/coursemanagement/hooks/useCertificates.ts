import {
  certificateApi,
  triggerBlobDownload,
} from "@/features/coursemanagement/api/certificate.api";
import type {
  RevokeCertificatePayload,
  StudioCertificateFilters,
} from "@/features/coursemanagement/types/certificate.types";
import { onlineCourseKeys } from "@/features/coursemanagement/hooks/useOnlineCourses";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export const certificateKeys = {
  all: ["online-certificates"] as const,
  me: () => ["online-certificates", "me"] as const,
  byCourse: (courseId: string) => ["online-certificates", "course", courseId] as const,
  verify: (certificateCode: string) => ["online-certificates", "verify", certificateCode] as const,
  studioList: (filters?: StudioCertificateFilters) =>
    ["online-certificates", "studio", filters ?? {}] as const,
};

export function useMyCertificatesQuery() {
  return useQuery({
    queryKey: certificateKeys.me(),
    queryFn: () => certificateApi.getMyCertificates(),
  });
}

export function useMyCourseCertificateQuery(courseId?: string, enabled = true) {
  return useQuery({
    queryKey: certificateKeys.byCourse(courseId ?? ""),
    queryFn: () => certificateApi.getMyCertificateForCourse(courseId ?? ""),
    enabled: Boolean(courseId) && enabled,
    retry: false,
  });
}

export function useClaimCertificateMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (courseId: string) => certificateApi.claimCertificate(courseId),
    onSuccess: (_cert, courseId) => {
      queryClient.invalidateQueries({ queryKey: certificateKeys.all });
      queryClient.invalidateQueries({ queryKey: certificateKeys.byCourse(courseId) });
      queryClient.invalidateQueries({ queryKey: onlineCourseKeys.all });
    },
  });
}

export function useDownloadCertificatePdfMutation() {
  return useMutation({
    mutationFn: async (certificateCode: string) => {
      const blob = await certificateApi.downloadCertificatePdf(certificateCode);
      triggerBlobDownload(blob, `certificate-${certificateCode}.pdf`);
      return blob;
    },
  });
}

export function useVerifyCertificateQuery(certificateCode?: string) {
  const normalized = certificateCode?.trim() ?? "";
  return useQuery({
    queryKey: certificateKeys.verify(normalized),
    queryFn: () => certificateApi.verifyCertificate(normalized),
    enabled: normalized.length > 0,
    retry: false,
  });
}

export function useStudioCertificatesQuery(filters?: StudioCertificateFilters) {
  return useQuery({
    queryKey: certificateKeys.studioList(filters),
    queryFn: () => certificateApi.getStudioCertificates(filters),
  });
}

export function useRevokeCertificateMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ certificateCode, reason }: RevokeCertificatePayload) =>
      certificateApi.revokeCertificate(certificateCode, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: certificateKeys.all });
      queryClient.invalidateQueries({ queryKey: onlineCourseKeys.all });
    },
  });
}
