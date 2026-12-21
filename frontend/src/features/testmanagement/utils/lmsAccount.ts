const TOKEN_KEY = "token";
const EMAIL_KEY = "email";
const FIRST_NAME_KEY = "firstName";
const LAST_NAME_KEY = "lastName";
const PERMISSIONS_KEY = "permissions";
const TAKE_ASSESSMENT_PERMISSION = "ASSESSMENT_TAKE";

export interface LmsAccount {
  name: string;
  email: string;
}

function readPermissions(): string[] {
  const raw = localStorage.getItem(PERMISSIONS_KEY);
  if (!raw) return [];
  const parsed: unknown = JSON.parse(raw);
  return Array.isArray(parsed)
    ? parsed.filter((item): item is string => typeof item === "string")
    : [];
}

export function readLmsAccount(): LmsAccount | null {
  try {
    const email = localStorage.getItem(EMAIL_KEY);
    if (!localStorage.getItem(TOKEN_KEY) || !email) return null;
    if (!readPermissions().includes(TAKE_ASSESSMENT_PERMISSION)) return null;
    const name = [
      localStorage.getItem(FIRST_NAME_KEY),
      localStorage.getItem(LAST_NAME_KEY),
    ]
      .filter(Boolean)
      .join(" ")
      .trim();
    return { name: name || email, email };
  } catch {
    return null;
  }
}
