import { NextResponse } from "next/server";

import { getCurrentSnapshot } from "@/lib/firestore";

export async function GET() {
  try {
    const snapshot = await getCurrentSnapshot();
    return NextResponse.json(snapshot);
  } catch (error) {
    console.error("[api/current] Failed to load current snapshot", error);
    return NextResponse.json({ error: "Failed to load current snapshot." }, { status: 500 });
  }
}
