import { buildPublicVerifyUrl } from "@/features/coursemanagement/api/certificate.api";
import { formatCertificateDate } from "@/features/coursemanagement/components/certificate/CertificatePreviewCard";
import { CertificatePreviewDialog } from "@/features/coursemanagement/components/certificate/CertificatePreviewDialog";
import { RevokeCertificateDialog } from "@/features/coursemanagement/components/certificate/RevokeCertificateDialog";
import {
  useDownloadCertificatePdfMutation,
  useStudioCertificatesQuery,
} from "@/features/coursemanagement/hooks/useCertificates";
import { useStudioCoursesQuery } from "@/features/coursemanagement/hooks/useOnlineCourses";
import type {
  CertificateResponse,
  CertificateStatus,
} from "@/features/coursemanagement/types/certificate.types";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Skeleton } from "@/shared/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table";
import { usePermissions } from "@/shared/hooks/usePermissions";
import {
  Award,
  Ban,
  Copy,
  Download,
  Eye,
  Search,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

export default function StudioCertificatesPage() {
  const { hasPermission } = usePermissions();
  const canRevoke = hasPermission("CERTIFICATE_REVOKE");

  const [selectedCourseCode, setSelectedCourseCode] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | CertificateStatus>("ALL");
  const [search, setSearch] = useState("");
  const [previewCert, setPreviewCert] = useState<CertificateResponse | null>(null);
  const [revokeCert, setRevokeCert] = useState<CertificateResponse | null>(null);

  const { data: studioCourses = [] } = useStudioCoursesQuery();
  const {
    data: certificates = [],
    isLoading,
    isError,
  } = useStudioCertificatesQuery(
    selectedCourseCode !== "ALL" ? { courseCode: selectedCourseCode } : undefined,
  );
  const downloadMutation = useDownloadCertificatePdfMutation();

  const courseOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const course of studioCourses) {
      if (course.courseCode && !map.has(course.courseCode)) {
        map.set(course.courseCode, course.title);
      }
    }
    for (const cert of certificates) {
      if (cert.courseCode && !map.has(cert.courseCode)) {
        map.set(cert.courseCode, cert.courseTitle);
      }
    }
    return Array.from(map.entries()).map(([code, title]) => ({ code, title }));
  }, [studioCourses, certificates]);

  const filteredCertificates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return certificates.filter((cert) => {
      if (statusFilter !== "ALL" && cert.status !== statusFilter) return false;
      if (!q) return true;
      return [
        cert.certificateCode,
        cert.learnerName,
        cert.learnerEmail,
        cert.courseTitle,
        cert.courseCode,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [certificates, search, statusFilter]);

  const stats = useMemo(() => {
    const active = certificates.filter((c) => c.status === "ACTIVE").length;
    const revoked = certificates.length - active;
    return { total: certificates.length, active, revoked };
  }, [certificates]);

  const handleCopyVerifyLink = async (code: string) => {
    try {
      await navigator.clipboard.writeText(buildPublicVerifyUrl(code));
      toast.success("Verification link copied to clipboard");
    } catch {
      toast.error("Could not copy verification link.");
    }
  };

  const handleDownloadPdf = async (code: string) => {
    try {
      await downloadMutation.mutateAsync(code);
      toast.success("Certificate PDF downloaded");
    } catch {
      toast.error("Failed to download certificate PDF.");
    }
  };

  return (
    <MainLayout pathName={{ "manage-certificates": "Certificates" }}>
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 pb-12">
        <section className="flex flex-col gap-3 border-b pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              <Award className="h-7 w-7 text-primary" />
              Issued Certificates
            </h1>
            <p className="text-sm text-muted-foreground">
              Audit issued completion certificates across all online course versions and revoke
              invalid credentials when required.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge variant="secondary" className="tabular-nums">
              Total: {stats.total}
            </Badge>
            <Badge className="bg-emerald-600 text-white hover:bg-emerald-600 tabular-nums">
              Active: {stats.active}
            </Badge>
            <Badge variant="destructive" className="tabular-nums">
              Revoked: {stats.revoked}
            </Badge>
          </div>
        </section>

        <Card>
          <CardContent className="flex flex-col gap-3 pt-5 md:flex-row md:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by certificate code, learner name/email, or course..."
                className="pl-9"
              />
            </div>

            <select
              aria-label="Filter by course"
              value={selectedCourseCode}
              onChange={(e) => setSelectedCourseCode(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground"
            >
              <option value="ALL">All Courses</option>
              {courseOptions.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.title} ({opt.code})
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "ALL" | CertificateStatus)}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="REVOKED">Revoked</option>
            </select>
          </CardContent>
        </Card>

        {isLoading ? (
          <Skeleton className="h-72 rounded-xl" />
        ) : isError ? (
          <Card className="border-destructive/30">
            <CardContent className="py-10 text-center text-sm text-destructive">
              Failed to load issued certificates.
            </CardContent>
          </Card>
        ) : filteredCertificates.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-14 text-center">
              <Award className="h-10 w-10 text-muted-foreground/60" />
              <h2 className="mt-3 text-base font-semibold text-foreground">
                No certificates found
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                No issued certificates match the current filters.
              </p>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Certificate ID</TableHead>
                      <TableHead>Learner</TableHead>
                      <TableHead>Course &amp; Version</TableHead>
                      <TableHead>Issued Date</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Signature</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredCertificates.map((cert) => {
                      const isRevoked = cert.status === "REVOKED";
                      return (
                        <TableRow key={cert.id}>
                          <TableCell className="font-mono text-xs font-semibold">
                            {cert.certificateCode}
                          </TableCell>
                          <TableCell>
                            <div className="font-medium text-foreground">{cert.learnerName}</div>
                            <div className="text-xs text-muted-foreground">
                              {cert.learnerEmail}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="font-medium text-foreground">
                              {cert.courseTitle}{" "}
                              <Badge variant="outline" className="ml-1 text-[11px]">
                                v{cert.courseVersionNumber}
                              </Badge>
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {cert.courseCategory}
                            </div>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {formatCertificateDate(cert.issuedAt)}
                          </TableCell>
                          <TableCell>
                            {isRevoked ? (
                              <div className="space-y-1">
                                <Badge variant="destructive">REVOKED</Badge>
                                {cert.revokedReason ? (
                                  <p className="max-w-[180px] truncate text-[11px] text-muted-foreground">
                                    {cert.revokedReason}
                                  </p>
                                ) : null}
                              </div>
                            ) : (
                              <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">
                                ACTIVE
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell>
                            {cert.signatureValid ? (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                                <ShieldCheck className="h-3.5 w-3.5" />
                                Valid
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-destructive">
                                <ShieldAlert className="h-3.5 w-3.5" />
                                Invalid
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                title="Preview certificate"
                                aria-label={`Preview ${cert.certificateCode}`}
                                onClick={() => setPreviewCert(cert)}
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                title="Copy public verification link"
                                aria-label={`Copy verify link ${cert.certificateCode}`}
                                onClick={() => handleCopyVerifyLink(cert.certificateCode)}
                              >
                                <Copy className="h-4 w-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                title="Download PDF"
                                aria-label={`Download PDF ${cert.certificateCode}`}
                                disabled={isRevoked || downloadMutation.isPending}
                                onClick={() => handleDownloadPdf(cert.certificateCode)}
                              >
                                <Download className="h-4 w-4" />
                              </Button>
                              {!isRevoked && canRevoke ? (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  className="text-destructive hover:text-destructive"
                                  title="Revoke certificate"
                                  aria-label={`Revoke ${cert.certificateCode}`}
                                  onClick={() => setRevokeCert(cert)}
                                >
                                  <Ban className="h-4 w-4" />
                                </Button>
                              ) : null}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      <CertificatePreviewDialog
        certificate={previewCert}
        open={Boolean(previewCert)}
        onOpenChange={(open) => {
          if (!open) setPreviewCert(null);
        }}
      />

      <RevokeCertificateDialog
        certificate={revokeCert}
        open={Boolean(revokeCert)}
        onOpenChange={(open) => {
          if (!open) setRevokeCert(null);
        }}
      />
    </MainLayout>
  );
}
