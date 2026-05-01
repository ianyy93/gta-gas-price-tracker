import { formatDateToIso } from "@/lib/format";
import type { ForecastDirection, ScrapedForecast, ScrapedHistoryRow } from "@/lib/types";

const FORECAST_PATTERNS = [
  {
    direction: "up" as const,
    regex: /expected to rise\s+(\d+(?:\.\d+)?)\s*cent/i,
    sign: 1,
  },
  {
    direction: "down" as const,
    regex: /expected to fall\s+(\d+(?:\.\d+)?)\s*cent/i,
    sign: -1,
  },
  {
    direction: "flat" as const,
    regex: /expected to remain unchanged/i,
    sign: 0,
  },
];

const EFFECTIVE_DATE_REGEX = /at\s+12:01am\s+on\s+([A-Za-z]+\s+\d{1,2},\s+\d{4})/i;

export function parseForecastText(rawText: string, detectedAt = new Date()): ScrapedForecast | null {
  const normalizedText = rawText.replace(/\s+/g, " ").trim();
  const matchedPattern = FORECAST_PATTERNS.find((pattern) => pattern.regex.test(normalizedText));

  if (!matchedPattern) {
    console.warn("[parser] No forecast pattern matched", { rawText: normalizedText.slice(0, 300) });
    return null;
  }

  const valueMatch = normalizedText.match(matchedPattern.regex);
  const rawChange = valueMatch?.[1] ? Number.parseFloat(valueMatch[1]) : 0;
  const change = matchedPattern.sign === 0 ? 0 : rawChange * matchedPattern.sign;
  const effectiveDateMatch = normalizedText.match(EFFECTIVE_DATE_REGEX);
  const effectiveDate = effectiveDateMatch
    ? parseDisplayDateToIso(effectiveDateMatch[1])
    : formatDateToIso(new Date(detectedAt.getTime() + 24 * 60 * 60 * 1000));

  return {
    change_cents: change,
    direction: matchedPattern.direction satisfies ForecastDirection,
    effective_date: effectiveDate,
    detected_at: detectedAt.toISOString(),
    raw_text: normalizedText,
  };
}

export function parseHistoricalTable(rawRows: string[][]): ScrapedHistoryRow[] {
  const parsedRows = rawRows
    .map((columns) => {
      if (columns.length < 3) {
        return null;
      }

      const [dateText, changeText, priceText] = columns.map((value) => value.trim());
      const date = tryParseHistoryDate(dateText);
      const change = tryParseChange(changeText);
      const price = tryParsePrice(priceText);

      if (!date || change === null || price === null) {
        return null;
      }

      return {
        date,
        change,
        price,
      };
    })
    .filter((row): row is ScrapedHistoryRow => Boolean(row))
    .sort((left, right) => left.date.localeCompare(right.date));

  console.info("[parser] Parsed historical rows", { rowCount: parsedRows.length });
  return parsedRows;
}

function tryParseHistoryDate(input: string): string | null {
  if (!/^[A-Za-z]+\s+\d{1,2},\s+\d{4}$/.test(input)) {
    return null;
  }

  return parseDisplayDateToIso(input);
}

function parseDisplayDateToIso(input: string): string {
  const parsedDate = new Date(`${input} 12:00:00 GMT-0400`);
  return formatDateToIso(parsedDate);
}

function tryParseChange(input: string): number | null {
  const normalized = input.trim().toLowerCase();

  if (normalized.includes("no change") || normalized.includes("remain unchanged")) {
    return 0;
  }

  const match = normalized.match(/([+-]?\d+(?:\.\d+)?)/);

  if (!match) {
    return null;
  }

  return Math.round(Number.parseFloat(match[1]));
}

function tryParsePrice(input: string): number | null {
  const match = input.match(/(\d+(?:\.\d+)?)/);

  if (!match) {
    return null;
  }

  return Number.parseFloat(match[1]);
}
