import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { disableDeviceToken, getAppSettings, saveDeviceToken, updateAppSettings } from "@/lib/firestore";

const settingsSchema = z.object({
  alertsEnabled: z.boolean(),
  minimumAlertChange: z.number().int().min(0).max(20).optional(),
  token: z.string().optional(),
  disableToken: z.boolean().optional(),
});

export async function GET() {
  try {
    const settings = await getAppSettings();
    return NextResponse.json(settings);
  } catch (error) {
    console.error("[api/settings] Failed to load settings", error);
    return NextResponse.json({ error: "Failed to load settings." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = settingsSchema.parse(await request.json());
    const settings = await updateAppSettings({
      alertsEnabled: body.alertsEnabled,
      minimumAlertChange: body.minimumAlertChange,
    });

    if (body.token && body.disableToken) {
      await disableDeviceToken(body.token);
    } else if (body.token && body.alertsEnabled) {
      await saveDeviceToken(body.token);
    }

    return NextResponse.json(settings);
  } catch (error) {
    console.error("[api/settings] Failed to save settings", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.flatten() }, { status: 400 });
    }

    return NextResponse.json({ error: "Failed to save settings." }, { status: 500 });
  }
}
