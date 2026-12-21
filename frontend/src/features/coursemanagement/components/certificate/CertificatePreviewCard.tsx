import { buildPublicVerifyUrl } from "@/features/coursemanagement/api/certificate.api";
import { COURSE_LEVEL_LABEL } from "@/features/coursemanagement/components/online-course/lesson-type-meta";
import { useDownloadCertificatePdfMutation } from "@/features/coursemanagement/hooks/useCertificates";
import type { CertificateResponse } from "@/features/coursemanagement/types/certificate.types";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

interface CertificatePreviewCardProps {
  certificate: CertificateResponse;
  showActions?: boolean;
}

export function formatCertificateDate(isoDate?: string | null): string {
  if (!isoDate) return "—";
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "2-digit",
  });
}

function VerifiedSealSvg({ isRevoked }: { isRevoked: boolean }) {
  const ringClass = isRevoked ? "text-destructive" : "text-slate-700";
  return (
    <svg
      viewBox="0 0 140 140"
      className={`h-28 w-28 sm:h-32 sm:w-32 ${ringClass}`}
      aria-hidden="true"
    >
      {/* Outer dashed ring */}
      <circle
        cx="70"
        cy="70"
        r="64"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeDasharray="2.5 2.5"
        opacity="0.7"
      />
      {/* Solid outer border */}
      <circle
        cx="70"
        cy="70"
        r="59"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
      />
      {/* Inner ring */}
      <circle
        cx="70"
        cy="70"
        r="40"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
        opacity="0.85"
      />

      <text
        x="70"
        y="75"
        textAnchor="middle"
        fill="currentColor"
        fontSize="15"
        fontWeight="700"
        letterSpacing="0.5"
      >
        EduTech
      </text>
    </svg>
  );
}

export function CertificatePreviewCard({
  certificate,
  showActions = true,
}: CertificatePreviewCardProps) {
  const [copied, setCopied] = useState(false);
  const downloadMutation = useDownloadCertificatePdfMutation();

  const isRevoked = certificate.status === "REVOKED";
  const isVerified = !isRevoked && certificate.signatureValid;
  const verifyHref = `/certificates/verify/${encodeURIComponent(certificate.certificateCode)}`;
  const verifyUrl = buildPublicVerifyUrl(certificate.certificateCode);
  const levelLabel = COURSE_LEVEL_LABEL[certificate.courseLevel] ?? certificate.courseLevel;

  const handleCopyVerifyLink = async () => {
    try {
      await navigator.clipboard.writeText(verifyUrl);
      setCopied(true);
      toast.success("Verification link copied to clipboard");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy verification link.");
    }
  };

  const handleDownloadPdf = async () => {
    try {
      await downloadMutation.mutateAsync(certificate.certificateCode);
      toast.success("Certificate PDF downloaded");
    } catch {
      toast.error("Failed to download certificate PDF.");
    }
  };

  return (
    <div className="space-y-4">
      {/* Classic Coursera-inspired A4 landscape certificate sheet */}
      <div className="overflow-hidden rounded-sm border-8 border-slate-300 bg-white p-2 shadow-sm">
        <div className="relative border border-slate-500/80 bg-white">
          {/* Classic corner square ornaments */}
          <span className="pointer-events-none absolute top-0 left-0 h-3 w-3 border-r border-b border-slate-500/80" />
          <span className="pointer-events-none absolute top-0 right-0 h-3 w-3 border-b border-l border-slate-500/80" />
          <span className="pointer-events-none absolute bottom-0 left-0 h-3 w-3 border-t border-r border-slate-500/80" />
          <span className="pointer-events-none absolute right-0 bottom-0 h-3 w-3 border-t border-l border-slate-500/80" />

          <div className="grid min-h-[430px] grid-cols-1 sm:grid-cols-[1fr_240px] md:grid-cols-[1fr_260px]">
            {/* LEFT COLUMN: Institution Wordmark, Learner & Course Info, Instructor Signature */}
            <div className="flex flex-col justify-between px-7 py-8 sm:px-10 sm:py-9">
              <div className="space-y-5">
                <div>
                  <p className="font-serif text-4xl font-bold leading-none tracking-tight text-slate-900">
                    EduTech
                  </p>
                  <p className="mt-1 text-[11px] font-medium uppercase tracking-[0.38em] text-slate-500">
                    LEARNING ACADEMY
                  </p>
                </div>

                <div className="space-y-2.5 pt-2">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                    {formatCertificateDate(certificate.issuedAt)}
                  </p>

                  <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                    {certificate.learnerName}
                  </h2>

                  <p className="text-xs text-slate-600">
                    has successfully completed
                  </p>

                  <h3 className="text-lg font-bold leading-snug text-slate-900 sm:text-xl">
                    {certificate.courseTitle}{" "}
                    <span className="text-sm font-medium text-slate-500">
                      (v{certificate.courseVersionNumber})
                    </span>
                  </h3>

                  <p className="max-w-md text-xs leading-relaxed text-slate-600">
                    an online non-credit course in{" "}
                    <span className="font-medium text-slate-800">
                      {certificate.courseCategory}
                    </span>{" "}
                    ({levelLabel} · {certificate.estimatedHours} learning hour(s)) offered
                    through EduTech Learning Academy
                  </p>
                </div>

                {isRevoked ? (
                  <div className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                    <p className="font-semibold">
                      REVOKED ON {formatCertificateDate(certificate.revokedAt).toUpperCase()}
                    </p>
                    {certificate.revokedReason ? (
                      <p className="mt-0.5">Reason: {certificate.revokedReason}</p>
                    ) : null}
                  </div>
                ) : null}
              </div>

              {/* Bottom-left Instructor Signature */}
              <div className="mt-8 pt-4">
                <p className="font-serif text-2xl italic tracking-wide text-slate-700">
                  {certificate.instructorName}
                </p>
                <div className="mt-1 w-48 border-t border-slate-400 pt-1.5">
                  <p className="text-xs font-semibold text-slate-800">
                    {certificate.instructorName}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {certificate.instructorTitle}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {certificate.courseCategory}
                  </p>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: Hanging Vertical Ribbon Banner + Bottom QR Verification */}
            <div className="flex flex-col items-center justify-between px-5 pb-6 sm:pr-8 sm:pl-2">
              <div className="relative flex w-48 flex-col items-center">
                <div
                  className={`flex w-full flex-col items-center border-x px-4 pt-7 pb-10 ${
                    isRevoked
                      ? "border-destructive/30 bg-destructive/5"
                      : "border-slate-300 bg-slate-100/90"
                  }`}
                  style={{
                    clipPath: "polygon(0 0, 100% 0, 100% 86%, 50% 100%, 0 86%)",
                  }}
                >
                  <div className="text-center">
                    <p
                      className={`text-xs font-semibold uppercase tracking-[0.22em] ${
                        isRevoked ? "text-destructive" : "text-slate-600"
                      }`}
                    >
                      {isRevoked ? "REVOKED" : "VERIFIED"}
                    </p>
                    <p
                      className={`mt-0.5 text-xs font-semibold uppercase tracking-[0.22em] ${
                        isRevoked ? "text-destructive" : "text-slate-600"
                      }`}
                    >
                      CERTIFICATE
                    </p>
                  </div>

                  <div
                    className={`mt-5 w-full py-1.5 text-center text-[10px] font-semibold uppercase tracking-[0.18em] text-white ${
                      isRevoked ? "bg-destructive" : "bg-slate-800"
                    }`}
                  >
                    {isRevoked ? "STATUS: REVOKED" : "100% COMPLETED"}
                  </div>

                  <div className="mt-6 mb-4 flex items-center justify-center">
                    <VerifiedSealSvg isRevoked={isRevoked} />
                  </div>
                </div>
              </div>

              {/* Bottom-right Scannable & Clickable QR Verification Block */}
              <div className="mt-4 flex w-full items-center justify-end gap-3">
                <div className="space-y-0.5 text-right">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-800">
                    Scan QR to Verify
                  </p>
                  <p className="font-mono text-[10px] font-semibold text-slate-700">
                    {certificate.certificateCode}
                  </p>
                  <p className="max-w-[130px] text-[9px] leading-snug text-slate-500">
                    Scan or click the QR code to verify authenticity directly on EduTech.
                  </p>
                </div>

                <Link
                  to={verifyHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={`Verify ${certificate.certificateCode}`}
                  aria-label={`QR verification link for ${certificate.certificateCode}`}
                  className="shrink-0 rounded border border-slate-300 bg-white p-1.5 transition-colors hover:border-slate-500"
                >
                  <QRCodeSVG
                    value={verifyUrl}
                    size={72}
                    level="M"
                    fgColor="#1e293b"
                    bgColor="#ffffff"
                  />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Status + Action Bar */}
      {showActions ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            {isRevoked ? (
              <Badge variant="destructive" className="gap-1">
                <ShieldAlert className="h-3.5 w-3.5" />
                Revoked
              </Badge>
            ) : isVerified ? (
              <Badge className="gap-1 bg-emerald-600 text-white hover:bg-emerald-600">
                <ShieldCheck className="h-3.5 w-3.5" />
                HMAC Signature Verified
              </Badge>
            ) : (
              <Badge variant="destructive" className="gap-1">
                <ShieldAlert className="h-3.5 w-3.5" />
                Invalid Signature
              </Badge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopyVerifyLink}
            >
              {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
              {copied ? "Copied" : "Copy Verify Link"}
            </Button>

            <Button asChild variant="outline" size="sm">
              <Link to={verifyHref} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-4 w-4" />
                Verify Page
              </Link>
            </Button>

            <Button
              type="button"
              size="sm"
              disabled={isRevoked || downloadMutation.isPending}
              onClick={handleDownloadPdf}
            >
              <Download className="h-4 w-4" />
              {downloadMutation.isPending ? "Downloading..." : "Download PDF"}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
