import {
  guestExamApi,
  type JoinOutcome,
} from "@/features/testmanagement/api/guestExam.api";
import { myAssessmentApi } from "@/features/testmanagement/api/myAssessment.api";
import { GuestShell } from "@/features/testmanagement/components/GuestShell";
import { ResendCodeButton } from "@/features/testmanagement/components/ResendCodeButton";
import type {
  CodeDeliveryDTO,
  InviteLinkPreview,
} from "@/features/testmanagement/types/guest";
import {
  codeSentMessage,
  deadlineAfter,
} from "@/features/testmanagement/utils/entryCodeDelivery.utils";
import { getGuestErrorMessage } from "@/features/testmanagement/utils/guestExam.utils";
import { saveGuestSession } from "@/features/testmanagement/utils/guestSession";
import {
  checkEntryCode,
  checkJoinForm,
  describeAttempts,
  formatMoment,
} from "@/features/testmanagement/utils/joinLink.utils";
import { readLmsAccount } from "@/features/testmanagement/utils/lmsAccount";
import { accountJoinError } from "@/features/testmanagement/utils/myAssessment.utils";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Lock } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

const FIELD =
  "border-slate-300 bg-white text-slate-900 dark:border-slate-300 dark:bg-white dark:text-slate-900";
const LOCKED_FIELD =
  "border-slate-300 bg-slate-100 font-mono text-xs text-slate-600 disabled:opacity-100 dark:border-slate-300 dark:bg-slate-100 dark:text-slate-600";

function Fact({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-4 px-4 py-2.5">
      <dt className="w-24 shrink-0 text-slate-500">{label}</dt>
      <dd className="text-slate-900">{children}</dd>
    </div>
  );
}

export function JoinLinkForm({
  token,
  preview,
}: {
  token: string;
  preview: InviteLinkPreview;
}) {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [delivery, setDelivery] = useState<CodeDeliveryDTO | null>(null);
  const [resendDeadlineMs, setResendDeadlineMs] = useState(0);
  const [entryCode, setEntryCode] = useState("");
  const [account] = useState(readLmsAccount);
  const needsCode = delivery !== null;
  const upcoming = preview.phase === "UPCOMING";
  const internal = preview.audience === "INTERNAL";

  const handleOutcome = (outcome: JoinOutcome) => {
    if (outcome.kind === "code") {
      setBusy(false);
      setDelivery(outcome.delivery);
      setResendDeadlineMs(
        deadlineAfter(outcome.delivery.resendAfterSeconds, Date.now()),
      );
      return;
    }
    saveGuestSession(outcome.session);
    navigate("/exam", { replace: true });
  };

  const handleFailure = (failure: unknown) => {
    setBusy(false);
    setError(getGuestErrorMessage(failure, "We could not open your exam."));
  };

  const requestJoin = () =>
    guestExamApi.joinLink(token, {
      fullName: internal ? undefined : fullName.trim(),
      email: email.trim(),
    });

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || upcoming) return;
    const problem = needsCode
      ? checkEntryCode(entryCode)
      : checkJoinForm({ fullName, email }, !internal);
    setError(problem);
    if (problem) return;
    setBusy(true);
    const request = needsCode
      ? guestExamApi
          .verifyCode(token, { email: email.trim(), code: entryCode.trim() })
          .then((session) => ({ kind: "session" as const, session }))
      : requestJoin();
    request.then(handleOutcome).catch(handleFailure);
  };

  const continueWithAccount = () => {
    if (busy || upcoming) return;
    setError(null);
    setBusy(true);
    myAssessmentApi
      .joinWithAccount(token)
      .then((session) => handleOutcome({ kind: "session", session }))
      .catch((failure: unknown) => {
        setBusy(false);
        setError(accountJoinError(failure));
      });
  };

  const resend = () => {
    if (busy) return;
    setError(null);
    setEntryCode("");
    setBusy(true);
    requestJoin().then(handleOutcome).catch(handleFailure);
  };

  return (
    <GuestShell>
      <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
        Assessment
      </p>
      <h1 className="mt-2 text-2xl font-bold text-slate-900">
        {preview.assessmentTitle}
      </h1>
      <p className="mt-1 text-sm text-slate-500">
        {internal
          ? "Enter the email address your school has for you."
          : "Enter your details to continue to the exam."}
      </p>

      <dl className="mt-6 divide-y divide-slate-100 rounded-md border border-slate-200 text-sm">
        <Fact label="Time limit">{preview.durationMinutes} minutes</Fact>
        <Fact label="Attempts">{describeAttempts(preview.maxAttempts)}</Fact>
        {preview.startsAt && (
          <Fact label="Opens">{formatMoment(preview.startsAt)}</Fact>
        )}
        {preview.endsAt && (
          <Fact label="Closes">{formatMoment(preview.endsAt)}</Fact>
        )}
      </dl>

      {upcoming && (
        <p
          role="status"
          className="mt-6 rounded-md bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          This exam is not open yet
          {preview.startsAt
            ? ". It opens on " + formatMoment(preview.startsAt)
            : ""}
          . Come back then to join.
        </p>
      )}

      {account && !needsCode && (
        <div className="mt-6 space-y-2 rounded-md border border-slate-200 bg-slate-50 p-4 text-sm">
          <p className="text-slate-700">
            You are signed in as{" "}
            <span className="font-medium text-slate-900">{account.name}</span> (
            {account.email}).
          </p>
          <Button
            type="button"
            disabled={busy || upcoming}
            onClick={continueWithAccount}
            className="w-full bg-emerald-600 text-white hover:bg-emerald-700"
          >
            Continue as {account.name}
          </Button>
          <p className="text-xs text-slate-500">
            This exam will then appear in My assessments. Not you? Enter your
            details below instead.
          </p>
        </div>
      )}

      <form onSubmit={submit} noValidate className="mt-6 space-y-4">
        {delivery && (
          <div className="space-y-1.5">
            <p
              role="status"
              className="rounded-md bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
            >
              {codeSentMessage(delivery, email.trim())}
            </p>
            <label htmlFor="join-entry-code" className="text-sm font-medium">
              Entry code
            </label>
            <Input
              id="join-entry-code"
              value={entryCode}
              onChange={(event) => setEntryCode(event.target.value)}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              className={FIELD}
              autoFocus
            />
            <ResendCodeButton
              deadlineMs={resendDeadlineMs}
              busy={busy}
              onResend={resend}
            />
          </div>
        )}
        {!internal && !needsCode && (
          <div className="space-y-1.5">
            <label htmlFor="join-name" className="text-sm font-medium">
              Full name
            </label>
            <Input
              id="join-name"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              autoComplete="name"
              maxLength={150}
              disabled={upcoming}
              className={FIELD}
            />
          </div>
        )}
        <div className="space-y-1.5">
          <label htmlFor="join-email" className="text-sm font-medium">
            Email
          </label>
          <Input
            id="join-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            maxLength={254}
            disabled={upcoming || needsCode}
            className={FIELD}
          />
        </div>
        <div className="space-y-1.5">
          <label
            htmlFor="join-code"
            className="flex items-center gap-1.5 text-sm font-medium"
          >
            <Lock className="h-3.5 w-3.5" /> Access code
          </label>
          <Input
            id="join-code"
            value={token}
            readOnly
            disabled
            className={LOCKED_FIELD}
            aria-describedby="join-code-hint"
          />
          <p id="join-code-hint" className="text-xs text-slate-500">
            The access code comes with your link and cannot be changed.
          </p>
        </div>

        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}

        <Button
          type="submit"
          size="lg"
          disabled={busy || upcoming}
          className="w-full bg-emerald-600 text-white hover:bg-emerald-700"
        >
          {busy ? "Opening..." : needsCode ? "Open the exam" : "Continue"}
        </Button>
      </form>
    </GuestShell>
  );
}
