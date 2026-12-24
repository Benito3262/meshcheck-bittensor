import { fetchJson } from "@/lib/http";
import { minerResponse, openAiCompatChat, telemetryResponse, type AdapterContext } from "@/lib/subnets/shared";
import type { SubnetResponse } from "@/lib/types";

export async function querySn18(ctx: AdapterContext): Promise<SubnetResponse> {
  const started = Date.now();
  const apiKey = process.env.CORTEX_API_KEY ?? process.env.CORCEL_API_KEY;
  const liveNotes: string[] = [];

  try {
    const registry = await fetchJson<{ data?: { subnet?: { name?: string } } }>(
      "https://api.metagraph.sh/api/v1/subnets/18",
      { timeoutMs: 6000 },
    );
    const liveName = registry.data?.subnet?.name;
    if (liveName) {
      liveNotes.push(`SN18 live identity is ${liveName}; MeshCheck routes this netuid as the independent verification lane.`);
    }
  } catch {
    liveNotes.push("SN18 metagraph identity lookup missed; verification continued on Finney telemetry.");
  }

  if (apiKey) {
    const endpoints = [
      process.env.CORTEX_API_URL,
      "https://api.corcel.io/v1/chat/completions",
      "https://api.nineteen.ai/v1/chat/completions",
    ].filter((value): value is string => Boolean(value));

    for (const url of endpoints) {
      try {
        const text = await openAiCompatChat({
          url,
          apiKey,
          model: process.env.CORTEX_MODEL ?? "gpt-4o-mini",
          query: `Independent cross-model verification for SN18.\n\n${ctx.query}`,
        });
        return minerResponse(ctx, Date.now() - started, text, process.env.CORTEX_MODEL ?? "sn18-verify");
      } catch {
        continue;
      }
    }
  }

  return telemetryResponse(ctx, Date.now() - started, { liveNotes });
}
