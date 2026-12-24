import type { RoutingPolicy, VerificationReceipt } from "@/lib/types";

const LEDGER_KEY = "meshcheck.ledger.v1";
const POLICY_KEY = "meshcheck.policy.v1";
const SESSION_KEY = "meshcheck.session.v1";

export const DEFAULT_POLICY: RoutingPolicy = {
  quorum: 3,
  maxLatencyMs: 8000,
  maxCostTao: 0.01,
  minConfidence: 55,
  requiredNetuids: [1, 22, 64],
};

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function loadLedger(): VerificationReceipt[] {
  return readJson<VerificationReceipt[]>(LEDGER_KEY, []);
}

export function saveReceipt(receipt: VerificationReceipt) {
  const next = [receipt, ...loadLedger().filter((item) => item.id !== receipt.id)].slice(0, 80);
  window.localStorage.setItem(LEDGER_KEY, JSON.stringify(next));
}

export function loadPolicy(): RoutingPolicy {
  return { ...DEFAULT_POLICY, ...readJson<Partial<RoutingPolicy>>(POLICY_KEY, {}) };
}

export function savePolicy(policy: RoutingPolicy) {
  window.localStorage.setItem(POLICY_KEY, JSON.stringify(policy));
}

export interface SandboxSession {
  id: string;
  createdAt: string;
  label: string;
}

export function loadSession(): SandboxSession | null {
  return readJson<SandboxSession | null>(SESSION_KEY, null);
}

export function createSandboxSession(): SandboxSession {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const id = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  const session = {
    id: `mc_${id}`,
    createdAt: new Date().toISOString(),
    label: "Sandbox session",
  };
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

export function clearSession() {
  window.localStorage.removeItem(SESSION_KEY);
}
