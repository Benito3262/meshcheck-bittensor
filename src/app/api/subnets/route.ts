import { getNetworkSnapshot, getSubnetRegistry } from "@/lib/telemetry";

export async function GET() {
  try {
    const network = await getNetworkSnapshot();
    const subnets = await getSubnetRegistry(network.taoUsd);
    return Response.json({ network, subnets });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Subnet registry failed" },
      { status: 502 },
    );
  }
}
