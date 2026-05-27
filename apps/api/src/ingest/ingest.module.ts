import { Module } from "@nestjs/common";
import { IngestController } from "./ingest.controller";
import { IngestBatchProcessor } from "./commands/ingest-batch.processor";

@Module({
  controllers: [IngestController],
  providers: [IngestBatchProcessor],
})
export class IngestModule {}
