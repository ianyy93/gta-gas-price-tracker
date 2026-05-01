import "server-only";

import { buildNotificationBody } from "@/lib/format";
import { getFirebaseProjectId, getGoogleAccessToken } from "@/lib/google-auth";

export async function sendForecastNotification(tokens: string[], change: number): Promise<void> {
  if (tokens.length === 0) {
    console.info("[notifications] No device tokens available, skipping push send.");
    return;
  }

  const accessToken = await getGoogleAccessToken();
  const projectId = getFirebaseProjectId();
  const body = buildNotificationBody(change);

  await Promise.all(
    tokens.map(async (token) => {
      const response = await fetch(
        `https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            message: {
              token,
              notification: {
                title: "GTA Gas Price Tracker",
                body,
              },
              data: {
                change_cents: String(change),
              },
              webpush: {
                fcmOptions: {
                  link: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
                },
              },
            },
          }),
        },
      );

      if (!response.ok) {
        const errorText = await response.text();
        console.error("[notifications] Failed to send push notification", { token, errorText });
      }
    }),
  );
}
