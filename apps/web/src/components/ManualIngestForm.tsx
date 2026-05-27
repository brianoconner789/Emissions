"use client";

import { useCallback, useState } from "react";
import useSWR from "swr";
import { api, ApiClientError } from "@/lib/api-client";
import type { IngestBatchInput, IngestResultDto, SiteDto } from "@emissions/shared";

type ReadingRow = {
  source_reading_id: string;
  methane_ppm: string;
  recorded_at: string;
};

const PENDING_KEY = "emissions:pendingIngest";

type PendingIngest = {
  idempotencyKey: string;
  body: IngestBatchInput;
};

function emptyReading(): ReadingRow {
  return {
    source_reading_id: `reading-${crypto.randomUUID().slice(0, 8)}`,
    methane_ppm: "10",
    recorded_at: new Date().toISOString(),
  };
}

export function ManualIngestForm({ onSuccess }: { onSuccess?: () => void }) {
  const { data: sites } = useSWR<SiteDto[]>("sites", () => api.getSites());
  const [siteId, setSiteId] = useState("");
  const [readings, setReadings] = useState<ReadingRow[]>([emptyReading()]);
  const [pending, setPending] = useState<PendingIngest | null>(null);
  const [result, setResult] = useState<IngestResultDto | null>(null);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const buildBody = useCallback((): IngestBatchInput => {
    if (!siteId) throw new Error("Select a site");
    return {
      site_id: siteId,
      readings: readings.map((r) => ({
        source_reading_id: r.source_reading_id,
        methane_ppm: parseFloat(r.methane_ppm),
        recorded_at: r.recorded_at,
      })),
    };
  }, [siteId, readings]);

  const submit = async (reusePending: boolean) => {
    setError(null);
    setResult(null);
    setSubmitting(true);

    try {
      const body = buildBody();
      let idempotencyKey: string;
      let payload = body;

      if (reusePending && pending) {
        idempotencyKey = pending.idempotencyKey;
        payload = pending.body;
      } else {
        idempotencyKey = crypto.randomUUID();
        const record: PendingIngest = { idempotencyKey, body };
        setPending(record);
        sessionStorage.setItem(PENDING_KEY, JSON.stringify(record));
      }

      const data = await api.ingest(payload, idempotencyKey);
      setResult(data);
      sessionStorage.removeItem(PENDING_KEY);
      setPending(null);
      onSuccess?.();
    } catch (err) {
      const apiErr =
        err instanceof ApiClientError
          ? err
          : new ApiClientError("UNKNOWN", (err as Error).message);
      setError(apiErr);

      const stored = sessionStorage.getItem(PENDING_KEY);
      if (stored) {
        setPending(JSON.parse(stored) as PendingIngest);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const simulateTimeout = async () => {
    setError(null);
    setResult(null);
    setSubmitting(true);

    try {
      const body = buildBody();
      const idempotencyKey = crypto.randomUUID();
      const record: PendingIngest = { idempotencyKey, body };
      setPending(record);
      sessionStorage.setItem(PENDING_KEY, JSON.stringify(record));

      const controller = new AbortController();
      setTimeout(() => controller.abort(), 50);

      await fetch(
        `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000"}/v1/ingest`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": idempotencyKey,
          },
          body: JSON.stringify(body),
          signal: controller.signal,
        },
      );
    } catch {
      setError(
        new ApiClientError(
          "NETWORK_TIMEOUT",
          "Request timed out (simulated). Use Retry (safe) — the same Idempotency-Key prevents double-counting.",
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const addRow = () => setReadings((r) => [...r, emptyReading()]);

  const updateRow = (index: number, field: keyof ReadingRow, value: string) => {
    setReadings((rows) =>
      rows.map((row, i) => (i === index ? { ...row, [field]: value } : row)),
    );
  };

  const removeRow = (index: number) => {
    setReadings((rows) => rows.filter((_, i) => i !== index));
  };

  return (
    <div>
      {error && (
        <div className="alert alert-error">
          <strong>{error.code}</strong>: {error.message}
        </div>
      )}

      {result && (
        <div className="alert alert-success">
          Ingested {result.inserted_count} of {result.received_count} readings
          (skipped {result.skipped_count}). New total:{" "}
          {Number(result.total_emissions_to_date).toLocaleString()}
        </div>
      )}

      {pending && !result && (
        <div className="alert alert-info">
          Pending ingest with Idempotency-Key:{" "}
          <code>{pending.idempotencyKey.slice(0, 8)}…</code> — use Retry (safe)
          after a timeout or error.
        </div>
      )}

      <label htmlFor="site">Site</label>
      <select
        id="site"
        value={siteId}
        onChange={(e) => setSiteId(e.target.value)}
      >
        <option value="">Select a site…</option>
        {sites?.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>

      <h3 style={{ fontSize: "0.95rem", margin: "0 0 0.75rem" }}>Readings</h3>
      {readings.map((row, index) => (
        <ReadingRowFields
          key={index}
          index={index}
          row={row}
          onUpdate={updateRow}
          onRemove={removeRow}
          canRemove={readings.length > 1}
        />
      ))}

      <button type="button" className="btn-secondary" onClick={addRow}>
        Add reading
      </button>

      <div className="form-actions">
        <button
          type="button"
          className="btn-primary"
          disabled={submitting || !siteId}
          onClick={() => submit(false)}
        >
          Submit ingest
        </button>
        <button
          type="button"
          className="btn-secondary"
          disabled={submitting || !pending}
          onClick={() => submit(true)}
        >
          Retry (safe)
        </button>
        <button
          type="button"
          className="btn-secondary"
          disabled={submitting || !siteId}
          onClick={simulateTimeout}
        >
          Simulate timeout
        </button>
        <button
          type="button"
          className="btn-danger"
          disabled={submitting}
          onClick={() => {
            setPending(null);
            setError(null);
            setResult(null);
            sessionStorage.removeItem(PENDING_KEY);
          }}
        >
          New submission
        </button>
      </div>
    </div>
  );
}

function ReadingRowFields({
  index,
  row,
  onUpdate,
  onRemove,
  canRemove,
}: {
  index: number;
  row: ReadingRow;
  onUpdate: (index: number, field: keyof ReadingRow, value: string) => void;
  onRemove: (index: number) => void;
  canRemove: boolean;
}) {
  return (
    <div className="form-row">
      <div>
        <label>Source ID</label>
        <input
          value={row.source_reading_id}
          onChange={(e) => onUpdate(index, "source_reading_id", e.target.value)}
        />
      </div>
      <div>
        <label>Methane (ppm)</label>
        <input
          type="number"
          min="0"
          step="0.01"
          value={row.methane_ppm}
          onChange={(e) => onUpdate(index, "methane_ppm", e.target.value)}
        />
      </div>
      <div>
        <label>Recorded at</label>
        <input
          type="datetime-local"
          value={row.recorded_at.slice(0, 16)}
          onChange={(e) =>
            onUpdate(index, "recorded_at", new Date(e.target.value).toISOString())
          }
        />
      </div>
      <button
        type="button"
        className="btn-secondary"
        onClick={() => onRemove(index)}
        disabled={!canRemove}
        style={{ marginBottom: "0.75rem" }}
      >
        Remove
      </button>
    </div>
  );
}
