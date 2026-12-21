import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { getApiErrorMessage } from "@/shared/utils/api-error.utils";
import { twoFactorApi } from "@/shared/auth/api/auth.api";
import type { TwoFactorSetupResponse, TwoFactorStatusResponse } from "@/shared/auth/types/auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Modal } from "@/shared/components/ui/modal";
import { OtpInput } from "@/shared/components/ui/otp-input";
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  QrCode,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";

export const TwoFactorSettings: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const [status, setStatus] = useState<TwoFactorStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);

  // Setup modal state
  const [setupModalOpen, setSetupModalOpen] = useState(false);
  const [setupData, setSetupData] = useState<TwoFactorSetupResponse | null>(null);
  const [setupCode, setSetupCode] = useState("");
  const [setupLoading, setSetupLoading] = useState(false);
  const [setupError, setSetupError] = useState("");
  const [secretCopied, setSecretCopied] = useState(false);

  // Backup codes modal state
  const [backupCodesModalOpen, setBackupCodesModalOpen] = useState(false);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [codesCopied, setCodesCopied] = useState(false);

  // Disable modal state
  const [disableModalOpen, setDisableModalOpen] = useState(false);
  const [disableCode, setDisableCode] = useState("");
  const [disableLoading, setDisableLoading] = useState(false);
  const [disableError, setDisableError] = useState("");

  // Regenerate codes modal state
  const [regenModalOpen, setRegenModalOpen] = useState(false);
  const [regenCode, setRegenCode] = useState("");
  const [regenLoading, setRegenLoading] = useState(false);
  const [regenError, setRegenError] = useState("");

  const loadStatus = async () => {
    try {
      setLoading(true);
      const res = await twoFactorApi.getStatus();
      setStatus(res);
    } catch (err: unknown) {
      console.error("Failed to load 2FA status:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStatus();
  }, []);

  // Handle start setup
  const handleStartSetup = async () => {
    try {
      setSetupLoading(true);
      setSetupError("");
      setSetupCode("");
      const res = await twoFactorApi.setup();
      setSetupData(res);
      setSetupModalOpen(true);
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Failed to initialize 2FA setup"));
    } finally {
      setSetupLoading(false);
    }
  };

  // Handle verify and enable 2FA
  const handleEnable2FA = async (codeToVerify?: string) => {
    const code = (codeToVerify || setupCode).trim();
    if (code.length !== 6) {
      setSetupError("Please enter all 6 digits");
      return;
    }

    try {
      setSetupLoading(true);
      setSetupError("");
      const codes = await twoFactorApi.enable(code);
      setSetupModalOpen(false);
      setBackupCodes(codes);
      setBackupCodesModalOpen(true);
      toast.success("Two-Factor Authentication enabled successfully!");
      loadStatus();
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, "Invalid verification code. Please try again.");
      setSetupError(msg);
      setSetupCode("");
    } finally {
      setSetupLoading(false);
    }
  };

  // Handle disable 2FA
  const handleDisable2FA = async () => {
    if (!disableCode.trim()) {
      setDisableError("Please enter your verification code");
      return;
    }

    try {
      setDisableLoading(true);
      setDisableError("");
      await twoFactorApi.disable(disableCode.trim());
      setDisableModalOpen(false);
      setDisableCode("");
      toast.success("Two-Factor Authentication disabled");
      loadStatus();
    } catch (err: unknown) {
      setDisableError(getApiErrorMessage(err, "Invalid code. Could not disable 2FA."));
    } finally {
      setDisableLoading(false);
    }
  };

  // Handle regenerate backup codes
  const handleRegenerateCodes = async () => {
    if (!regenCode.trim()) {
      setRegenError("Please enter your verification code");
      return;
    }

    try {
      setRegenLoading(true);
      setRegenError("");
      const codes = await twoFactorApi.regenerateBackupCodes(regenCode.trim());
      setRegenModalOpen(false);
      setRegenCode("");
      setBackupCodes(codes);
      setBackupCodesModalOpen(true);
      toast.success("New backup codes generated!");
      loadStatus();
    } catch (err: unknown) {
      setRegenError(getApiErrorMessage(err, "Invalid verification code."));
    } finally {
      setRegenLoading(false);
    }
  };

  const copySecret = () => {
    if (!setupData?.secret) return;
    navigator.clipboard.writeText(setupData.secret);
    setSecretCopied(true);
    toast.info("Secret key copied to clipboard");
    setTimeout(() => setSecretCopied(false), 2000);
  };

  const copyAllBackupCodes = () => {
    if (!backupCodes.length) return;
    navigator.clipboard.writeText(backupCodes.join("\n"));
    setCodesCopied(true);
    toast.success("All backup codes copied to clipboard");
    setTimeout(() => setCodesCopied(false), 2000);
  };

  const downloadBackupCodes = () => {
    if (!backupCodes.length) return;
    const content = `TWO-FACTOR AUTHENTICATION BACKUP CODES\nGenerated: ${new Date().toLocaleString()}\n\nKeep these codes in a safe place. Each code can be used once.\n\n${backupCodes.map((c, i) => `${i + 1}. ${c}`).join("\n")}\n`;
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `backup-codes-${new Date().toISOString().slice(0, 10)}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      {compact ? (
        <Card className="gap-3 py-3.5 shadow-xs">
          <CardContent className="px-4">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg border ${
                    status?.enabled
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                      : "bg-muted/60 text-muted-foreground"
                  }`}
                >
                  {status?.enabled ? (
                    <ShieldCheck className="size-4" />
                  ) : (
                    <Shield className="size-4" />
                  )}
                </div>
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold leading-none text-foreground">
                      Two-Factor Authentication (2FA)
                    </h3>
                    {loading ? (
                      <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                        Loading...
                      </Badge>
                    ) : status?.enabled ? (
                      <Badge
                        variant="default"
                        className="bg-emerald-600 hover:bg-emerald-700 px-1.5 py-0 text-[10px] flex items-center gap-1"
                      >
                        <ShieldCheck className="size-3" /> Enabled
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="px-1.5 py-0 text-[10px] flex items-center gap-1">
                        <ShieldAlert className="size-3 text-muted-foreground" /> Disabled
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {loading ? (
                      "Checking 2FA status..."
                    ) : status?.enabled ? (
                      <>
                        Secured via authenticator app •{" "}
                        <span className="font-semibold text-foreground">
                          {status.remainingBackupCodes}
                        </span>{" "}
                        backup recovery codes remaining.
                      </>
                    ) : (
                      "Require an authenticator code (Google Authenticator, Authy) when signing in."
                    )}
                  </p>
                </div>
              </div>

              {!loading && (
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {status?.enabled ? (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setRegenError("");
                          setRegenCode("");
                          setRegenModalOpen(true);
                        }}
                        className="h-8 text-xs"
                      >
                        <RefreshCw className="mr-1.5 size-3.5" /> Backup Codes
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={() => {
                          setDisableError("");
                          setDisableCode("");
                          setDisableModalOpen(true);
                        }}
                        className="h-8 text-xs"
                      >
                        <ShieldAlert className="mr-1.5 size-3.5" /> Disable 2FA
                      </Button>
                    </>
                  ) : (
                    <Button
                      type="button"
                      onClick={handleStartSetup}
                      disabled={setupLoading}
                      className="h-8 text-xs"
                      size="sm"
                    >
                      <ShieldCheck className="mr-1.5 size-3.5" />
                      {setupLoading ? "Initializing..." : "Enable 2FA"}
                    </Button>
                  )}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <CardTitle className="text-base">Two-Factor Authentication (2FA)</CardTitle>
                {loading ? (
                  <Badge variant="outline" className="text-xs">Loading...</Badge>
                ) : status?.enabled ? (
                  <Badge variant="default" className="bg-emerald-600 hover:bg-emerald-700 text-xs flex items-center gap-1">
                    <ShieldCheck className="h-3 w-3" /> Enabled
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="text-xs flex items-center gap-1">
                    <ShieldAlert className="h-3 w-3 text-muted-foreground" /> Disabled
                  </Badge>
                )}
              </div>
              <CardDescription>
                Protect your account by requiring an authenticator code (Google Authenticator, Authy) upon sign in.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="py-4 text-center text-sm text-muted-foreground">Checking 2FA status...</div>
            ) : status?.enabled ? (
              <div className="space-y-4">
                <div className="rounded-lg border bg-emerald-500/5 p-4 flex items-start gap-3">
                  <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-foreground">Your account is secured with Two-Factor Authentication</p>
                    <p className="text-xs text-muted-foreground">
                      You have <span className="font-semibold text-foreground">{status.remainingBackupCodes}</span> backup recovery codes remaining.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setRegenError("");
                      setRegenCode("");
                      setRegenModalOpen(true);
                    }}
                    className="text-xs"
                  >
                    <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Regenerate Backup Codes
                  </Button>

                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => {
                      setDisableError("");
                      setDisableCode("");
                      setDisableModalOpen(true);
                    }}
                    className="text-xs"
                  >
                    <ShieldAlert className="mr-1.5 h-3.5 w-3.5" /> Disable 2FA
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-lg border bg-muted/40 p-4 flex items-start gap-3">
                  <Shield className="h-5 w-5 text-muted-foreground shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-foreground">Two-factor authentication is not yet enabled</p>
                    <p className="text-xs text-muted-foreground">
                      Adding a second layer of defense significantly increases your account security against unauthorized access.
                    </p>
                  </div>
                </div>

                <Button
                  onClick={handleStartSetup}
                  disabled={setupLoading}
                  className="text-xs"
                  size="sm"
                >
                  <ShieldCheck className="mr-1.5 h-4 w-4" />
                  {setupLoading ? "Initializing..." : "Enable Two-Factor Authentication"}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Setup 2FA Modal */}
      <Modal
        open={setupModalOpen}
        onClose={() => setSetupModalOpen(false)}
        title="Set up Two-Factor Authentication"
        size="md"
      >
        <div className="p-6 space-y-6">
          {setupData && (
            <>
              {/* Step 1: Scan QR */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">1</span>
                  <span>Scan this QR code with your authenticator app</span>
                </div>
                <div className="flex flex-col sm:flex-row items-center gap-5 p-4 rounded-xl border bg-muted/30">
                  {setupData.qrCodeImage ? (
                    <img
                      src={setupData.qrCodeImage}
                      alt="2FA QR Code"
                      className="h-44 w-44 rounded-lg border bg-white p-2 shadow-sm"
                    />
                  ) : (
                    <div className="h-44 w-44 rounded-lg border flex items-center justify-center bg-background">
                      <QrCode className="h-12 w-12 text-muted-foreground" />
                    </div>
                  )}
                  <div className="space-y-2 text-xs text-muted-foreground text-center sm:text-left">
                    <p>Open <strong>Google Authenticator</strong>, <strong>Authy</strong>, or your preferred authenticator app, and scan the QR code.</p>
                    <p className="pt-1">Can't scan the QR code? Enter this key manually:</p>
                    <div className="flex items-center gap-1.5 bg-background border p-2 rounded-md font-mono text-xs font-medium text-foreground select-all break-all">
                      <span className="flex-1">{setupData.secret}</span>
                      <button
                        type="button"
                        onClick={copySecret}
                        className="rounded p-1 hover:bg-muted text-muted-foreground hover:text-foreground"
                        title="Copy key"
                      >
                        {secretCopied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Step 2: Verify OTP */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">2</span>
                  <span>Enter the 6-digit verification code from the app</span>
                </div>

                {setupError && (
                  <div className="p-3 bg-destructive/15 border border-destructive/30 text-destructive text-xs rounded-md text-center">
                    {setupError}
                  </div>
                )}

                <div className="py-2">
                  <OtpInput
                    value={setupCode}
                    onChange={setSetupCode}
                    onComplete={(code) => handleEnable2FA(code)}
                    disabled={setupLoading}
                    autoFocus={true}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t">
                <Button variant="outline" onClick={() => setSetupModalOpen(false)} disabled={setupLoading}>
                  Cancel
                </Button>
                <Button
                  onClick={() => handleEnable2FA()}
                  disabled={setupLoading || setupCode.length !== 6}
                >
                  {setupLoading ? "Verifying..." : "Verify & Enable 2FA"}
                </Button>
              </div>
            </>
          )}
        </div>
      </Modal>

      {/* Backup Codes Display Modal */}
      <Modal
        open={backupCodesModalOpen}
        onClose={() => setBackupCodesModalOpen(false)}
        title="Your Recovery Backup Codes"
        size="md"
      >
        <div className="p-6 space-y-5">
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold mb-0.5">Save these backup codes securely!</p>
              <p>Each code can be used <strong>once</strong> to sign in if you lose access to your phone or authenticator app. You will not be able to view these codes again.</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 bg-muted/40 p-4 rounded-xl border">
            {backupCodes.map((code, index) => (
              <div
                key={index}
                className="flex items-center justify-between p-2.5 bg-card border rounded-lg font-mono text-sm font-semibold tracking-wider text-center"
              >
                <span className="text-xs text-muted-foreground font-sans mr-2">#{index + 1}</span>
                <span className="flex-1">{code}</span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t">
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={copyAllBackupCodes} className="text-xs">
                {codesCopied ? <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-600" /> : <Copy className="mr-1.5 h-3.5 w-3.5" />}
                {codesCopied ? "Copied" : "Copy All"}
              </Button>
              <Button variant="outline" size="sm" onClick={downloadBackupCodes} className="text-xs">
                <Download className="mr-1.5 h-3.5 w-3.5" /> Download .txt
              </Button>
            </div>

            <Button onClick={() => setBackupCodesModalOpen(false)} size="sm">
              I've saved these codes
            </Button>
          </div>
        </div>
      </Modal>

      {/* Disable 2FA Modal */}
      <Modal
        open={disableModalOpen}
        onClose={() => setDisableModalOpen(false)}
        title="Disable Two-Factor Authentication"
        size="sm"
      >
        <div className="p-6 space-y-4">
          <p className="text-sm text-muted-foreground">
            Disabling 2FA makes your account less secure. Please enter a verification code from your authenticator app to confirm.
          </p>

          {disableError && (
            <div className="p-3 bg-destructive/15 border border-destructive/30 text-destructive text-xs rounded-md text-center">
              {disableError}
            </div>
          )}

          <div className="py-2">
            <OtpInput
              value={disableCode}
              onChange={setDisableCode}
              onComplete={handleDisable2FA}
              disabled={disableLoading}
              autoFocus={true}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t">
            <Button variant="outline" onClick={() => setDisableModalOpen(false)} disabled={disableLoading}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDisable2FA}
              disabled={disableLoading || disableCode.length !== 6}
            >
              {disableLoading ? "Disabling..." : "Disable 2FA"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Regenerate Backup Codes Modal */}
      <Modal
        open={regenModalOpen}
        onClose={() => setRegenModalOpen(false)}
        title="Regenerate Backup Codes"
        size="sm"
      >
        <div className="p-6 space-y-4">
          <p className="text-sm text-muted-foreground">
            Generating new backup codes will immediately invalidate any previous backup codes. Enter a 6-digit code from your authenticator app to confirm.
          </p>

          {regenError && (
            <div className="p-3 bg-destructive/15 border border-destructive/30 text-destructive text-xs rounded-md text-center">
              {regenError}
            </div>
          )}

          <div className="py-2">
            <OtpInput
              value={regenCode}
              onChange={setRegenCode}
              onComplete={handleRegenerateCodes}
              disabled={regenLoading}
              autoFocus={true}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t">
            <Button variant="outline" onClick={() => setRegenModalOpen(false)} disabled={regenLoading}>
              Cancel
            </Button>
            <Button
              onClick={handleRegenerateCodes}
              disabled={regenLoading || regenCode.length !== 6}
            >
              {regenLoading ? "Generating..." : "Generate New Codes"}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
};
