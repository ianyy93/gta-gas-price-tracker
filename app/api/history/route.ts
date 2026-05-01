import { NextRequest, NextResponse } from "next/server";

import { calculateRollingAverage } from "@/lib/format";
import { getPriceHistory } from "@/lib/firestore";

export async function GET(request: NextRequest) {
  try {
    const rangeParam = request.nextUrl.searchParams.get("range");
    const range = Number.parseInt(rangeParam ?? "30", 10);
    const safeRange = [30, 60, 90].includes(range) ? range : 30;
    const history = await getPriceHistory(safeRange);
    const rollingAverage = calculateRollingAverage(history.map((entry) => entry.price));

    return NextResponse.json({
      range: safeRange,
      history: history.map((entry, index) => ({
        ...entry,
        rollingAverage: rollingAverage[index],
      })),
    });
  } catch (error) {
    console.error("[api/history] Failed to load price history", error);
    return NextResponse.json({ error: "Failed to load price history." }, { status: 500 });
  }
}
