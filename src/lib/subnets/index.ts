import { isSubnetId, SUBNET_IDS } from "@/lib/catalog";
import { querySn1 } from "@/lib/subnets/sn1";
import { querySn18 } from "@/lib/subnets/sn18";
import { querySn19 } from "@/lib/subnets/sn19";
import { querySn22 } from "@/lib/subnets/sn22";
import { querySn64 } from "@/lib/subnets/sn64";
import type { AdapterContext } from "@/lib/subnets/shared";
import type { SubnetId, SubnetResponse } from "@/lib/types";

const ADAPTERS: Record<SubnetId, (ctx: AdapterContext) => Promise<SubnetResponse>> = {
  1: querySn1,
  18: querySn18,
  19: querySn19,
  22: querySn22,
  64: querySn64,
};

export async function fanOutQuery(
  query: string,
  netuids: SubnetId[],
  contextFor: (netuid: SubnetId) => AdapterContext,
): Promise<SubnetResponse[]> {
  const selected = (netuids.length ? netuids : SUBNET_IDS).filter(isSubnetId);
  return Promise.all(
    selected.map(async (netuid) => {
      const ctx = contextFor(netuid);
      try {
        return await ADAPTERS[netuid](ctx);
      } catch (error) {
        return {
          netuid,
          name: ctx.subnet.name,
          role: ctx.subnet.description,
          source: "live-telemetry",
          ok: false,
          latencyMs: 0,
          costTao: 0,
          costUsd: 0,
          stakeWeight: ctx.subnet.stakeWeight ?? 0,
          summary: "Subnet route failed.",
          claims: [],
          citations: [],
          raw: "",
          error: error instanceof Error ? error.message : "Unknown adapter error",
        };
      }
    }),
  );
}
