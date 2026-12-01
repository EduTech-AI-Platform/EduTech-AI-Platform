import { useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@/shared/components/ui/button";
import axiosInstance from "@/shared/api/axios";

export default function InitialPasswordRedirectPage() {
  const location = useLocation();
  const token = (location.state as { passwordChangeToken?: string } | null)?.passwordChangeToken;
  const form = useRef<HTMLFormElement>(null);
  const sent = useRef(false);
  // Destination is local API configuration, never a URL returned by the server or user input.
  const action = `${(axiosInstance.defaults.baseURL ?? "/api").replace(/\/$/, "")}/auth/account-setup/temporary`;
  useEffect(() => {
    if (!token || sent.current) return;
    sent.current = true;
    window.history.replaceState({ ...window.history.state, usr: null }, "");
    form.current?.requestSubmit();
  }, [token]);

  return (
    <main className="min-h-screen bg-background px-4 py-12 text-foreground">
      <section className="mx-auto max-w-md rounded-xl border bg-card p-6">
        <h1 className="text-2xl font-semibold">Change your initial password</h1>
        <p className="mt-3 text-sm text-muted-foreground" role="status">
          {token ? "Opening the password setup page. You must set a personal password before using the system." : "The setup session is missing. Sign in again with your initial password."}
        </p>
        {token && (
          <form ref={form} method="post" action={action}>
            <input type="hidden" name="token" value={token} />
            <Button className="mt-6" type="submit">Continue to password setup</Button>
          </form>
        )}
        <Link className="mt-4 inline-block text-sm underline underline-offset-4" to="/login" replace>Back to sign in</Link>
      </section>
    </main>
  );
}
