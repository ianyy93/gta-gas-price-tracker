import { NextRequest } from "next/server";

import { POST as scrapeRoutePost } from "@/app/api/scrape/route";

export async function POST(request: NextRequest) {
  return scrapeRoutePost(request);
}
