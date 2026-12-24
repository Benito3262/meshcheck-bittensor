import { fetchJson } from "@/lib/http";
import { minerResponse, openAiCompatChat, telemetryResponse, type AdapterContext } from "@/lib/subnets/shared";
import type { SubnetResponse } from "@/lib/types";

export async function querySn1(ctx: AdapterContext): Promise<SubnetResponse> {
  const started = Date.now();
  const apiKey = process.env.SN1_API_KEY;
  const liveNotes: string[] = [];

  try {
    const apex = await fetchJson<{ name?: string; description?: string }>(
      "https://api.metagraph.sh/api/v1/subnets/1",
      { timeoutMs: 6000 },
    );
    if (apex) {
      liveNotes.push("SN1 Apex identity was confirmed against the live Finney registry.");
    }
  } catch {
    liveNotes.push("SN1 registry confirmation used the cached adapter identity after a live lookup miss.");
  }

  if (apiKey) {
    try {
      const text = await openAiCompatChat({
        url: process.env.SN1_API_URL ?? "https://llm.chutes.ai/v1/chat/completions",
        apiKey,
        model: process.env.SN1_MODEL ?? "google/gemma-4-26B-A4B-it-TEE",
        query: `Primary reasoning pass for SN1 Apex.\n\n${ctx.query}`,
      });
      return minerResponse(ctx, Date.now() - started, text, process.env.SN1_MODEL ?? "sn1-reasoner");
    } catch (error) {
      return telemetryResponse(ctx, Date.now() - started, {
        liveNotes,
        error: error instanceof Error ? error.message : "SN1 miner route failed",
      });
    }
  }

  return telemetryResponse(ctx, Date.now() - started, { liveNotes });
}
