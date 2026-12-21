import { Link } from "react-router-dom";
import { Button } from "@/shared/components/ui/button";

/** Retained for source compatibility; public registration is disabled. */
export default function RegisterPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/40 p-6">
      <section className="w-full max-w-lg space-y-4 rounded-2xl border bg-background p-8 text-center shadow-sm">
        <h1 className="text-2xl font-semibold">Accounts are invitation-only</h1>
        <p className="text-sm text-muted-foreground">
          An administrator creates FAMS accounts. If you have received an invitation email, use its link to set your password.
        </p>
        <Button asChild variant="outline">
          <Link to="/login">Back to login</Link>
        </Button>
      </section>
    </main>
  );
}
