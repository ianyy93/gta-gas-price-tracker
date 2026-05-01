import { getCloudflareContext } from "@opennextjs/cloudflare";

import { parseForecastText, parseHistoricalTable } from "@/lib/parser";
import type { ScrapeResult } from "@/lib/types";

const CITYNEWS_URL = "https://toronto.citynews.ca/toronto-gta-gas-prices/";

export async function scrapeGasPrices(): Promise<ScrapeResult> {
  const [{ launch }, browserBinding] = await Promise.all([loadCloudflarePlaywright(), getBrowserBinding()]);

  const browser = await launch(browserBinding);
  const page = await browser.newPage();

  try {
    await page.goto(CITYNEWS_URL, {
      waitUntil: "domcontentloaded",
      timeout: 45_000,
    });

    await page.waitForLoadState("networkidle", { timeout: 20_000 }).catch(() => {
      console.warn("[scraper] Network never reached idle, proceeding with DOM content.");
    });

    const pageText = await page.evaluate(() => document.body.innerText);
    const topText = pageText.slice(0, 2000);

    const rawRows = await page.$$eval("table tr", (rows) =>
      rows.map((row) =>
        Array.from(row.querySelectorAll("th,td"))
          .map((cell) => cell.textContent?.trim() ?? "")
          .filter(Boolean),
      ),
    );

    const detectedAt = new Date();
    const forecast = parseForecastText(topText, detectedAt);
    const history = parseHistoricalTable(rawRows);

    console.info("[scraper] Parsed page", {
      forecast,
      historyRows: history.length,
      sampleRows: rawRows.slice(0, 5),
    });

    return {
      forecast,
      history,
      source_url: CITYNEWS_URL,
      scraped_at: detectedAt.toISOString(),
    };
  } catch (error) {
    console.error("[scraper] Failed to scrape CityNews", error);
    throw error;
  } finally {
    await page.close().catch(() => undefined);
    await browser.close().catch(() => undefined);
  }
}

async function getBrowserBinding() {
  const { env } = await getCloudflareContext({ async: true });

  if (env.BROWSER) {
    return env.BROWSER as Parameters<Awaited<typeof import("@cloudflare/playwright")>["launch"]>[0];
  }

  throw new Error(
    "Cloudflare Browser binding is unavailable. Run the scraper in Cloudflare preview/deploy where the BROWSER binding exists.",
  );
}

async function loadCloudflarePlaywright() {
  const dynamicImport = new Function("specifier", "return import(specifier);") as (
    specifier: string,
  ) => Promise<Awaited<typeof import("@cloudflare/playwright")>>;

  return dynamicImport("@cloudflare/playwright");
}
