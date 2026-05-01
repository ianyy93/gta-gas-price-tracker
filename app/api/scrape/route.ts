import { NextRequest, NextResponse } from "next/server";

import { runScrapeJob } from "@/lib/scrape-job";

export async function POST(request: NextRequest) {
  try {
    assertAuthorized(request);
    const result = await runScrapeJob();
    return NextResponse.json(result);
  } catch (error) {
    console.error("[api/scrape] Scrape failed", error);

    const message = error instanceof Error ? error.message : "Failed to scrape gas prices.";
    const status = message.includes("Unauthorized") ? 401 : 500;

    return NextResponse.json({ error: message }, { status });
  }
}

function assertAuthorized(request: NextRequest) {
  const configuredSecret = process.env.SCRAPE_SECRET;

  if (!configuredSecret) {
    return;
  }

  const authHeader = request.headers.get("authorization");
  const token = authHeader?.replace(/^Bearer\s+/i, "");

  if (token !== configuredSecret) {
    throw new Error("Unauthorized scrape request.");
  }
}
