import "server-only";

import { createHash } from "node:crypto";

import { formatDateToIso } from "@/lib/format";
import { getFirebaseProjectId, getGoogleAccessToken } from "@/lib/google-auth";
import type {
  AppSettings,
  CurrentSnapshot,
  ForecastEvent,
  PriceHistoryEntry,
  ScrapedForecast,
  ScrapedHistoryRow,
} from "@/lib/types";

const SETTINGS_PATH = "app_settings/default";

type FirestoreValue =
  | string
  | number
  | boolean
  | null
  | FirestoreValue[]
  | { [key: string]: FirestoreValue };

type FirestoreDocument = {
  name: string;
  fields?: Record<string, unknown>;
};

export async function getCurrentSnapshot(): Promise<CurrentSnapshot> {
  const [latestPrice, latestForecast, settings] = await Promise.all([
    getLatestPrice(),
    getLatestForecast(),
    getAppSettings(),
  ]);

  return {
    latestPrice,
    latestForecast,
    settings,
    lastScrapedAt: latestForecast?.detected_at ?? latestPrice?.date ?? null,
  };
}

export async function getLatestPrice(): Promise<PriceHistoryEntry | null> {
  const documents = await runOrderedQuery("price_history", "date", "DESCENDING", 1);
  return documents[0] ? mapPriceHistory(documents[0]) : null;
}

export async function getPriceHistory(limit = 30): Promise<PriceHistoryEntry[]> {
  const documents = await runOrderedQuery("price_history", "date", "DESCENDING", limit);

  return documents
    .map(mapPriceHistory)
    .sort((left, right) => left.date.localeCompare(right.date));
}

export async function getLatestForecast(): Promise<ForecastEvent | null> {
  const documents = await runOrderedQuery("forecast_events", "detected_at", "DESCENDING", 1);
  return documents[0] ? mapForecastEvent(documents[0]) : null;
}

export async function saveForecastEvent(forecast: ScrapedForecast, alertSent: boolean): Promise<ForecastEvent> {
  const id = `${forecast.effective_date}_${forecast.change_cents}_${forecast.detected_at}`;

  await patchDocument(`forecast_events/${id}`, {
    change_cents: forecast.change_cents,
    direction: forecast.direction,
    effective_date: forecast.effective_date,
    detected_at: forecast.detected_at,
    raw_text: forecast.raw_text,
    alert_sent: alertSent,
  });

  return {
    id,
    ...forecast,
    alert_sent: alertSent,
  };
}

export async function upsertPriceHistory(rows: ScrapedHistoryRow[]): Promise<void> {
  await Promise.all(
    rows.map((row) =>
      patchDocument(`price_history/${row.date}`, {
        date: row.date,
        price: row.price,
        change: row.change,
      }),
    ),
  );
}

export async function getAppSettings(): Promise<AppSettings> {
  const document = await getDocument(SETTINGS_PATH);

  if (!document?.fields) {
    return {
      alertsEnabled: true,
      minimumAlertChange: 0,
      lastUpdated: null,
    };
  }

  const fields = decodeFields(document.fields);

  return {
    alertsEnabled: Boolean(fields.alertsEnabled ?? true),
    minimumAlertChange: Number(fields.minimumAlertChange ?? 0),
    lastUpdated: typeof fields.lastUpdated === "string" ? fields.lastUpdated : null,
  };
}

export async function updateAppSettings(nextSettings: Partial<AppSettings>): Promise<AppSettings> {
  const current = await getAppSettings();
  const merged: AppSettings = {
    alertsEnabled: nextSettings.alertsEnabled ?? current.alertsEnabled,
    minimumAlertChange: nextSettings.minimumAlertChange ?? current.minimumAlertChange,
    lastUpdated: new Date().toISOString(),
  };

  await patchDocument(SETTINGS_PATH, merged);
  return merged;
}

export async function saveDeviceToken(token: string): Promise<void> {
  const tokenId = createHash("sha256").update(token).digest("hex");
  await patchDocument(`device_tokens/${tokenId}`, {
    token,
    enabled: true,
    updatedAt: new Date().toISOString(),
  });
}

export async function disableDeviceToken(token: string): Promise<void> {
  const tokenId = createHash("sha256").update(token).digest("hex");
  await patchDocument(`device_tokens/${tokenId}`, {
    token,
    enabled: false,
    updatedAt: new Date().toISOString(),
  });
}

export async function listEnabledDeviceTokens(): Promise<string[]> {
  const documents = await runBooleanQuery("device_tokens", "enabled", true);
  return documents
    .map((document) => decodeFields(document.fields ?? {}))
    .map((fields) => fields.token)
    .filter((token): token is string => typeof token === "string");
}

export function shouldStoreNewForecast(
  latestStored: ForecastEvent | null,
  incoming: ScrapedForecast | null,
): incoming is ScrapedForecast {
  if (!incoming) {
    return false;
  }

  if (!latestStored) {
    return true;
  }

  return (
    latestStored.change_cents !== incoming.change_cents ||
    latestStored.effective_date !== incoming.effective_date
  );
}

export function createInitialHistoryFallback(): PriceHistoryEntry {
  const today = formatDateToIso(new Date());
  return {
    id: today,
    date: today,
    price: 0,
    change: 0,
  };
}

async function getDocument(documentPath: string): Promise<FirestoreDocument | null> {
  const accessToken = await getGoogleAccessToken();
  const projectId = getFirebaseProjectId();

  const response = await fetch(`${getFirestoreBaseUrl(projectId)}/${documentPath}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error(`Failed to fetch Firestore document ${documentPath}: ${await response.text()}`);
  }

  return (await response.json()) as FirestoreDocument;
}

async function patchDocument(documentPath: string, payload: Record<string, FirestoreValue>): Promise<void> {
  const accessToken = await getGoogleAccessToken();
  const projectId = getFirebaseProjectId();

  const response = await fetch(`${getFirestoreBaseUrl(projectId)}/${documentPath}`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      fields: encodeFields(payload),
    }),
  });

  if (!response.ok) {
    throw new Error(`Failed to patch Firestore document ${documentPath}: ${await response.text()}`);
  }
}

async function runOrderedQuery(
  collection: string,
  field: string,
  direction: "ASCENDING" | "DESCENDING",
  limit: number,
): Promise<FirestoreDocument[]> {
  return runQuery({
    from: [{ collectionId: collection }],
    orderBy: [{ field: { fieldPath: field }, direction }],
    limit,
  });
}

async function runBooleanQuery(
  collection: string,
  field: string,
  value: boolean,
): Promise<FirestoreDocument[]> {
  return runQuery({
    from: [{ collectionId: collection }],
    where: {
      fieldFilter: {
        field: { fieldPath: field },
        op: "EQUAL",
        value: { booleanValue: value },
      },
    },
  });
}

async function runQuery(structuredQuery: Record<string, unknown>): Promise<FirestoreDocument[]> {
  const accessToken = await getGoogleAccessToken();
  const projectId = getFirebaseProjectId();

  const response = await fetch(`${getFirestoreBaseUrl(projectId)}:runQuery`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ structuredQuery }),
  });

  if (!response.ok) {
    throw new Error(`Failed to run Firestore query: ${await response.text()}`);
  }

  const payload = (await response.json()) as Array<{ document?: FirestoreDocument }>;
  return payload.flatMap((entry) => (entry.document ? [entry.document] : []));
}

function getFirestoreBaseUrl(projectId: string): string {
  return `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents`;
}

function encodeFields(payload: Record<string, FirestoreValue>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(payload).map(([key, value]) => [key, encodeValue(value)]));
}

function encodeValue(value: FirestoreValue): Record<string, unknown> {
  if (value === null) {
    return { nullValue: null };
  }

  if (Array.isArray(value)) {
    return {
      arrayValue: {
        values: value.map((item) => encodeValue(item)),
      },
    };
  }

  switch (typeof value) {
    case "string":
      return { stringValue: value };
    case "boolean":
      return { booleanValue: value };
    case "number":
      return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
    case "object":
      return {
        mapValue: {
          fields: encodeFields(value),
        },
      };
    default:
      throw new Error(`Unsupported Firestore value type: ${typeof value}`);
  }
}

function decodeFields(fields: Record<string, unknown>): Record<string, FirestoreValue> {
  return Object.fromEntries(
    Object.entries(fields).map(([key, value]) => [key, decodeValue(value as Record<string, unknown>)]),
  );
}

function decodeValue(value: Record<string, unknown>): FirestoreValue {
  if ("stringValue" in value) {
    return String(value.stringValue);
  }

  if ("integerValue" in value) {
    return Number(value.integerValue);
  }

  if ("doubleValue" in value) {
    return Number(value.doubleValue);
  }

  if ("booleanValue" in value) {
    return Boolean(value.booleanValue);
  }

  if ("nullValue" in value) {
    return null;
  }

  if ("arrayValue" in value) {
    const arrayValue = value.arrayValue as { values?: Record<string, unknown>[] };
    return (arrayValue.values ?? []).map((entry) => decodeValue(entry));
  }

  if ("mapValue" in value) {
    const mapValue = value.mapValue as { fields?: Record<string, unknown> };
    return decodeFields(mapValue.fields ?? {});
  }

  return null;
}

function mapPriceHistory(document: FirestoreDocument): PriceHistoryEntry {
  const fields = decodeFields(document.fields ?? {});
  return {
    id: getDocumentId(document.name),
    date: String(fields.date),
    price: Number(fields.price),
    change: Number(fields.change),
  };
}

function mapForecastEvent(document: FirestoreDocument): ForecastEvent {
  const fields = decodeFields(document.fields ?? {});
  return {
    id: getDocumentId(document.name),
    change_cents: Number(fields.change_cents),
    direction: fields.direction as ForecastEvent["direction"],
    effective_date: String(fields.effective_date),
    detected_at: String(fields.detected_at),
    raw_text: String(fields.raw_text ?? ""),
    alert_sent: Boolean(fields.alert_sent),
  };
}

function getDocumentId(documentName: string): string {
  return documentName.split("/").at(-1) ?? documentName;
}
