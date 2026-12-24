import { createHash, randomUUID } from "crypto";
import { isSubnetId, SUBNET_IDS } from "@/lib/catalog";
import { scoreConsensus } from "@/lib/consensus";
import { fanOutQuery } from "@/lib/subnets";
import { getNetworkSnapshot, getSubnetRegistry } from "@/lib/telemetry";
import type { RoutingPolicy, SubnetId, VerificationReceipt } from "@/lib/types";

const MAX_QUERY = 4000;

export function sanitizeQuery(query: unknown): string {
  if (typeof query !== "string") {
    throw new Error("Query must be a string");
  }
  const trimmed = query.trim();
  if (!trimmed) throw new Error("Query is required");
  if (trimmed.length > MAX_QUERY) throw new Error(`Query must be ${MAX_QUERY} characters or fewer`);
  return trimmed;
}

export function parseNetuids(value: unknown): SubnetId[] {
  if (!Array.isArray(value) || value.length === 0) return [...SUBNET_IDS];
  const parsed = value
    .map((item) => Number(item))
    .filter((item): item is SubnetId => isSubnetId(item));
  return parsed.length ? Array.from(new Set(parsed)) : [...SUBNET_IDS];
}

export async function runVerification(
  query: string,
  netuids: SubnetId[],
  policy?: RoutingPolicy,
): Promise<VerificationReceipt> {
  const network = await getNetworkSnapshot();
  const registry = await getSubnetRegistry(network.taoUsd);
  const byId = new Map(registry.map((row) => [row.netuid, row]));

  const responses = await fanOutQuery(query, netuids, (netuid) => {
    const subnet = byId.get(netuid);
    if (!subnet) {
      throw new Error(`Missing telemetry for SN${netuid}`);
    }
    return { query, network, subnet, taoUsd: network.taoUsd };
  });

  const consensus = scoreConsensus(responses, policy);
  const createdAt = new Date().toISOString();
  const id = randomUUID();
  const proofHash = createHash("sha256")
    .update(
      JSON.stringify({
        id,
        createdAt,
        query,
        block: network.finney?.blockNumber ?? null,
        responses: responses.map((response) => ({
          netuid: response.netuid,
          summary: response.summary,
          latencyMs: response.latencyMs,
        })),
        confidence: consensus.confidence,
      }),
    )
    .digest("hex");

  return {
    id,
    createdAt,
    query,
    netuids,
    network,
    responses,
    consensus,
    proofHash,
    policy,
  };
}
