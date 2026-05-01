"use client";

import { useState } from "react";

import { requestPushToken } from "@/lib/firebase-client";
import type { AppSettings } from "@/lib/types";

export function SettingsPanel({ initialSettings }: { initialSettings: AppSettings }) {
  const [alertsEnabled, setAlertsEnabled] = useState(initialSettings.alertsEnabled);
  const [minimumAlertChange, setMinimumAlertChange] = useState(initialSettings.minimumAlertChange);
  const [status, setStatus] = useState<string>("Push alerts are quiet until a new forecast arrives.");

  async function handleToggle(nextValue: boolean) {
    setAlertsEnabled(nextValue);
    setStatus("Updating alert preferences...");

    try {
      let token: string | undefined;

      if (nextValue) {
        const permission = await Notification.requestPermission();

        if (permission !== "granted") {
          throw new Error("Browser notification permission was not granted.");
        }

        token = (await requestPushToken()) ?? undefined;
      }

      const response = await fetch("/api/settings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          alertsEnabled: nextValue,
          minimumAlertChange,
          token,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to update settings.");
      }

      setStatus(nextValue ? "Alerts armed. You will only get new forecast changes." : "Alerts paused.");
    } catch (error) {
      setAlertsEnabled(!nextValue);
      setStatus(error instanceof Error ? error.message : "Failed to update notifications.");
    }
  }

  async function handleThresholdChange(nextValue: number) {
    setMinimumAlertChange(nextValue);
    setStatus("Saving threshold...");

    try {
      const response = await fetch("/api/settings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          alertsEnabled,
          minimumAlertChange: nextValue,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to save threshold.");
      }

      setStatus(nextValue === 0 ? "Any new forecast can trigger an alert." : `Only moves of ${nextValue}¢ or more will alert.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Failed to save threshold.");
    }
  }

  return (
    <section className="panel settings-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Settings</p>
          <h2>Low-noise alert controls</h2>
        </div>
      </div>

      <div className="settings-grid">
        <label className="toggle-card">
          <div>
            <span className="setting-label">Forecast push alerts</span>
            <p>Send only when the newest stored forecast changes.</p>
          </div>
          <input
            type="checkbox"
            checked={alertsEnabled}
            onChange={(event) => handleToggle(event.target.checked)}
          />
        </label>

        <label className="threshold-card">
          <span className="setting-label">Alert threshold</span>
          <select
            value={minimumAlertChange}
            onChange={(event) => handleThresholdChange(Number(event.target.value))}
          >
            <option value={0}>Any change</option>
            <option value={3}>3 cents or more</option>
            <option value={5}>5 cents or more</option>
          </select>
        </label>
      </div>

      <p className="settings-status">{status}</p>
    </section>
  );
}
