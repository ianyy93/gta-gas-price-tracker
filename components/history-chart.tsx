"use client";

import { useEffect, useState, useTransition } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { formatDateLabel } from "@/lib/format";
import type { HistoryRange, PriceHistoryEntry } from "@/lib/types";

type ChartPoint = PriceHistoryEntry & {
  rollingAverage: number;
};

type HistoryResponse = {
  history: ChartPoint[];
  range: HistoryRange;
};

const RANGES: HistoryRange[] = [30, 60, 90];

export function HistoryChart({
  initialRange,
  initialHistory,
}: {
  initialRange: HistoryRange;
  initialHistory: ChartPoint[];
}) {
  const [range, setRange] = useState<HistoryRange>(initialRange);
  const [data, setData] = useState<ChartPoint[]>(initialHistory);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (range === initialRange) {
      return;
    }

    startTransition(async () => {
      const response = await fetch(`/api/history?range=${range}`);
      const payload = (await response.json()) as HistoryResponse;
      setData(payload.history);
    });
  }, [initialRange, range]);

  return (
    <section className="panel chart-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Historical Trend</p>
          <h2>Toronto pump prices</h2>
        </div>
        <div className="range-switcher">
          {RANGES.map((option) => (
            <button
              key={option}
              type="button"
              className={option === range ? "active" : ""}
              onClick={() => setRange(option)}
              disabled={isPending}
            >
              {option}D
            </button>
          ))}
        </div>
      </div>

      <div className="chart-shell">
        <ResponsiveContainer width="100%" height={320}>
          <LineChart
            data={data.map((entry) => ({
              ...entry,
              label: formatDateLabel(entry.date),
            }))}
            margin={{ top: 16, right: 4, bottom: 0, left: -24 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(13, 28, 53, 0.1)" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} />
            <YAxis tickLine={false} axisLine={false} domain={["dataMin - 2", "dataMax + 2"]} />
            <Tooltip
              contentStyle={{
                borderRadius: 18,
                border: "1px solid rgba(13, 28, 53, 0.12)",
                background: "rgba(255,255,255,0.96)",
              }}
            />
            <Legend />
            <Line
              type="monotone"
              dataKey="price"
              name="Daily price"
              stroke="#d84f2a"
              strokeWidth={3}
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="rollingAverage"
              name="7-day average"
              stroke="#143c76"
              strokeWidth={2}
              strokeDasharray="7 5"
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
