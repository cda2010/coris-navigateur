import type { CertificatePin } from "./catalog";

export type CertDecision = "default" | "accept" | "reject";

/** Chromium : 0 accepté, -2 refusé, -3 résultat du navigateur. */
export function certCallbackCode(decision: CertDecision): number {
  if (decision === "accept") return 0;
  if (decision === "reject") return -2;
  return -3;
}

export function isNavigationAllowed(target: string, allowedOrigins: readonly string[]): boolean {
  let url: URL;
  try {
    url = new URL(target);
  } catch {
    return false;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return false;
  return allowedOrigins.includes(url.origin);
}

export function decideCertificate(
  hostname: string,
  fingerprint: string,
  pins: readonly CertificatePin[],
): CertDecision {
  const relevant = pins.filter((pin) => pin.host === hostname);
  if (relevant.length === 0) return "default";
  const presented = normalizeFingerprint(fingerprint);
  const match = relevant.some((pin) => normalizeFingerprint(pin.fingerprint) === presented);
  return match ? "accept" : "reject";
}

function normalizeFingerprint(value: string): string {
  return value.replace(/[^a-fA-F0-9]/g, "").toLowerCase();
}
