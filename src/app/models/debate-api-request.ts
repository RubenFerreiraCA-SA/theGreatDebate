import { DebateMessage } from "./debate-message";
import { DebateParty } from "./debate-party";

export interface DebateApiRequest {
  party: DebateParty;
  question: string;
  messages: DebateMessage[];
  context?: {
    roundNumber?: number;
    previousSummary?: string;
  };
}