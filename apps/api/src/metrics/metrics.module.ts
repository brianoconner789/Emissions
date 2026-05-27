import { Module } from "@nestjs/common";
import { MetricsController } from "./metrics.controller";
import { MetricsService } from "./metrics.service";
import { SitesModule } from "../sites/sites.module";

@Module({
  imports: [SitesModule],
  controllers: [MetricsController],
  providers: [MetricsService],
})
export class MetricsModule {}
