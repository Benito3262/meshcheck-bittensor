import { getNetworkSnapshot, getSubnetRegistry } from "@/lib/telemetry";

export async function GET() {
  const network = await getNetworkSnapshot();
  const subnets = await getSubnetRegistry(network.taoUsd);
  return Response.json({
    ok: Boolean(network.finney),
    finneyBlock: network.finney?.blockNumber ?? null,
    testnetBlock: network.testnet?.blockNumber ?? null,
    subnets: subnets.map((subnet) => ({
      netuid: subnet.netuid,
      name: subnet.name,
      health: subnet.health,
      latencyMs: subnet.surfaceLatencyMs,
    })),
  });
}
