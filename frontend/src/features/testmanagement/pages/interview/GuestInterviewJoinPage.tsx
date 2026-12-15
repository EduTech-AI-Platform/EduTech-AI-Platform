import { useState, type FormEvent } from "react";
import { interviewApi } from "@/features/testmanagement/api/interview.api";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";

export default function GuestInterviewJoinPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);
  const token = new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) {
      setStatus("Link không hợp lệ.");
      return;
    }
    setPending(true);
    setStatus("");
    try {
      await interviewApi.joinGuestLink({ token, name, email });
      setStatus("Đã đăng ký lịch phỏng vấn thành công.");
    } catch {
      setStatus("Không thể đăng ký. Link có thể đã hết hạn hoặc đủ số lượng.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-md overflow-hidden rounded-xl border bg-card p-8 text-card-foreground shadow-lg">
        <div className="mb-8 space-y-2 text-center">
          <h1 className="text-3xl font-bold tracking-tight">Đăng ký lịch phỏng vấn</h1>
          <p className="text-sm text-muted-foreground">Nhập thông tin của bạn để đăng ký tham gia.</p>
        </div>
        {status && (
          <div role="status" className="mb-6 rounded-md border bg-muted/50 p-3 text-sm">
            {status}
          </div>
        )}
        <form onSubmit={submit} className="space-y-5">
          <div className="space-y-2">
            <label htmlFor="guest-name" className="text-sm font-medium leading-none">Họ và tên</label>
            <Input id="guest-name" className="bg-background" value={name}
              onChange={(event) => setName(event.target.value)} required maxLength={200}
              autoComplete="name" />
          </div>
          <div className="space-y-2">
            <label htmlFor="guest-email" className="text-sm font-medium leading-none">Email</label>
            <Input id="guest-email" className="bg-background" type="email" value={email}
              onChange={(event) => setEmail(event.target.value)} required maxLength={254}
              autoComplete="email" />
          </div>
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "Đang đăng ký..." : "Đăng ký"}
          </Button>
        </form>
      </div>
    </main>
  );
}
