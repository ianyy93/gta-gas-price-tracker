import "server-only";

import { getAppSettings, getLatestForecast, listEnabledDeviceTokens, saveForecastEvent, shouldStoreNewForecast, upsertPriceHistory } from "@/lib/firestore";
import { sendForecastNotification } from "@/lib/notifications";
import { scrapeGasPrices } from "@/lib/scraper";

export async function runScrapeJob() {
  const scraped = await scrapeGasPrices();

  if (scraped.history.length === 0) {
    throw new Error("Scraper succeeded but no historical price rows were parsed.");
  }

  await upsertPriceHistory(scraped.history);

  const latestStoredForecast = await getLatestForecast();
  const settings = await getAppSettings();
  const isNewForecast = shouldStoreNewForecast(latestStoredForecast, scraped.forecast);

  let alertSent = false;

  if (isNewForecast && scraped.forecast) {
    const meetsThreshold = Math.abs(scraped.forecast.change_cents) >= settings.minimumAlertChange;
    const shouldAlert = settings.alertsEnabled && meetsThreshold;

    if (shouldAlert) {
      const tokens = await listEnabledDeviceTokens();
      await sendForecastNotification(tokens, scraped.forecast.change_cents);
      alertSent = true;
    }

    await saveForecastEvent(scraped.forecast, alertSent);
  }

  return {
    scrapedAt: scraped.scraped_at,
    storedHistoryRows: scraped.history.length,
    forecastDetected: scraped.forecast,
    alertSent,
    newForecastStored: isNewForecast,
  };
}
