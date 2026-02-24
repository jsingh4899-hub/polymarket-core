"use client";

import React, { useEffect, useMemo, useState } from "react";

type Market = {
  id: string;
  conditionId?: string | null;
  question: string;
  slug: string;
  marketUrl?: string | null;
  marketGroup?: string | number | null;

  outcomes: string[];
  outcomePrices: number[];

  maxProb: number;
  minProb: number;
  favoredIndex: number;
  underdogIndex: number;
  favoredOutcome: string | null;
  underdogOutcome: string | null;

  volumeNum: number;
  liquidityNum: number;
  endDate?: string | null;

  restricted: boolean;
  active: boolean;
  closed: boolean;
};

type ApiResponse = {
  count: number;
  params: Record<string, any>;
  markets: Market[];
};

function formatCompact(n: number) {
  if (!Number.isFinite(n)) return "-";
  return new Intl.NumberFormat(undefined, {
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(n);
}

function formatPct(p: number) {
  if (!Number.isFinite(p)) return "-";
  return `${(p * 100).toFixed(p >= 0.1 ? 1 : 2)}%`;
}

function formatDate(iso?: string | null) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "2-digit" });
}
function formatUrlDisplay(url: string) {
  // display a readable URL without protocol
  return url.replace(/^https?:\/\//, "").replace(/^www\./, "");
}
export default function Page() {
  // Controls
const threshold = 0.9; // fixed (no UI)
const [limit, setLimit] = useState(20);
const [minVolume, setMinVolume] = useState(1000);
const [includeRestricted, setIncludeRestricted] = useState(true);
const [uniqueByGroup, setUniqueByGroup] = useState(true);

  // Data state
  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const query = useMemo(() => {
    const params = new URLSearchParams();
    params.set("threshold", String(threshold));
    params.set("limit", String(limit));
    params.set("minVolume", String(minVolume));

    // Your backend currently DOES NOT filter on excludeRestricted anymore.
    // We keep the param for future-proofing, but we will filter locally for UX.
    params.set("excludeRestricted", includeRestricted ? "false" : "true");

    params.set("uniqueByGroup", uniqueByGroup ? "true" : "false");
    return params.toString();
  }, [threshold, limit, minVolume, includeRestricted, uniqueByGroup]);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/markets?${query}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`API error: ${res.status}`);
      const json: ApiResponse = await res.json();

      // If you want the toggle to work immediately even though backend includes restricted:
      const filtered = includeRestricted
        ? json.markets
        : json.markets.filter((m) => !m.restricted);

      setData({ ...json, markets: filtered, count: filtered.length });
    } catch (e: any) {
      setError(e?.message ?? "Failed to load markets");
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  return (
    <div className="shell">
      <header className="header">
        <div>
          <div className="kicker">Polymarket Scanner</div>
          <h1 className="title">One-sided markets (by volume)</h1>
          <p className="subtitle">
            Pulls markets from Polymarket, filters for extreme odds (e.g. 90/10), and ranks by volume.
          </p>
        </div>

        <div className="status">
          {loading ? (
            <span className="pill">Loading…</span>
          ) : error ? (
            <span className="pill pillError">Error</span>
          ) : (
            <span className="pill">{data?.count ?? 0} markets</span>
          )}
          <button className="btn" onClick={load} disabled={loading}>
            Refresh
          </button>
        </div>
      </header>

      <section className="controls">

        <div className="control">
          <label>Limit</label>
          <input
            type="number"
            min={1}
            max={100}
            value={limit}
            onChange={(e) => setLimit(Number(e.target.value))}
          />
        </div>

        <div className="control">
          <label>Min Volume</label>
          <input
            type="number"
            min={0}
            step={100}
            value={minVolume}
            onChange={(e) => setMinVolume(Number(e.target.value))}
          />
        </div>
        <div className="toggle">
          <input
            id="restricted"
            type="checkbox"
            checked={includeRestricted}
            onChange={(e) => setIncludeRestricted(e.target.checked)}
          />
          <label htmlFor="restricted">Include restricted</label>
        </div>

        <div className="toggle">
          <input
            id="unique"
            type="checkbox"
            checked={uniqueByGroup}
            onChange={(e) => setUniqueByGroup(e.target.checked)}
          />
          <label htmlFor="unique">Dedupe by group</label>
        </div>
      </section>

      {error && (
        <div className="errorBox">
          <div className="errorTitle">Couldn’t load markets</div>
          <div className="errorText">{error}</div>
          <div className="errorHint">
            Try Refresh. If it persists, your API may be rate-limited or Polymarket may be returning an error.
          </div>
        </div>
      )}

      <main className="grid">
        {(data?.markets ?? []).map((m) => {
  const href = m.marketUrl ?? `https://polymarket.com/market/${m.slug}`;
 const hrefDisplay = href
  .replace(/^https?:\/\//, "")
  .replace(/^www\./, "");
  return (
    <a
      key={m.id}
      className="card"
      href={href}
      target="_blank"
      rel="noreferrer"
    >
     <div className="cardHeader">
  <div className="question">{m.question}</div>

  <div className="badges">
    {m.restricted ? <span className="badge badgeWarn">Restricted</span> : null}
    <span className="badge badgeSoft">Ends {formatDate(m.endDate)}</span>
  </div>
</div>

<div className="outcomes">
  <div className="outcomeLine">
    <span className="outcomeName favored">{m.favoredOutcome}</span>
    <span className="outcomePct">{formatPct(m.maxProb)}</span>
  </div>

  <div className="outcomeLine">
    <span className="outcomeName underdog">{m.underdogOutcome}</span>
    <span className="outcomePct">{formatPct(m.minProb)}</span>
  </div>
</div>

<div className="metaRow">
  <div className="metaItem">
    <span className="metaLabel">Vol</span>
    <span className="metaValue">{formatCompact(m.volumeNum)}</span>
  </div>

  <div className="metaItem">
    <span className="metaLabel">Liq</span>
    <span className="metaValue">{formatCompact(m.liquidityNum)}</span>
  </div>

  <div className="metaItem metaLink" title={href}>
    <span className="metaLabel">Market</span>
    <span className="metaValue mono">{hrefDisplay}</span>
    <span className="metaArrow" aria-hidden>↗</span>
  </div>
</div>
          </a>
        );
})}
      </main>

      <footer className="footer">
        <div className="footerInner">
          <span className="muted">
            Data from Polymarket via your API route: <span className="mono">/api/markets</span>
          </span>
        </div>
      </footer>

      <style jsx>{`
      .cardHeader {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.question {
  font-size: 16px;
  font-weight: 650;
  line-height: 1.35;
  letter-spacing: -0.01em;
}

.badges {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.badge {
  font-size: 12px;
  padding: 6px 10px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.06);
  opacity: 0.9;
}

.badgeSoft {
  background: rgba(120, 160, 255, 0.10);
  border-color: rgba(120, 160, 255, 0.22);
}

.badgeWarn {
  background: rgba(255, 120, 140, 0.12);
  border-color: rgba(255, 120, 140, 0.25);
}

.outcomes {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.10);
  background: rgba(0, 0, 0, 0.18);
}

.outcomeLine {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 12px;
  align-items: center;
}

.outcomeName {
  font-size: 14px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.outcomePct {
  font-variant-numeric: tabular-nums;
  font-size: 14px;
  opacity: 0.9;
}

.favored {
  color: #6ee7ff;
}

.underdog {
  color: #ff9fb0;
}

.metaRow {
  display: grid;
  grid-template-columns: auto auto 1fr;
  gap: 10px;
  align-items: center;
}

.metaItem {
  display: inline-flex;
  align-items: baseline;
  gap: 8px;
  padding: 10px 10px;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.10);
  background: rgba(255, 255, 255, 0.04);
  min-width: 0;
}

.metaLabel {
  font-size: 12px;
  opacity: 0.65;
}

.metaValue {
  font-size: 13px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  min-width: 0;
}

.metaLink {
  justify-content: space-between;
  gap: 10px;
}

.metaArrow {
  opacity: 0.7;
}
        .shell {
          max-width: 1100px;
          margin: 0 auto;
          padding: 28px 18px 40px;
        }
        .header {
          display: flex;
          gap: 18px;
          align-items: flex-start;
          justify-content: space-between;
          margin-bottom: 18px;
        }
        .kicker {
          font-size: 12px;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          opacity: 0.7;
        }
        .title {
          font-size: 32px;
          line-height: 1.1;
          margin: 6px 0 8px;
        }
        .subtitle {
          margin: 0;
          opacity: 0.75;
          max-width: 62ch;
        }
        .status {
          display: flex;
          gap: 10px;
          align-items: center;
        }
        .pill {
          font-size: 12px;
          padding: 8px 10px;
          border-radius: 999px;
          border: 1px solid rgba(255, 255, 255, 0.16);
          background: rgba(255, 255, 255, 0.06);
        }
        .pillError {
          border-color: rgba(255, 80, 80, 0.35);
          background: rgba(255, 80, 80, 0.12);
        }
        .btn {
          border: 1px solid rgba(255, 255, 255, 0.18);
          background: rgba(255, 255, 255, 0.08);
          padding: 10px 12px;
          border-radius: 12px;
          cursor: pointer;
        }
        .btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .controls {
          display: flex;
          flex-wrap: wrap;
          gap: 12px;
          align-items: flex-end;
          padding: 14px;
          border-radius: 16px;
          border: 1px solid rgba(255, 255, 255, 0.14);
          background: rgba(255, 255, 255, 0.04);
          margin-bottom: 18px;
        }
        .control {
          display: flex;
          flex-direction: column;
          gap: 6px;
          min-width: 160px;
        }
        label {
          font-size: 12px;
          opacity: 0.75;
        }
        select,
        input {
          padding: 10px 12px;
          border-radius: 12px;
          border: 1px solid rgba(255, 255, 255, 0.14);
          background: rgba(0, 0, 0, 0.25);
          color: inherit;
          outline: none;
        }
        .toggle {
          display: flex;
          gap: 8px;
          align-items: center;
          padding: 10px 10px;
          border-radius: 12px;
          border: 1px solid rgba(255, 255, 255, 0.12);
          background: rgba(0, 0, 0, 0.18);
        }
        .toggle input {
          width: 16px;
          height: 16px;
        }

        .errorBox {
          border: 1px solid rgba(255, 80, 80, 0.35);
          background: rgba(255, 80, 80, 0.12);
          border-radius: 16px;
          padding: 14px;
          margin-bottom: 18px;
        }
        .errorTitle {
          font-weight: 600;
          margin-bottom: 6px;
        }
        .errorText {
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New",
            monospace;
          font-size: 12px;
          opacity: 0.9;
          margin-bottom: 8px;
        }
        .errorHint {
          font-size: 12px;
          opacity: 0.75;
        }

        .grid {
          display: grid;
          grid-template-columns: repeat(1, minmax(0, 1fr));
          gap: 12px;
        }
        @media (min-width: 780px) {
          .grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        .card {
          display: flex;
          flex-direction: column;
          gap: 14px;
          padding: 18px;
          border-radius: 18px;
          background: linear-gradient(
            145deg,
          rgba(25, 25, 35, 0.9),
          rgba(15, 15, 25, 0.9)
          );
            border: 1px solid rgba(255, 255, 255, 0.08);
            transition: all 0.2s ease;
            text-decoration: none;
            color: inherit;
            backdrop-filter: blur(8px);
  }

.card:hover {
  transform: translateY(-3px);
  border-color: rgba(120, 160, 255, 0.4);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.4);
}

        .cardTop {
          display: flex;
          gap: 10px;
          align-items: flex-start;
          justify-content: space-between;
          margin-bottom: 10px;
        }
        .q {
          font-size: 15px;
          line-height: 1.35;
          font-weight: 600;
        }
        .tag {
          font-size: 11px;
          padding: 6px 8px;
          border-radius: 999px;
          border: 1px solid rgba(255, 255, 255, 0.16);
          background: rgba(0, 0, 0, 0.25);
          opacity: 0.85;
          white-space: nowrap;
        }

        .row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 10px;
          margin-bottom: 10px;
        }

        .metric {
          border-radius: 14px;
          border: 1px solid rgba(255, 255, 255, 0.12);
          background: rgba(0, 0, 0, 0.18);
          padding: 10px 10px;
        }
        .metricLabel {
          font-size: 12px;
          opacity: 0.7;
          margin-bottom: 4px;
        }
        .metricValue {
          font-size: 14px;
          font-weight: 600;
          display: flex;
          gap: 8px;
          align-items: baseline;
        }

        .row3 {
          grid-template-columns: 1fr 1fr 1fr;
        }
        .chip {
          border-radius: 14px;
          border: 1px solid rgba(255, 255, 255, 0.12);
          background: rgba(0, 0, 0, 0.18);
          padding: 10px 10px;
        }
        .chipLabel {
          font-size: 12px;
          opacity: 0.7;
          margin-bottom: 4px;
        }
        .chipValue {
          font-size: 14px;
          font-weight: 600;
        }

        .foot {
          margin-top: 10px;
          display: flex;
          justify-content: space-between;
          gap: 10px;
          opacity: 0.7;
          font-size: 12px;
        }

        .muted {
          opacity: 0.7;
          font-weight: 500;
        }
        .mono {
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New",
            monospace;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          max-width: 44ch;
        }

        .footer {
          margin-top: 22px;
          padding-top: 16px;
          border-top: 1px solid rgba(255, 255, 255, 0.12);
          opacity: 0.8;
        }

        /* Dark, modern base */
        :global(html),
        :global(body) {
          background: radial-gradient(1200px 600px at 20% -10%, rgba(140, 180, 255, 0.25), transparent 60%),
            radial-gradient(900px 500px at 90% 10%, rgba(255, 160, 200, 0.16), transparent 55%),
            #0b0c10;
          color: #f2f3f5;
        }
      `}</style>
    </div>
  );
}
