import { fetchJson } from "@/lib/http";
import { minerResponse, openAiCompatChat, telemetryResponse, type AdapterContext } from "@/lib/subnets/shared";
import type { SubnetResponse } from "@/lib/types";

interface ChutesModelsResponse {
  data?: Array<{ id: string }>;
}

export async function querySn64(ctx: AdapterContext): Promise<SubnetResponse> {
  const started = Date.now();
  const apiKey = process.env.CHUTES_API_KEY;
  const liveNotes: string[] = [];
  let model = process.env.CHUTES_MODEL ?? "google/gemma-4-26B-A4B-it-TEE";

  try {
    const catalog = await fetchJson<ChutesModelsResponse>("https://llm.chutes.ai/v1/models", {
      timeoutMs: 7000,
    });
    const ids = (catalog.data ?? []).map((item) => item.id);
    if (ids.length) {
      liveNotes.push(`Chutes public catalog lists ${ids.length} models, including ${ids[0]}.`);
      if (!ids.includes(model)) model = ids[0];
    }
  } catch {
    liveNotes.push("Chutes public model catalog was unreachable on this run.");
  }

  if (apiKey) {
    try {
      const text = await openAiCompatChat({
        url: "https://llm.chutes.ai/v1/chat/completions",
        apiKey,
        model,
        query: `SN64 Chutes GPU verification pass.\n\n${ctx.query}`,
      });
      return minerResponse(ctx, Date.now() - started, text, model);
    } catch (error) {
      return telemetryResponse(ctx, Date.now() - started, {
        liveNotes,
        error: error instanceof Error ? error.message : "Chutes miner route failed",
      });
    }
  }

  return telemetryResponse(ctx, Date.now() - started, { liveNotes });
}
