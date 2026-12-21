export const MAX_NAME_LENGTH = 150;
export const MAX_EMAIL_LENGTH = 254;

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export interface JoinForm {
  fullName: string;
  email: string;
}

export function checkJoinForm(
  form: JoinForm,
  requireName: boolean = true,
): string | null {
  const name = form.fullName.trim().replace(/\s+/g, " ");
  if (requireName && !name) return "Enter your full name.";
  if (name.length > MAX_NAME_LENGTH) {
    return "Your name can be at most " + MAX_NAME_LENGTH + " characters.";
  }
  const email = form.email.trim();
  if (!email) return "Enter your email address.";
  if (email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email)) {
    return "Enter a valid email address.";
  }
  return null;
}

export function checkEntryCode(value: string): string | null {
  return /^[0-9]{6}$/.test(value.trim()) ? null : "Enter the 6-digit code.";
}

export function formatMoment(iso: string): string {
  const moment = new Date(iso);
  return (
    moment.toLocaleDateString("en-GB", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
    }) +
    ", " +
    moment.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })
  );
}

export function describeAttempts(maxAttempts: number | null): string {
  if (maxAttempts == null) return "Unlimited attempts";
  return maxAttempts === 1 ? "1 attempt" : maxAttempts + " attempts";
}
