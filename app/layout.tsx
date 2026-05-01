import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "GTA Gas Price Tracker",
  description: "Track Toronto and GTA gas prices, forecasted changes, and low-noise alerts.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
