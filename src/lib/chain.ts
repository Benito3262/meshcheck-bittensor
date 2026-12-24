import { fetchJson, timed } from "@/lib/http";
import type { ChainStatus, NetworkName } from "@/lib/types";

const FINNEY_RPCS = [
  process.env.BITTENSOR_RPC_URL,
  "https://entrypoint-finney.opentensor.ai:443",
  "https://lite.chain.opentensor.ai:443",
  "https://bittensor-finney.api.onfinality.io/public",
].filter((value): value is string => Boolean(value));

const TESTNET_RPCS = [
  process.env.BITTENSOR_TESTNET_RPC_URL,
  "https://test.finney.opentensor.ai:443",
].filter((value): value is string => Boolean(value));

interface RpcResponse<T> {
  result?: T;
  error?: { message?: string };
}

interface HeaderResult {
  number: string;
  parentHash?: string;
}

interface HealthResult {
  peers: number;
  isSyncing: boolean;
}

async function rpc<T>(url: string, method: string, params: unknown[] = []): Promise<T> {
  const payload = await fetchJson<RpcResponse<T>>(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: 1, jsonrpc: "2.0", method, params }),
    timeoutMs: 7000,
  });
  if (payload.error) {
    throw new Error(payload.error.message ?? `${method} failed`);
  }
  if (payload.result === undefined) {
    throw new Error(`${method} returned no result`);
  }
  return payload.result;
}

async function probeRpc(url: string, network: NetworkName): Promise<ChainStatus> {
  const started = Date.now();
  const [chain, header, health] = await Promise.all([
    rpc<string>(url, "system_chain"),
    rpc<HeaderResult>(url, "chain_getHeader"),
    rpc<HealthResult>(url, "system_health"),
  ]);
  return {
    network,
    chain,
    blockNumber: Number.parseInt(header.number, 16),
    blockHash: header.parentHash ?? null,
    peers: health.peers,
    isSyncing: health.isSyncing,
    rpcUrl: url,
    latencyMs: Date.now() - started,
    observedAt: new Date().toISOString(),
  };
}

async function firstHealthy(urls: string[], network: NetworkName): Promise<ChainStatus | null> {
  for (const url of urls) {
    try {
      return await probeRpc(url, network);
    } catch {
      continue;
    }
  }
  return null;
}

export async function getFinneyStatus(): Promise<ChainStatus | null> {
  return firstHealthy(FINNEY_RPCS, "finney");
}

export async function getTestnetStatus(): Promise<ChainStatus | null> {
  return firstHealthy(TESTNET_RPCS, "testnet");
}

export async function measureRpcLatency(url: string): Promise<number | null> {
  try {
    const { latencyMs } = await timed(() => rpc(url, "system_health"));
    return latencyMs;
  } catch {
    return null;
  }
}
