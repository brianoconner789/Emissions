import { Module } from "@nestjs/common";
import { ScheduleModule } from "@nestjs/schedule";
import { LoggerModule } from "nestjs-pino";
import { DrizzleModule } from "./database/drizzle.module";
import { RedisModule } from "./redis/redis.module";
import { ObservabilityModule } from "./observability/observability.module";
import { SitesModule } from "./sites/sites.module";
import { IngestModule } from "./ingest/ingest.module";
import { MetricsModule } from "./metrics/metrics.module";
import { OutboxModule } from "./outbox/outbox.module";
import { HealthModule } from "./health/health.module";

@Module({
  imports: [
    LoggerModule.forRoot({
      pinoHttp: {
        transport:
          process.env.NODE_ENV === "development"
            ? { target: "pino-pretty", options: { singleLine: true } }
            : undefined,
      },
    }),
    ScheduleModule.forRoot(),
    DrizzleModule,
    RedisModule,
    ObservabilityModule,
    SitesModule,
    IngestModule,
    MetricsModule,
    OutboxModule,
    HealthModule,
  ],
})
export class AppModule {}
