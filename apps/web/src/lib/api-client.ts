import type { ApiResponse } from "@emissions/shared";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

export class ApiClientError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const json = (await res.json()) as ApiResponse<T>;

  if (!json.success) {
    throw new ApiClientError(
      json.error.code,
      json.error.message,
      json.error.details,
    );
  }

  return json.data;
}

export const api = {
  getSites: () => request<import("@emissions/shared").SiteDto[]>("/v1/sites"),

  createSite: (body: import("@emissions/shared").CreateSiteInput) =>
    request<import("@emissions/shared").SiteDto>("/v1/sites", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  getMetrics: (siteId: string) =>
    request<import("@emissions/shared").SiteMetricsDto>(
      `/v1/sites/${siteId}/metrics`,
    ),

  ingest: (
    body: import("@emissions/shared").IngestBatchInput,
    idempotencyKey: string,
  ) =>
    request<import("@emissions/shared").IngestResultDto>("/v1/ingest", {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: JSON.stringify(body),
    }),
};
