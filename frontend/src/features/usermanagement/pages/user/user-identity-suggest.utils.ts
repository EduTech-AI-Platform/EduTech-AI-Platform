function nameTokens(value: string): string[] {
  return value
    .replace(/[đĐ]/g, "d")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .match(/[a-z0-9]+/g) ?? [];
}

export function suggestAccountFromName(firstName: string, lastName: string): string {
  const firstToken = nameTokens(firstName)[0];
  if (!firstToken) return "";

  const initials = nameTokens(lastName).map((token) => token[0]).join("");
  return (initials ? `${firstToken}.${initials}` : firstToken).slice(0, 100);
}

export function nextCollisionSafeAccount(baseAccount: string, attempt = 1): string {
  const suffix = String(attempt);
  return `${baseAccount.slice(0, Math.max(0, 100 - suffix.length))}${suffix}`;
}
