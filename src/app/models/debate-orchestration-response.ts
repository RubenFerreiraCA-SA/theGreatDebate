export interface DebateOrchestrationResponse {
  question: string;
  messages: DebateMessage[];
  finalAnswer: string;
  timestamp: Date;
}