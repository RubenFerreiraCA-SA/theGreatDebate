import { DebateMessage } from "./debate-message";

export interface DebateOrchestrationResponse {
  question: string;
  messages: DebateMessage[];
  finalAnswer: string;
  timestamp: Date;
}