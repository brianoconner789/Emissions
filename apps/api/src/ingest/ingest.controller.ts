import {
  Body,
  Controller,
  Headers,
  Post,
  BadRequestException,
  HttpCode,
  HttpStatus,
} from "@nestjs/common";
import {
  ingestBatchSchema,
  IngestBatchInput,
} from "@emissions/shared";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe";
import { hashRequestBody } from "../common/utils/hash";
import { IngestBatchCommand } from "./commands/ingest-batch.command";
import { IngestBatchProcessor } from "./commands/ingest-batch.processor";

@Controller("v1/ingest")
export class IngestController {
  constructor(private readonly processor: IngestBatchProcessor) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  ingest(
    @Headers("idempotency-key") idempotencyKey: string | undefined,
    @Body(new ZodValidationPipe(ingestBatchSchema)) body: IngestBatchInput,
  ) {
    if (!idempotencyKey?.trim()) {
      throw new BadRequestException(
        "Idempotency-Key header is required for ingest requests",
      );
    }

    const requestHash = hashRequestBody(body);
    const command = new IngestBatchCommand(
      idempotencyKey.trim(),
      body,
      requestHash,
    );

    return this.processor.execute(command);
  }
}
