/**
 * Have I Been Pwned (HIBP) - Pwned Passwords API client
 *
 * Implements the k-Anonymity model:
 * 1. Hashes the password locally with SHA-1.
 * 2. Sends ONLY the first 5 characters (prefix) of the hash to the API.
 * 3. HIBP never sees the password or the full hash.
 * 4. Compares the remaining suffix locally against the returned list.
 */

// In-memory cache for prefix responses to minimize network calls while typing
const prefixCache = new Map<string, string>();


export async function computeSha1(text: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(text);
  const hashBuffer = await crypto.subtle.digest("SHA-1", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
}

export interface PwnedPasswordCheckResult {
  isPwned: boolean;
  breachCount: number;
  checked: boolean;
}


export async function checkPwnedPassword(
  password: string,
  timeoutMs: number = 2500
): Promise<PwnedPasswordCheckResult> {
  if (!password || password.trim().length === 0) {
    return { isPwned: false, breachCount: 0, checked: false };
  }

  try {
    const fullHash = await computeSha1(password);
    const prefix = fullHash.slice(0, 5);
    const suffix = fullHash.slice(5);

    let bodyText = prefixCache.get(prefix);

    if (!bodyText) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const response = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
          signal: controller.signal,
          headers: {
            "Add-Padding": "true",
          },
        });

        if (!response.ok) {
          return { isPwned: false, breachCount: 0, checked: false };
        }

        bodyText = await response.text();
        prefixCache.set(prefix, bodyText);
      } finally {
        clearTimeout(timeoutId);
      }
    }


    const lines = bodyText.split("\n");
    for (const line of lines) {
      const [lineSuffix, countStr] = line.trim().split(":");
      if (lineSuffix && lineSuffix.toUpperCase() === suffix) {
        const breachCount = parseInt(countStr, 10) || 0;
        return {
          isPwned: breachCount > 0,
          breachCount,
          checked: true,
        };
      }
    }

    return { isPwned: false, breachCount: 0, checked: true };
  } catch (_error) {
    return { isPwned: false, breachCount: 0, checked: false };
  }
}

export const pwnedPasswordApi = {
  check: checkPwnedPassword,
};
