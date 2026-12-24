import { getNetworkSnapshot } from "@/lib/telemetry";

export async function GET() {
  try {
    const snapshot = await getNetworkSnapshot();
    return Response.json(snapshot);
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Network snapshot failed" },
      { status: 502 },
    );
  }
}
