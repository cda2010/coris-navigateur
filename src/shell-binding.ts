import { session, type Session } from "electron";
import { deviceIdentity, shellDeviceName, signNonce } from "./device-crypto";

const CHANNEL = "DESKTOP_SHELL";
const PLATEFORME = "DESKTOP";

export interface ShellBindingOptions {
  /** Base identity via gateway, ex. http://127.0.0.1:8070/api/v1/identity */
  identityBaseUrl: string;
  /** Prefixe URL Chromium à intercepter (apps locales + gateway). */
  apiUrlFilters: string[];
}

interface ProofCache {
  tokenSubject: string;
  proof: string;
  expiresAtMs: number;
  enrolledFor: string;
}

let proofCache: ProofCache | null = null;
const refreshLocks = new Map<string, Promise<string | null>>();

function header(headers: Record<string, string | string[]>, name: string): string | undefined {
  const direct = headers[name] ?? headers[name.toLowerCase()];
  if (Array.isArray(direct)) return direct[0];
  return direct;
}

function setHeader(headers: Record<string, string | string[]>, name: string, value: string): void {
  delete headers[name];
  delete headers[name.toLowerCase()];
  headers[name] = value;
}

function bearerSubject(authorization: string): string {
  const raw = authorization.replace(/^Bearer\s+/i, "").trim();
  const parts = raw.split(".");
  if (parts.length < 2) return raw.slice(0, 32);
  try {
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as {
      sub?: string;
      sid?: string;
    };
    return `${payload.sub ?? "anon"}:${payload.sid ?? ""}`;
  } catch {
    return raw.slice(0, 32);
  }
}

function proofStillValid(cache: ProofCache, subject: string): boolean {
  return cache.tokenSubject === subject && cache.expiresAtMs > Date.now() + 15_000;
}

async function postJson<T>(
  url: string,
  authorization: string,
  body: unknown,
  appareilId: string,
): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: authorization,
      "X-Access-Channel": CHANNEL,
      "X-Device-Id": appareilId,
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`${response.status} ${url}: ${text || response.statusText}`);
  }
  return (await response.json()) as T;
}

async function enrollAndProve(identityBaseUrl: string, authorization: string): Promise<string | null> {
  const device = deviceIdentity();
  const subject = bearerSubject(authorization);
  if (proofCache && proofStillValid(proofCache, subject)) {
    return proofCache.proof;
  }

  const inflight = refreshLocks.get(subject);
  if (inflight) return inflight;

  const job = (async () => {
    const base = identityBaseUrl.replace(/\/$/, "");
    if (!proofCache || proofCache.enrolledFor !== subject) {
      await postJson(
        `${base}/me/appareils`,
        authorization,
        {
          appareilId: device.appareilId,
          nom: shellDeviceName(),
          plateforme: PLATEFORME,
          publicKey: device.publicKeySpkiBase64,
          keyAlgo: device.keyAlgo,
          attestationToken: "soft:fortexi-browser",
        },
        device.appareilId,
      );
    }

    const challenge = await postJson<{ challengeId: string; nonce: string; expiresAt?: string }>(
      `${base}/me/appareils/challenge`,
      authorization,
      { appareilId: device.appareilId },
      device.appareilId,
    );
    const signature = signNonce(challenge.nonce);
    const preuve = await postJson<{ proof: string; expiresAt?: string }>(
      `${base}/me/appareils/preuve`,
      authorization,
      {
        appareilId: device.appareilId,
        challengeId: challenge.challengeId,
        signature,
      },
      device.appareilId,
    );

    const expiresAtMs = preuve.expiresAt
      ? Date.parse(preuve.expiresAt)
      : Date.now() + 240_000;
    proofCache = {
      tokenSubject: subject,
      proof: preuve.proof,
      expiresAtMs: Number.isFinite(expiresAtMs) ? expiresAtMs : Date.now() + 240_000,
      enrolledFor: subject,
    };
    return preuve.proof;
  })().finally(() => {
    refreshLocks.delete(subject);
  });

  refreshLocks.set(subject, job);
  return job;
}

function needsProof(url: string): boolean {
  try {
    const path = new URL(url).pathname;
    if (path.startsWith("/api/v1/identity/me/appareils")) return false;
    if (path.startsWith("/api/v1/identity/enrolement")) return false;
    return path.startsWith("/api/v1/");
  } catch {
    return false;
  }
}

/** Installe injection DESKTOP_SHELL + preuve sur une session Chromium. */
export function installShellBinding(ses: Session, options: ShellBindingOptions): void {
  const identityBaseUrl =
    process.env.CORIS_IDENTITY_BASE?.trim() || options.identityBaseUrl;

  ses.webRequest.onBeforeSendHeaders({ urls: options.apiUrlFilters }, (details, callback) => {
    const headers: Record<string, string | string[]> = { ...details.requestHeaders };
    const device = deviceIdentity();
    setHeader(headers, "X-Access-Channel", CHANNEL);
    setHeader(headers, "X-Device-Id", device.appareilId);

    const authorization = header(headers, "Authorization");
    if (!authorization || !needsProof(details.url)) {
      callback({ requestHeaders: headers });
      return;
    }

    void enrollAndProve(identityBaseUrl, authorization)
      .then((proof) => {
        if (proof) setHeader(headers, "X-Device-Proof", proof);
        callback({ requestHeaders: headers });
      })
      .catch((error: unknown) => {
        console.warn("[coris-shell-binding]", error);
        callback({ requestHeaders: headers });
      });
  });
}

export function installShellBindingOnPartition(partition: string, options: ShellBindingOptions): void {
  installShellBinding(session.fromPartition(partition), options);
}

export function defaultShellBindingOptions(): ShellBindingOptions {
  return {
    identityBaseUrl: "http://127.0.0.1:8070/api/v1/identity",
    apiUrlFilters: [
      "*://127.0.0.1:*/api/*",
      "*://localhost:*/api/*",
    ],
  };
}
