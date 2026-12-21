import axios from "axios";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { guestExamApi } from "@/features/testmanagement/api/guestExam.api";
import { GuestShell } from "@/features/testmanagement/components/GuestShell";
import { JoinLinkForm } from "@/features/testmanagement/components/JoinLinkForm";
import type { InviteLinkPreview } from "@/features/testmanagement/types/guest";
import {
  getGuestErrorMessage,
  isRetryableEntranceError,
  LINK_NOT_VALID,
} from "@/features/testmanagement/utils/guestExam.utils";
import { saveGuestSession } from "@/features/testmanagement/utils/guestSession";
import { Button } from "@/shared/components/ui/button";

type Entrance =
  | { status: "entering" }
  | { status: "failed"; message: string; retryable: boolean };

type LinkCheck =
  | { status: "checking" }
  | { status: "link"; preview: InviteLinkPreview }
  | { status: "personal" }
  | { status: "failed"; message: string };

function Opening() {
  return (
    <div role="status" className="flex items-center gap-3 text-slate-600">
      <span
        aria-hidden="true"
        className="size-5 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent"
      />
      <span>Opening your exam...</span>
    </div>
  );
}

function PersonalEntrance({ token }: { token: string }) {
  const navigate = useNavigate();
  const [entrance, setEntrance] = useState<Entrance>({ status: "entering" });
  const inFlight = useRef<string | null>(null);

  const start = useCallback(() => {
    if (inFlight.current === token) return;
    inFlight.current = token;
    guestExamApi
      .enter(token)
      .then((response) => {
        saveGuestSession(response);
        navigate("/exam", { replace: true });
      })
      .catch((error: unknown) => {
        inFlight.current = null;
        setEntrance({
          status: "failed",
          message: getGuestErrorMessage(error, "We could not open your exam."),
          retryable: isRetryableEntranceError(error),
        });
      });
  }, [token, navigate]);

  useEffect(() => {
    start();
  }, [start]);

  const retry = () => {
    setEntrance({ status: "entering" });
    start();
  };

  return (
    <GuestShell>
      {entrance.status === "entering" ? (
        <Opening />
      ) : (
        <>
          <h1 className="text-2xl font-bold text-slate-900">
            We could not open your exam
          </h1>
          <p role="alert" className="mt-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 font-medium text-red-700">
            {entrance.message}
          </p>
          {entrance.retryable && (
            <Button
              className="mt-6 bg-emerald-600 text-white hover:bg-emerald-700"
              onClick={retry}
            >
              Try again
            </Button>
          )}
        </>
      )}
    </GuestShell>
  );
}

export default function JoinExamPage() {
  const { token } = useParams<{ token: string }>();
  const [check, setCheck] = useState<LinkCheck>({ status: "checking" });
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    guestExamApi
      .previewLink(token)
      .then((preview) => {
        if (!cancelled) setCheck({ status: "link", preview });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (axios.isAxiosError(error) && error.response?.status === 404) {
          setCheck({ status: "personal" });
        } else {
          setCheck({
            status: "failed",
            message: getGuestErrorMessage(
              error,
              "We could not open your link.",
            ),
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token, round]);

  const retry = () => {
    setCheck({ status: "checking" });
    setRound((current) => current + 1);
  };

  if (!token) {
    return (
      <GuestShell>
        <h1 className="text-2xl font-bold text-slate-900">
          We could not open your exam
        </h1>
        <p role="alert" className="mt-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 font-medium text-red-700">
          {LINK_NOT_VALID}
        </p>
      </GuestShell>
    );
  }
  if (check.status === "link") {
    return <JoinLinkForm token={token} preview={check.preview} />;
  }
  if (check.status === "personal") {
    return <PersonalEntrance token={token} />;
  }
  if (check.status === "failed") {
    return (
      <GuestShell>
        <h1 className="text-2xl font-bold text-slate-900">
          We could not open your exam
        </h1>
        <p role="alert" className="mt-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 font-medium text-red-700">
          {check.message}
        </p>
        <Button
          className="mt-6 bg-emerald-600 text-white hover:bg-emerald-700"
          onClick={retry}
        >
          Try again
        </Button>
      </GuestShell>
    );
  }
  return (
    <GuestShell>
      <Opening />
    </GuestShell>
  );
}
