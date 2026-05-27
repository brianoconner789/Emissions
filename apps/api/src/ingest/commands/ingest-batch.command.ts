import { IngestBatchInput } from "@emissions/shared";

export class IngestBatchCommand {
  constructor(
    public readonly idempotencyKey: string,
    public readonly body: IngestBatchInput,
    public readonly requestHash: string,
  ) {}
}
