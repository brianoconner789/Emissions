import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Emissions Monitoring Dashboard",
  description: "Highwood Emissions Data Platform",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
