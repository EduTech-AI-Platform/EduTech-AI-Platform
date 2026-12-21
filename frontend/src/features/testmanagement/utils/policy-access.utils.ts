import type { PolicyRule } from "../types/exam-policy";

// Literal parsing only: no DNS, browser network requests or candidate enforcement.
function ipv4(value: string): string | undefined {
  const octets = value.split(".");
  return octets.length === 4 && octets.every((part) => /^(0|[1-9][0-9]{0,2})$/.test(part) && Number(part) <= 255)
    ? value : undefined;
}
function ipv6(value: string): string | undefined {
  if (value.includes(".")) {
    const lastColon = value.lastIndexOf(":");
    const tail = ipv4(value.slice(lastColon + 1));
    if (!tail) return;
    const octets = tail.split(".").map(Number);
    value = value.slice(0, lastColon + 1) + (octets[0] * 256 + octets[1]).toString(16) + ":" + (octets[2] * 256 + octets[3]).toString(16);
  }
  const halves = value.split("::");
  if (halves.length > 2) return;
  const groups = (part: string) => part ? part.split(":") : [];
  const left = groups(halves[0]);
  const right = halves.length === 2 ? groups(halves[1]) : [];
  if (![...left, ...right].every((part) => /^[0-9a-fA-F]{1,4}$/.test(part))) return;
  const count = left.length + right.length;
  if (halves.length === 1 ? count !== 8 : count >= 8) return;
  return [...left, ...Array<string>(8 - count).fill("0"), ...right].map((part) => Number.parseInt(part, 16).toString(16)).join(":");
}
export function normalizePolicyNetwork(raw: string): string | undefined {
  const value = raw.trim();
  if (/\s/.test(value)) return;
  const parts = value.split("/");
  if (parts.length > 2) return;
  const isV6 = parts[0].includes(":");
  const address = isV6 ? ipv6(parts[0]) : ipv4(parts[0]);
  if (!address) return;
  if (parts.length === 1) return address;
  if (!/^(0|[1-9][0-9]{0,2})$/.test(parts[1]) || Number(parts[1]) > (isV6 ? 128 : 32)) return;
  return address + "/" + Number(parts[1]);
}

/** Blank editor lines are ignored. The server remains authoritative for API validation. */
export function normalizeAccessPolicyRules<T extends PolicyRule>(rules: T[]): T[] {
  return rules.map((rule) => {
    const networks = rule.config?.allowedNetworks;
    if (rule.type !== "IP_RESTRICTION" || !Array.isArray(networks)) return rule;
    const normalized = networks.filter((network) => typeof network !== "string" || network.trim())
      .map((network) => typeof network === "string" ? normalizePolicyNetwork(network) ?? network.trim() : network);
    return { ...rule, config: { ...rule.config, allowedNetworks: [...new Set(normalized)].sort() } };
  });
}
