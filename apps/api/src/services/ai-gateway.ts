import type { GenerateTurnInput, TurnResult } from "@ab/ai";

/** Everything the pipeline needs from the AI layer — injectable for tests. */
export interface AiGateway {
  generateTurn(input: GenerateTurnInput): Promise<TurnResult>;
}
