import { fetchJson } from "@/lib/http";
import { minerResponse, telemetryResponse, type AdapterContext } from "@/lib/subnets/shared";
import type { Citation, SubnetResponse } from "@/lib/types";

interface DesearchSearchResponse {
  results?: Array<{ title?: string; url?: string; snippet?: string; text?: string }>;
  data?: Array<{ title?: string; url?: string; snippet?: string; text?: string }>;
}

interface WikiSearch {
  query?: { search?: Array<{ title: string; snippet: string }> };
}

async function desearchSearch(query: string, apiKey: string): Promise<Citation[]> {
  const payload = await fetchJson<DesearchSearchResponse>("https://api.desearch.ai/search", {
    method: "POST",
    timeoutMs: 12000,
    headers: {
      "Content-Type": "application/json",
      Authorization: apiKey,
    },
    body: JSON.stringify({ query, num: 5 }),
  });
  const rows = payload.results ?? payload.data ?? [];
  return rows
    .filter((row) => row.url || row.title)
    .slice(0, 5)
    .map((row) => ({
      title: row.title ?? "Desearch result",
      url: row.url ?? "https://desearch.ai",
      snippet: row.snippet ?? row.text ?? "",
    }));
}

async function publicGrounding(query: string): Promise<Citation[]> {
  const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
    query.slice(0, 180),
  )}&utf8=1&format=json&origin=*`;
  const payload = await fetchJson<WikiSearch>(url, { timeoutMs: 7000 });
  return (payload.query?.search ?? []).slice(0, 4).map((row) => ({
    title: row.title,
    url: `https://en.wikipedia.org/wiki/${encodeURIComponent(row.title.replaceAll(" ", "_"))}`,
    snippet: row.snippet.replace(/<[^>]+>/g, ""),
  }));
}

export async function querySn22(ctx: AdapterContext): Promise<SubnetResponse> {
  const started = Date.now();
  const apiKey = process.env.DESEARCH_API_KEY;
  const liveNotes: string[] = [];
  let citations: Citation[] = [];

  try {
    const stats = await fetchJson<{ searches_completed_today?: number }>(
      "https://api.desearch.ai/network/stats",
      { timeoutMs: 6000 },
    );
    if (typeof stats.searches_completed_today === "number") {
      liveNotes.push(
        `Desearch network stats report ${Math.round(stats.searches_completed_today).toLocaleString("en-US")} searches today.`,
      );
    }
  } catch {
    liveNotes.push("Desearch network stats were unreachable; grounding continued on public sources.");
  }

  if (apiKey) {
    try {
      citations = await desearchSearch(ctx.query, apiKey);
      const text = citations.length
        ? `Desearch grounded the query with ${citations.length} sources. ${citations
            .map((citation) => `${citation.title}: ${citation.snippet}`)
            .join(" ")}`
        : "Desearch returned no citations for this query.";
      return minerResponse(ctx, Date.now() - started, text, "desearch-search", citations);
    } catch (error) {
      liveNotes.push(error instanceof Error ? error.message : "Desearch miner search failed");
    }
  }

  try {
    citations = await publicGrounding(ctx.query);
  } catch {
    citations = [];
  }

  return telemetryResponse(ctx, Date.now() - started, { citations, liveNotes });
}
