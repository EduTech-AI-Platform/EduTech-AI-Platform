import { useEffect, useState } from "react";
import {
    guestAttemptApi,
    guestMonitoringApi
} from "@/features/testmanagement/api/guestExam.api";
import AttemptRunner from "@/features/testmanagement/components/AttemptRunner";
import type { GuestSession } from "@/features/testmanagement/types/guest";
import {
  formatCountdown,
  formatSessionWindow,
  getGuestErrorMessage,
  landingState,
  minutesYouWillHave,
} from "@/features/testmanagement/utils/guestExam.utils";
import {
  guestNow,
  readGuestSession,
  updateGuestSession,
} from "@/features/testmanagement/utils/guestSession";
import { Button } from "@/shared/components/ui/button";

const BEGIN_BUTTON =
  "mt-5 w-full bg-emerald-600 text-white hover:bg-emerald-700";
const ENTRY_WARNING =
  "mt-6 rounded-md border border-red-200 bg-red-50 px-4 py-3 font-medium text-red-700";

function plural(count: number, unit: string): string {
  return count + " " + unit + (count === 1 ? "" : "s");
}

function formatTimeLimit(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours > 0
    ? plural(hours, "hour") + ", " + plural(minutes, "minute")
    : plural(minutes, "minute");
}

function Panel({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900">
      <main className="mx-auto w-full max-w-xl overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="h-1.5 bg-emerald-600" />
        <div className="p-6 sm:p-8">{children}</div>
      </main>
    </div>
  );
}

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

function Landing({
  session,
  now,
  onStart,
}: {
  session: GuestSession;
  now: number;
  onStart: () => void;
}) {
  const [understood, setUnderstood] = useState(false);
  const state = landingState(session, now);
  const minutes = minutesYouWillHave(session, now);
  const timeLimit = formatTimeLimit(session.durationMinutes);
  const sessionWindow = formatSessionWindow(session.startsAt, session.endsAt);
  const entryWindow = formatSessionWindow(null, session.newAttemptClosesAt);

  return (
    <Panel>
      <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
        Assessment
      </p>
      <h1 className="mt-2 text-2xl font-bold text-slate-900">
        {session.assessmentTitle}
      </h1>
      <p className="mt-1 text-sm text-slate-500">
        Hello, {session.candidateName}
      </p>

      <dl className="mt-6 divide-y divide-slate-100 rounded-md border border-slate-200 text-sm">
        {sessionWindow && <Fact label="Session">{sessionWindow}</Fact>}
        {entryWindow && <Fact label="New attempts">{entryWindow}</Fact>}
        <Fact label="Time limit">{timeLimit}</Fact>
        <Fact label="Attempts">
          {session.maxAttempts == null ? `${session.attemptsUsed} used · Unlimited` : `${session.attemptsUsed} of ${session.maxAttempts} used`}
        </Fact>
      </dl>

      {!session.startsAt && (
        <p className="mt-3 text-sm text-slate-500">
          This session has no fixed start time. Late-entry restrictions do not apply.
        </p>
      )}

      {state === "late" && (
        <>
          <p role="status" className={ENTRY_WARNING}>
            The deadline for starting a new attempt has passed.
          </p>
          <Button size="lg" className={BEGIN_BUTTON} disabled>
            Begin Assessment
          </Button>
        </>
      )}

      {state === "ended" && (
        <p
          role="status"
          className={ENTRY_WARNING}
        >
          This exam session has ended.
        </p>
      )}

      {state === "upcoming" && (
        <>
          <div className="mt-6 rounded-md bg-emerald-50 px-4 py-4 text-center">
            <p className="text-sm text-slate-600">Your session opens in</p>
            <p
              role="timer"
              className="mt-1 font-mono text-3xl font-semibold text-emerald-800"
            >
              {formatCountdown(
                session.startsAt ? Date.parse(session.startsAt) - now : 0,
              )}
            </p>
          </div>
          <Button size="lg" className={BEGIN_BUTTON} disabled>
            Begin Assessment
          </Button>
        </>
      )}

      {state === "ready" && (
        <>
          <h2 className="mt-6 text-sm font-semibold text-slate-900">
            Before you begin
          </h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
            <li>
              The timer starts as soon as you begin and keeps running if you
              leave the page.
            </li>
            <li>
              Your answers are kept in this browser while you work and are sent
              when you submit, so keep using the same browser.
            </li>
            <li>If you leave, open your invitation link again to continue.</li>
            {minutes < session.durationMinutes && (
              <li>
                The session closes at the time shown above, so you will have{" "}
                {minutes} {minutes === 1 ? "minute" : "minutes"}.
              </li>
            )}
          </ul>
          <label className="mt-6 flex cursor-pointer items-start gap-3 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={understood}
              onChange={(event) => setUnderstood(event.target.checked)}
              className="mt-0.5 size-4 shrink-0 accent-emerald-600"
            />
            <span>
              I understand that the timer keeps running and cannot be paused
              once I begin.
            </span>
          </label>
          <Button
            size="lg"
            className={BEGIN_BUTTON}
            disabled={!understood}
            onClick={onStart}
          >
            Begin Assessment
          </Button>
          <p className="mt-2 text-center text-xs text-slate-500">
            Time limit: {timeLimit}
          </p>
        </>
      )}

      {state === "resume" && (
        <>
          <p className="mt-6 text-slate-700">
            You have an exam in progress. Your timer is still running.
          </p>
          <Button size="lg" className={BEGIN_BUTTON} onClick={onStart}>
            Resume Assessment
          </Button>
        </>
      )}

      {state === "completed" && (
        <p
          role="status"
          className={ENTRY_WARNING}
        >
          You have already submitted this exam. Results will be shown once they
          are released.
        </p>
      )}
    </Panel>
  );
}

export default function GuestExamPage() {
  const [session, setSession] = useState<GuestSession | null>(() =>
    readGuestSession(),
  );
  const [now, setNow] = useState(() => (session ? guestNow(session) : 0));
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!session || running) return;
    const timer = window.setInterval(() => setNow(guestNow(session)), 1000);
    return () => window.clearInterval(timer);
  }, [session, running]);

  if (!session) {
    return (
      <Panel>
        <h1 className="text-2xl font-bold text-slate-900">
          Open your invitation link
        </h1>
        <p className="mt-3 text-slate-600">
          Open the personal link from your invitation email to start your exam.
          If you no longer have it, ask your examiner to send you a new one.
        </p>
      </Panel>
    );
  }

  if (running) {
    const remember = (change: Parameters<typeof updateGuestSession>[0]) => {
      const next = updateGuestSession(change);
      if (next) setSession(next);
    };
    return (
      <AttemptRunner
        assessmentId={session.assessmentId}
        api={guestAttemptApi}
        reportBasePath="/exam/attempts"
        monitoringApi={guestMonitoringApi}
        monitoringToken={session.accessToken}
        autoStart
        candidateName={session.candidateName}
        errorMessage={getGuestErrorMessage}
        returnLabel="Back to assessment"
        onReturn={() => {
          setNow(guestNow(session));
          setRunning(false);
        }}
        onStarted={(attempt) =>
          remember((current) => ({
            attemptInProgress: true,
            attemptsUsed: Math.max(current.attemptsUsed, attempt.attemptNumber),
          }))
        }
        onFinished={(attempt) =>
          remember((current) => ({
            attemptInProgress: false,
            attemptsUsed: Math.max(current.attemptsUsed, attempt.attemptNumber),
          }))
        }
      />
    );
  }

  return (
    <Landing
      session={session}
      now={now}
      onStart={() => {
        setNow(guestNow(session));
        setRunning(true);
      }}
    />
  );
}
