import { buildForecastBadge, formatTimestamp } from "@/lib/format";
import type { AppSettings, ForecastEvent, PriceHistoryEntry } from "@/lib/types";

import { HistoryChart } from "@/components/history-chart";
import { SettingsPanel } from "@/components/settings-panel";

type HistoryPoint = PriceHistoryEntry & {
  rollingAverage: number;
};

export function Dashboard({
  latestPrice,
  latestForecast,
  history,
  settings,
}: {
  latestPrice: PriceHistoryEntry | null;
  latestForecast: ForecastEvent | null;
  history: HistoryPoint[];
  settings: AppSettings;
}) {
  const badge = latestForecast ? buildForecastBadge(latestForecast.change_cents) : "Awaiting forecast";

  return (
    <main className="page-shell">
      <section className="hero panel">
        <div className="hero-copy">
          <p className="eyebrow">GTA Gas Price Tracker</p>
          <h1>Stay ahead of the next pump move in Toronto and the GTA.</h1>
          <p className="hero-text">
            CityNews is scraped on a schedule, forecast changes are deduplicated before storage, and alerts only
            fire when the newest forecast truly changes.
          </p>
        </div>

        <div className="hero-grid">
          <article className="metric-card metric-primary">
            <span className="metric-label">Current average</span>
            <strong>{latestPrice ? `${latestPrice.price.toFixed(1)}¢` : "N/A"}</strong>
            <p>{latestPrice ? `Recorded for ${latestPrice.date}` : "No price history stored yet."}</p>
          </article>

          <article className="metric-card">
            <span className="metric-label">Next expected move</span>
            <strong>{badge}</strong>
            <p>{latestForecast?.raw_text ?? "No forecast detected from CityNews yet."}</p>
          </article>

          <article className="metric-card">
            <span className="metric-label">Last updated</span>
            <strong>{formatTimestamp(latestForecast?.detected_at ?? null)}</strong>
            <p>Quiet alert mode is {settings.alertsEnabled ? "enabled" : "paused"}.</p>
          </article>
        </div>
      </section>

      <HistoryChart initialRange={30} initialHistory={history} />
      <SettingsPanel initialSettings={settings} />
    </main>
  );
}
