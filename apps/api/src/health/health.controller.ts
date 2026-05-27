import { Controller, Get, Res } from "@nestjs/common";
import { Response } from "express";
import { ObservabilityService } from "../observability/observability.service";

@Controller("v1")
export class HealthController {
  constructor(private readonly observability: ObservabilityService) {}

  @Get("health")
  health() {
    return { status: "ok", timestamp: new Date().toISOString() };
  }

  @Get("metrics")
  metricsText(@Res() res: Response) {
    res
      .setHeader("Content-Type", "text/plain; version=0.0.4")
      .send(this.observability.toPrometheusText());
  }

  @Get("metrics/json")
  metricsJson() {
    return this.observability.getMetrics();
  }
}
