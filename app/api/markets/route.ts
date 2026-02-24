import { NextResponse } from "next/server";

type Market = {
  id: string;
  conditionId?: string;
  question?: string;
  title?: string;
  slug?: string;
  outcomes?: string | string[];
  outcomePrices?: string | string[];
  active?: boolean;
  closed?: boolean;
  restricted?: boolean;
  marketGroup?: string | number | null;
  volumeNum?: number;
  liquidityNum?: number;
  volume?: string;
  liquidity?: string;
  endDate?: string;
};

// Safely parse JSON arrays like '["Yes","No"]'
function parseJsonArray(value: unknown): string[] {
  if (!value) return [];
  if (Array.isArray(value)) return value.map(String);
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed.map(String);
    } catch {}
  }
  return [];
}

// Convert parsed string numbers to actual numbers
function parseNumberArray(value: unknown): number[] {
  return parseJsonArray(value)
    .map((v) => Number(v))
    .filter((n) => Number.isFinite(n));
}

function asNumber(v: unknown): number {
  if (typeof v === "number") return v;
  if (typeof v === "string") return Number(v);
  return 0;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);

  // Adjustable parameters
  const threshold = Number(searchParams.get("threshold") ?? "0.9");
  const limit = Number(searchParams.get("limit") ?? "100");
  const minVolume = Number(searchParams.get("minVolume") ?? "100000");
  const minLiquidity = Number(searchParams.get("minLiquidity") ?? "10000");
  const excludeRestricted =
    (searchParams.get("excludeRestricted") ?? "true") !== "false";
  const uniqueByGroup =
    (searchParams.get("uniqueByGroup") ?? "true") !== "false";

  // Pagination settings: scan more of Polymarket to find enough matches
const pageSize = 200;           // how many markets per request
const maxScan = 5000;           // total markets to scan before stopping (safety cap)
let offset = 0;

const allMatches: any[] = [];
const seen = new Set<string>(); // reuse your dedupe logic while scanning

while (offset < maxScan && allMatches.length < limit) {
  const url =
    `https://gamma-api.polymarket.com/markets` +
    `?limit=${pageSize}` +
    `&offset=${offset}` +
    `&closed=false&active=true`;

  const res = await fetch(url, {
    next: { revalidate: 60 },
    headers: { Accept: "application/json" },
  });

  if (!res.ok) {
    return NextResponse.json(
      { error: "Failed to fetch Polymarket markets", status: res.status },
      { status: 500 }
    );
  }

  const raw: Market[] = await res.json();
  if (!raw.length) break; // no more data

  const transformedPage = raw
    .map((m) => {
      // --- keep your existing map() logic exactly as-is ---
      const outcomes = parseJsonArray(m.outcomes);
      const prices = parseNumberArray(m.outcomePrices);

      const maxProb = prices.length ? Math.max(...prices) : 0;
      const minProb = prices.length ? Math.min(...prices) : 0;

      const favoredIndex = prices.length ? prices.indexOf(maxProb) : -1;
      const underdogIndex = prices.length ? prices.indexOf(minProb) : -1;

      const favoredOutcome =
        favoredIndex >= 0 ? outcomes[favoredIndex] ?? null : null;
      const underdogOutcome =
        underdogIndex >= 0 ? outcomes[underdogIndex] ?? null : null;

      const marketUrl = m.slug
        ? `https://polymarket.com/market/${m.slug}`
        : null;

      const volumeNum =
        typeof m.volumeNum === "number" ? m.volumeNum : asNumber(m.volume);
      const liquidityNum =
        typeof m.liquidityNum === "number"
          ? m.liquidityNum
          : asNumber(m.liquidity);

      return {
        id: m.id,
        conditionId: m.conditionId ?? null,
        question: m.question ?? m.title ?? "(no question)",
        slug: m.slug ?? "",
        marketUrl,
        marketGroup: m.marketGroup ?? null,

        outcomes,
        outcomePrices: prices,

        maxProb,
        minProb,
        favoredIndex,
        underdogIndex,
        favoredOutcome,
        underdogOutcome,

        volumeNum,
        liquidityNum,
        endDate: m.endDate ?? null,

        restricted: !!m.restricted,
        active: m.active !== false,
        closed: !!m.closed,
      };
    })
    .filter((m) => {
      // --- keep your existing filter logic exactly as-is ---
      if (m.closed) return false;
      if (!m.active) return false;
      if (m.volumeNum < minVolume) return false;
      if (m.liquidityNum < minLiquidity) return false;

      const isOneSided = m.maxProb >= threshold;
      if (!isOneSided) return false;

      return true;
    });

  // Add to matches, applying your uniqueByGroup logic as we go
  for (const m of transformedPage) {
    if (allMatches.length >= limit) break;

    if (uniqueByGroup) {
      const key =
        m.marketGroup != null
          ? String(m.marketGroup)
          : (m.conditionId ?? m.slug ?? m.id);

      if (seen.has(key)) continue;
      seen.add(key);
    }

    allMatches.push(m);
  }

  offset += pageSize;
}

// Final sort stays the same: trending by volume
allMatches.sort((a, b) => b.volumeNum - a.volumeNum);

// Return up to limit
const final = allMatches.slice(0, limit);

return NextResponse.json({
  count: final.length,
  params: { threshold, limit, minVolume, minLiquidity, excludeRestricted, uniqueByGroup },
  markets: final,
});
}
