export type ForecastDirection = "up" | "down" | "flat";

export type ForecastEvent = {
  id: string;
  change_cents: number;
  direction: ForecastDirection;
  effective_date: string;
  detected_at: string;
  raw_text: string;
  alert_sent: boolean;
};

export type PriceHistoryEntry = {
  id: string;
  date: string;
  price: number;
  change: number;
};

export type ScrapedForecast = Omit<ForecastEvent, "id" | "alert_sent">;

export type ScrapedHistoryRow = Omit<PriceHistoryEntry, "id">;

export type ScrapeResult = {
  forecast: ScrapedForecast | null;
  history: ScrapedHistoryRow[];
  source_url: string;
  scraped_at: string;
};

export type AppSettings = {
  alertsEnabled: boolean;
  minimumAlertChange: number;
  lastUpdated: string | null;
};

export type CurrentSnapshot = {
  latestPrice: PriceHistoryEntry | null;
  latestForecast: ForecastEvent | null;
  settings: AppSettings;
  lastScrapedAt: string | null;
};

export type HistoryRange = 30 | 60 | 90;
