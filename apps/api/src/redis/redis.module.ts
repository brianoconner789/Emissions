import { Global, Module, OnModuleDestroy, Inject } from "@nestjs/common";
import Redis from "ioredis";

export const REDIS = Symbol("REDIS");

@Global()
@Module({
  providers: [
    {
      provide: REDIS,
      useFactory: () => {
        const url =
          process.env.REDIS_URL ?? "redis://localhost:6379";
        const client = new Redis(url, {
          maxRetriesPerRequest: 1,
          lazyConnect: true,
        });
        client.connect().catch(() => {
          // Redis is optional — ingest falls back to DB-only idempotency
        });
        return client;
      },
    },
  ],
  exports: [REDIS],
})
export class RedisModule implements OnModuleDestroy {
  constructor(@Inject(REDIS) private readonly redis: Redis) {}

  async onModuleDestroy() {
    try {
      await this.redis.quit();
    } catch {
      // ignore
    }
  }
}
