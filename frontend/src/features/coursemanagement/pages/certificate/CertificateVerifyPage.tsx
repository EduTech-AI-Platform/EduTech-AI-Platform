import { formatCertificateDate } from "@/features/coursemanagement/components/certificate/CertificatePreviewCard";
import { COURSE_LEVEL_LABEL } from "@/features/coursemanagement/components/online-course/lesson-type-meta";
import { useVerifyCertificateQuery } from "@/features/coursemanagement/hooks/useCertificates";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Skeleton } from "@/shared/components/ui/skeleton";
import {
  Award,
  BookOpen,
  Calendar,
  Clock,
  GraduationCap,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  User,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

export default function CertificateVerifyPage() {
  const { certificateCode: paramCode } = useParams<{ certificateCode?: string }>();
  const navigate = useNavigate();
  const [inputCode, setInputCode] = useState(paramCode ?? "");

  useEffect(() => {
    setInputCode(paramCode ?? "");
  }, [paramCode]);

  const activeCode = (paramCode ?? "").trim();
  const { data: verification, isLoading, isError } = useVerifyCertificateQuery(activeCode);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = inputCode.trim();
    if (!trimmed) return;
    navigate(`/certificates/verify/${encodeURIComponent(trimmed)}`);
  };

  return (
    <div className="min-h-screen bg-muted/30 px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        <header className="flex flex-col items-center gap-2 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Award className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Certificate Verification
          </h1>
          <p className="max-w-xl text-sm text-muted-foreground">
            Verify the authenticity and HMAC digital signature of any issued online course
            completion certificate. No login required.
          </p>
        </header>

        <Card>
          <CardContent className="pt-6">
            <form onSubmit={handleSubmit} className="flex flex-col gap-2.5 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={inputCode}
                  onChange={(e) => setInputCode(e.target.value)}
                  placeholder="Enter certificate code (e.g. FAMS-2026-XXXXXXXX)"
                  className="pl-9 font-mono"
                  aria-label="Certificate code"
                />
              </div>
              <Button type="submit" disabled={!inputCode.trim()}>
                Verify Certificate
              </Button>
            </form>
          </CardContent>
        </Card>

        {!activeCode ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              Enter a certificate ID above to check its verification status.
            </CardContent>
          </Card>
        ) : isLoading ? (
          <Card>
            <CardContent className="space-y-4 py-8">
              <Skeleton className="h-10 w-64" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-20 w-full" />
            </CardContent>
          </Card>
        ) : isError || !verification ? (
          <Card className="border-destructive/40">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-destructive">
                <ShieldX className="h-5 w-5" />
                Certificate Not Found
              </CardTitle>
              <CardDescription>
                No certificate matched code{" "}
                <span className="font-mono font-semibold text-foreground">{activeCode}</span>.
                Please double-check the code and try again.
              </CardDescription>
            </CardHeader>
          </Card>
        ) : (
          <Card
            className={
              verification.valid
                ? "border-emerald-500/40"
                : "border-destructive/40"
            }
          >
            <CardHeader className="space-y-3 border-b pb-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {verification.valid ? (
                  <div className="flex items-center gap-2 text-emerald-700">
                    <ShieldCheck className="h-6 w-6" />
                    <div>
                      <CardTitle className="text-lg text-emerald-800">
                        Authentic &amp; Verified Certificate
                      </CardTitle>
                      <CardDescription>
                        HMAC-SHA256 digital signature verified against immutable course records.
                      </CardDescription>
                    </div>
                  </div>
                ) : verification.status === "REVOKED" ? (
                  <div className="flex items-center gap-2 text-destructive">
                    <ShieldAlert className="h-6 w-6" />
                    <div>
                      <CardTitle className="text-lg text-destructive">
                        Certificate Revoked
                      </CardTitle>
                      <CardDescription>
                        This certificate was revoked on{" "}
                        {formatCertificateDate(verification.revokedAt)}.
                      </CardDescription>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-destructive">
                    <ShieldX className="h-6 w-6" />
                    <div>
                      <CardTitle className="text-lg text-destructive">
                        Invalid Digital Signature
                      </CardTitle>
                      <CardDescription>
                        The cryptographic signature for this certificate could not be verified.
                      </CardDescription>
                    </div>
                  </div>
                )}

                <Badge
                  variant={verification.valid ? "default" : "destructive"}
                  className={
                    verification.valid
                      ? "bg-emerald-600 text-white hover:bg-emerald-600"
                      : undefined
                  }
                >
                  {verification.status}
                </Badge>
              </div>

              {verification.status === "REVOKED" && verification.revokedReason ? (
                <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                  <span className="font-semibold">Revocation reason: </span>
                  {verification.revokedReason}
                </div>
              ) : null}
            </CardHeader>

            <CardContent className="grid gap-4 pt-6 sm:grid-cols-2">
              <div className="space-y-1 rounded-lg border bg-muted/20 p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  <User className="h-3.5 w-3.5" />
                  Recipient
                </p>
                <p className="text-base font-semibold text-foreground">
                  {verification.learnerName}
                </p>
              </div>

              <div className="space-y-1 rounded-lg border bg-muted/20 p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  <Award className="h-3.5 w-3.5" />
                  Certificate Code
                </p>
                <p className="font-mono text-base font-semibold text-foreground">
                  {verification.certificateCode}
                </p>
              </div>

              <div className="space-y-1 rounded-lg border bg-muted/20 p-3.5 sm:col-span-2">
                <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  <BookOpen className="h-3.5 w-3.5" />
                  Completed Course
                </p>
                <p className="text-base font-semibold text-foreground">
                  {verification.courseTitle}{" "}
                  <span className="text-sm font-normal text-muted-foreground">
                    (v{verification.courseVersionNumber})
                  </span>
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Badge variant="outline">{verification.courseCategory}</Badge>
                  <Badge variant="outline">
                    {COURSE_LEVEL_LABEL[verification.courseLevel] ?? verification.courseLevel}
                  </Badge>
                  <Badge variant="outline" className="font-mono">
                    {verification.courseCode}
                  </Badge>
                </div>
              </div>

              <div className="space-y-1 rounded-lg border bg-muted/20 p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  <GraduationCap className="h-3.5 w-3.5" />
                  Instructor
                </p>
                <p className="text-sm font-medium text-foreground">
                  {verification.instructorName}
                </p>
              </div>

              <div className="space-y-1 rounded-lg border bg-muted/20 p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  <Calendar className="h-3.5 w-3.5" />
                  Date Issued &amp; Effort
                </p>
                <p className="text-sm font-medium text-foreground">
                  {formatCertificateDate(verification.issuedAt)}
                </p>
                <p className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Clock className="h-3 w-3" />
                  {verification.estimatedHours} learning hour(s)
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="text-center">
          <Button asChild variant="ghost" size="sm">
            <Link to="/courses">Explore Online Courses</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
