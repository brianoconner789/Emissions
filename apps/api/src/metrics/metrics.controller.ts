import { Controller, Get, Param } from "@nestjs/common";
import { MetricsService } from "./metrics.service";

@Controller("v1/sites")
export class MetricsController {
  constructor(private readonly metricsService: MetricsService) {}

  @Get(":id/metrics")
  getMetrics(@Param("id") id: string) {
    return this.metricsService.getSiteMetrics(id);
  }
}
