"use client";

import { useState } from "react";
import { SitesDashboard } from "@/components/SitesDashboard";
import { ManualIngestForm } from "@/components/ManualIngestForm";

export default function HomePage() {
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <main>
      <h1>Emissions Monitoring Dashboard</h1>
      <p className="subtitle">
        Real-time site totals with idempotent batch ingestion for field devices.
      </p>

      <section className="card">
        <h2>Sites overview</h2>
        <SitesDashboard key={refreshKey} />
      </section>

      <section className="card">
        <h2>Manual ingestion</h2>
        <ManualIngestForm onSuccess={() => setRefreshKey((k) => k + 1)} />
      </section>
    </main>
  );
}
