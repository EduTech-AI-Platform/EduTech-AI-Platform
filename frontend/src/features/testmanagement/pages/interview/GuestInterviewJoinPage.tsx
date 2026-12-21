import { useState, type FormEvent } from "react";
import axios from "axios";
import { Loader2 } from "lucide-react";
import { CandidateShell } from "@/features/interviewmanagement/components/candidate/CandidateShell";
import { CandidateMessage } from "@/features/interviewmanagement/components/candidate/CandidateMessage";
import { interviewApi } from "@/features/testmanagement/api/interview.api";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";

export default function GuestInterviewJoinPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState("");
  const [success, setSuccess] = useState(false);
  const [pending, setPending] = useState(false);
  const token = new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSuccess(false);
    if (!token) return;
    setPending(true);
    setStatus("");
    try {
      await interviewApi.joinGuestLink({ token, name, email });
      setSuccess(true);
    } catch (error) {
      const duplicate = axios.isAxiosError(error) && error.response?.status === 409 &&
        error.response.data?.message === "This email has already registered using this link. Please check your email for your invitation.";
      setStatus(duplicate ? "This email is already registered. Please check your email for your invitation." : "Registration failed. Check your details and try again. The link may have expired or the interview may be full.");
    } finally {
      setPending(false);
    }
  }

  return (
    <CandidateShell registration>
      {!token ? (
        <CandidateMessage tone="problem" title="Registration link incomplete">
          <p>Open the full registration link from the organizer or ask for a new one.</p>
        </CandidateMessage>
      ) : success ? (
        <CandidateMessage tone="success" title="Registration complete">
          <p>Check your email for interview details from the organizer.</p>
        </CandidateMessage>
      ) : (
        <form onSubmit={submit} aria-busy={pending} className="space-y-6">
          <header className="space-y-2">
            <h1 className="text-2xl font-semibold tracking-tight">Register for an interview</h1>
            <p className="text-sm leading-6 text-slate-600">Use an email address you can access to receive interview details.</p>
          </header>
          <div className="space-y-2">
            <label htmlFor="guest-name" className="text-sm font-medium">Full name</label>
            <Input id="guest-name" className="h-11" value={name} disabled={pending}
              onChange={(event) => setName(event.target.value)} required maxLength={200} autoComplete="name" />
          </div>
          <div className="space-y-2">
            <label htmlFor="guest-email" className="text-sm font-medium">Email address</label>
            <Input id="guest-email" className="h-11" type="email" value={email} disabled={pending}
              onChange={(event) => setEmail(event.target.value)} required maxLength={254} autoComplete="email" />
          </div>
          {status && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{status}</p>}
          <Button type="submit" className="w-full" disabled={pending}>
            {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
            {pending ? "Registering..." : "Register"}
          </Button>
        </form>
      )}
    </CandidateShell>
  );
}
