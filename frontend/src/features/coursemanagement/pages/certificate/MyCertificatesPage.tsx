import { buildPublicVerifyUrl } from "@/features/coursemanagement/api/certificate.api";
import { formatCertificateDate } from "@/features/coursemanagement/components/certificate/CertificatePreviewCard";
import { CertificatePreviewDialog } from "@/features/coursemanagement/components/certificate/CertificatePreviewDialog";
import { COURSE_LEVEL_LABEL } from "@/features/coursemanagement/components/online-course/lesson-type-meta";
import {
  useDownloadCertificatePdfMutation,
  useMyCertificatesQuery,
} from "@/features/coursemanagement/hooks/useCertificates";
import type { CertificateResponse } from "@/features/coursemanagement/types/certificate.types";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Skeleton } from "@/shared/components/ui/skeleton";
import {
  Award,
  BookOpen,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Search,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

export default function MyCertificatesPage() {
  const [search, setSearch] = useState("");
  const [selectedCert, setSelectedCert] = useState<CertificateResponse | null>(null);

  const { data: certificates = [], isLoading, isError } = useMyCertificatesQuery();
  const downloadMutation = useDownloadCertificatePdfMutation();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return certificates;
    return certificates.filter((cert) =>
      [
        cert.courseTitle,
        cert.certificateCode,
        cert.courseCategory,
        cert.instructorName,
        cert.courseCode,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }, [certificates, search]);

  const activeCount = useMemo(
    () => certificates.filter((c) => c.status === "ACTIVE").length,
    [certificates],
  );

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
    <MainLayout pathName={{ certificates: "My Certificates" }}>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 pb-12">
        <section className="flex flex-col gap-3 border-b pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              <Award className="h-7 w-7 text-primary" />
              My Certificates
            </h1>
            <p className="text-sm text-muted-foreground">
              Verified completion certificates earned when reaching 100% progress in online courses.
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Badge variant="secondary" className="tabular-nums">
              {activeCount} active / {certificates.length} total
            </Badge>
          </div>
        </section>

        <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-md flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by course title, category, or certificate ID..."
              className="pl-9"
            />
          </div>
          <Button asChild variant="outline" size="sm">
            <Link to="/courses">
              <BookOpen className="h-4 w-4" />
              Explore Courses
            </Link>
          </Button>
        </section>

        {isLoading ? (
          <div className="grid gap-5 md:grid-cols-2">
            {Array.from({ length: 2 }).map((_, idx) => (
              <Skeleton key={idx} className="h-60 rounded-xl" />
            ))}
          </div>
        ) : isError ? (
          <Card className="border-destructive/30">
            <CardContent className="py-10 text-center">
              <p className="text-sm font-medium text-destructive">
                Unable to load your certificates right now.
              </p>
            </CardContent>
          </Card>
        ) : filtered.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-14 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Award className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-lg font-semibold text-foreground">
                {certificates.length === 0
                  ? "No certificates earned yet"
                  : "No matching certificates"}
              </h2>
              <p className="mt-1 max-w-md text-sm text-muted-foreground">
                {certificates.length === 0
                  ? "Complete 100% of all lessons in any enrolled online course to automatically earn a verified PDF certificate."
                  : "Try clearing or adjusting your search query."}
              </p>
              {certificates.length === 0 ? (
                <Button asChild className="mt-5">
                  <Link to="/courses">Browse Course Catalog</Link>
                </Button>
              ) : null}
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {filtered.map((cert) => {
              const isRevoked = cert.status === "REVOKED";
              return (
                <Card key={cert.id} className="flex flex-col justify-between">
                  <CardHeader className="space-y-2 pb-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline">{cert.courseCategory}</Badge>
                        <Badge variant="outline">v{cert.courseVersionNumber}</Badge>
                      </div>
                      {isRevoked ? (
                        <Badge variant="destructive" className="gap-1">
                          <ShieldAlert className="h-3 w-3" />
                          Revoked
                        </Badge>
                      ) : (
                        <Badge className="gap-1 bg-emerald-600 text-white hover:bg-emerald-600">
                          <ShieldCheck className="h-3 w-3" />
                          Verified
                        </Badge>
                      )}
                    </div>

                    <CardTitle className="text-lg leading-snug">
                      <Link
                        to={`/courses/${cert.courseId}`}
                        className="hover:text-primary hover:underline"
                      >
                        {cert.courseTitle}
                      </Link>
                    </CardTitle>
                  </CardHeader>

                  <CardContent className="space-y-2 text-sm text-muted-foreground">
                    <div className="flex items-center justify-between gap-2">
                      <span>Certificate ID</span>
                      <span className="font-mono font-semibold text-foreground">
                        {cert.certificateCode}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span>Issued Date</span>
                      <span className="text-foreground">
                        {formatCertificateDate(cert.issuedAt)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span>Instructor</span>
                      <span className="text-foreground">{cert.instructorName}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span>Level & Effort</span>
                      <span className="text-foreground">
                        {COURSE_LEVEL_LABEL[cert.courseLevel] ?? cert.courseLevel} •{" "}
                        {cert.estimatedHours}h
                      </span>
                    </div>
                    {isRevoked && cert.revokedReason ? (
                      <p className="rounded-md border border-destructive/30 bg-destructive/5 p-2 text-xs text-destructive">
                        Revoked: {cert.revokedReason}
                      </p>
                    ) : null}
                  </CardContent>

                  <CardFooter className="flex flex-wrap items-center gap-2 border-t pt-4">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedCert(cert)}
                    >
                      <Eye className="h-4 w-4" />
                      Preview
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={isRevoked || downloadMutation.isPending}
                      onClick={() => handleDownloadPdf(cert.certificateCode)}
                    >
                      <Download className="h-4 w-4" />
                      PDF
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleCopyVerifyLink(cert.certificateCode)}
                    >
                      <Copy className="h-4 w-4" />
                      Copy Link
                    </Button>
                    <Button asChild variant="ghost" size="sm" className="ml-auto">
                      <Link
                        to={`/certificates/verify/${encodeURIComponent(cert.certificateCode)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <ExternalLink className="h-4 w-4" />
                        Verify
                      </Link>
                    </Button>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <CertificatePreviewDialog
        certificate={selectedCert}
        open={Boolean(selectedCert)}
        onOpenChange={(open) => {
          if (!open) setSelectedCert(null);
        }}
      />
    </MainLayout>
  );
}
