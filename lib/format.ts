const CANADA_TZ = "America/Toronto";

export function formatDateToIso(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: CANADA_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function formatDateLabel(isoDate: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: CANADA_TZ,
    month: "short",
    day: "numeric",
  }).format(new Date(`${isoDate}T12:00:00-04:00`));
}

export function formatTimestamp(timestamp: string | null): string {
  if (!timestamp) {
    return "Never";
  }

  return new Intl.DateTimeFormat("en-CA", {
    timeZone: CANADA_TZ,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(timestamp));
}

export function buildNotificationBody(change: number): string {
  if (change > 0) {
    return `Gas rising ${Math.abs(change)}¢ tomorrow`;
  }

  if (change < 0) {
    return `Gas dropping ${Math.abs(change)}¢ tonight`;
  }

  return "Gas price expected to hold steady tonight";
}

export function buildForecastBadge(change: number): string {
  if (change > 0) {
    return `↑ +${change.toFixed(0)}¢`;
  }

  if (change < 0) {
    return `↓ ${change.toFixed(0)}¢`;
  }

  return "→ 0¢";
}

export function calculateRollingAverage(values: number[], windowSize = 7): number[] {
  return values.map((_, index) => {
    const slice = values.slice(Math.max(0, index - windowSize + 1), index + 1);
    const total = slice.reduce((sum, value) => sum + value, 0);
    return Number((total / slice.length).toFixed(2));
  });
}
