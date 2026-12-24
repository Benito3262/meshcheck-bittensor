import { measureRpcLatency } from "@/lib/chain";
import { minerResponse, openAiCompatChat, telemetryResponse, type AdapterContext } from "@/lib/subnets/shared";
import type { SubnetResponse } from "@/lib/types";

export async function querySn19(ctx: AdapterContext): Promise<SubnetResponse> {
  const started = Date.now();
  const apiKey = process.env.NINETEEN_API_KEY;
  const liveNotes: string[] = [];

  const rpcLatency = await measureRpcLatency("https://rpc.blockmachine.io");
  if (rpcLatency !== null) {
    liveNotes.push(`SN19 public RPC health check completed in ${rpcLatency} ms.`);
  } else {
    liveNotes.push("SN19 public RPC health check did not complete; latency was measured on the adapter path.");
  }

  if (apiKey) {
    try {
      const text = await openAiCompatChat({
        url: "https://api.nineteen.ai/v1/chat/completions",
        apiKey,
        model: process.env.NINETEEN_MODEL ?? "unsloth/Llama-3.2-3B-Instruct",
        query: `High-speed latency benchmark inference for SN19.\n\n${ctx.query}`,
        timeoutMs: 12000,
      });
      return minerResponse(ctx, Date.now() - started, text, process.env.NINETEEN_MODEL ?? "sn19-fast");
    } catch (error) {
      return telemetryResponse(ctx, Date.now() - started, {
        liveNotes,
        error: error instanceof Error ? error.message : "SN19 miner route failed",
      });
    }
  }

  return telemetryResponse(ctx, Date.now() - started, { liveNotes });
}
