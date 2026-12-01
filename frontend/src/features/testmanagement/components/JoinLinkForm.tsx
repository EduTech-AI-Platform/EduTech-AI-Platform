import { guestExamApi } from "@/features/testmanagement/api/guestExam.api";
import { GuestShell } from "@/features/testmanagement/components/GuestShell";
import type { InviteLinkPreview } from "@/features/testmanagement/types/guest";
import { getGuestErrorMessage } from "@/features/testmanagement/utils/guestExam.utils";
import { saveGuestSession } from "@/features/testmanagement/utils/guestSession";
import {
  checkJoinForm,
  describeAttempts,
  formatMoment,
} from "@/features/testmanagement/utils/joinLink.utils";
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
  const upcoming = preview.phase === "UPCOMING";

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || upcoming) return;
    const problem = checkJoinForm({ fullName, email });
    setError(problem);
    if (problem) return;
    setBusy(true);
    guestExamApi
      .joinLink(token, { fullName: fullName.trim(), email: email.trim() })
      .then((response) => {
        saveGuestSession(response);
        navigate("/exam", { replace: true });
      })
      .catch((failure: unknown) => {
        setBusy(false);
        setError(getGuestErrorMessage(failure, "We could not open your exam."));
      });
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
        Enter your details to continue to the exam.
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

      <form onSubmit={submit} noValidate className="mt-6 space-y-4">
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
            disabled={upcoming}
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
          {busy ? "Opening..." : "Continue"}
        </Button>
      </form>
    </GuestShell>
  );
}