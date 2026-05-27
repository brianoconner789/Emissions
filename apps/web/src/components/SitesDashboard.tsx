"use client";

import useSWR from "swr";
import { api } from "@/lib/api-client";
import type { SiteDto } from "@emissions/shared";

function complianceBadge(total: number, limit: number) {
  const pct = limit > 0 ? (total / limit) * 100 : 0;
  if (total > limit) {
    return <span className="badge badge-danger">Limit Exceeded</span>;
  }
  if (pct >= 80) {
    return <span className="badge badge-warn">Near Limit</span>;
  }
  return <span className="badge badge-ok">Within Limit</span>;
}

function utilizationBar(total: number, limit: number) {
  const pct = limit > 0 ? Math.min((total / limit) * 100, 100) : 0;
  const cls = total > limit ? "danger" : pct >= 80 ? "warn" : "";
  return (
    <div className="bar-track">
      <div className={`bar-fill ${cls}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

function formatNum(n: string | number) {
  return Number(n).toLocaleString(undefined, { maximumFractionDigits: 2 });
}

export function SitesDashboard() {
  const { data: sites, error, isLoading, mutate } = useSWR<SiteDto[]>(
    "sites",
    () => api.getSites(),
    { refreshInterval: 5000 },
  );

  if (isLoading) {
    return <p className="subtitle">Loading sites…</p>;
  }

  if (error) {
    return (
      <div className="alert alert-error">
        Failed to load sites: {(error as Error).message}
        <button
          type="button"
          onClick={() => mutate()}
          className="btn-secondary"
          style={{ marginLeft: 12 }}
        >
          Retry
        </button>
      </div>
    );
  }

  if (!sites?.length) {
    return (
      <p className="subtitle">
        No sites yet. Create one via the API or run the seed script.
      </p>
    );
  }

  return (
    <table>
      <thead>
        <tr>
          <th>Site</th>
          <th>Total Emissions</th>
          <th>Limit</th>
          <th>Utilization</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        {sites.map((site) => {
          const total = parseFloat(site.total_emissions_to_date);
          const limit = parseFloat(site.emission_limit);
          const pct = limit > 0 ? Math.round((total / limit) * 100) : 0;
          return (
            <tr key={site.id}>
              <td>
                <strong>{site.name}</strong>
                <br />
                <small style={{ color: "var(--muted)" }}>{site.id}</small>
              </td>
              <td>{formatNum(total)}</td>
              <td>{formatNum(limit)}</td>
              <td>
                {utilizationBar(total, limit)}
                <small style={{ marginLeft: 8 }}>{pct}%</small>
              </td>
              <td>{complianceBadge(total, limit)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
