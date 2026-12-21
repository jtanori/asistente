import type { Classification, LeadField } from "@ab/core";
import type { GenerateReplyInput, ReplyResult } from "@ab/ai";

/** Everything the pipeline needs from the AI layer — injectable for tests. */
export interface AiGateway {
  classify(text: string, requiredLeadFields: LeadField[]): Promise<Classification>;
  generateReply(input: GenerateReplyInput): Promise<ReplyResult>;
}
