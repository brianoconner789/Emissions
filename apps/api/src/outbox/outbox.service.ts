import { Inject, Injectable, Logger } from "@nestjs/common";
import { eq } from "drizzle-orm";
import { DRIZZLE, DrizzleDB } from "../database/drizzle.module";
import { outboxEvents } from "../database/schema";

@Injectable()
export class OutboxService {
  private readonly logger = new Logger(OutboxService.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async publishPending(batchSize = 20) {
    const pending = await this.db
      .select()
      .from(outboxEvents)
      .where(eq(outboxEvents.status, "pending"))
      .limit(batchSize);

    for (const event of pending) {
      try {
        // Simulates downstream Alerting Service notification
        this.logger.log({
          event: "alerting.notify",
          eventType: event.eventType,
          aggregateId: event.aggregateId,
          payload: event.payload,
        });

        await this.db
          .update(outboxEvents)
          .set({
            status: "published",
            publishedAt: new Date(),
          })
          .where(eq(outboxEvents.id, event.id));
      } catch (err) {
        this.logger.error({
          event: "outbox.publish_failed",
          eventId: event.id,
          err,
        });
        await this.db
          .update(outboxEvents)
          .set({ status: "failed" })
          .where(eq(outboxEvents.id, event.id));
      }
    }

    return pending.length;
  }
}
