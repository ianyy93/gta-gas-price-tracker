import { Dashboard } from "@/components/dashboard";
import { calculateRollingAverage } from "@/lib/format";
import { getCurrentSnapshot, getPriceHistory } from "@/lib/firestore";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [snapshot, history] = await Promise.all([getCurrentSnapshot(), getPriceHistory(30)]);
  const rollingAverage = calculateRollingAverage(history.map((entry) => entry.price));

  return (
    <Dashboard
      latestPrice={snapshot.latestPrice}
      latestForecast={snapshot.latestForecast}
      settings={snapshot.settings}
      history={history.map((entry, index) => ({
        ...entry,
        rollingAverage: rollingAverage[index],
      }))}
    />
  );
}
