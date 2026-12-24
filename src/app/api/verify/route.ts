import { parseNetuids, runVerification, sanitizeQuery } from "@/lib/verify";
import type { RoutingPolicy, SubnetId } from "@/lib/types";

function parsePolicy(value: unknown): RoutingPolicy | undefined {
  if (!value || typeof value !== "object") return undefined;
  const policy = value as Partial<RoutingPolicy>;
  return {
    quorum: Number(policy.quorum ?? 3),
    maxLatencyMs: Number(policy.maxLatencyMs ?? 8000),
    maxCostTao: Number(policy.maxCostTao ?? 0.01),
    minConfidence: Number(policy.minConfidence ?? 55),
    requiredNetuids: Array.isArray(policy.requiredNetuids)
      ? policy.requiredNetuids.map(Number).filter((item): item is SubnetId => [1, 18, 19, 22, 64].includes(item))
      : [],
  };
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      query?: unknown;
      netuids?: unknown;
      policy?: unknown;
    };
    const query = sanitizeQuery(body.query);
    const netuids = parseNetuids(body.netuids);
    if (netuids.length < 1) {
      return Response.json({ error: "Select at least one subnet" }, { status: 400 });
    }
    const receipt = await runVerification(query, netuids, parsePolicy(body.policy));
    return Response.json(receipt);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Verification failed";
    const status = message.includes("Query") ? 400 : 502;
    return Response.json({ error: message }, { status });
  }
}
