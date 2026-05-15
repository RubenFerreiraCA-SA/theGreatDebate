import { DebateDisplayMessage } from "./debate-message-display";

export interface DebateResponse {
  question: string;
  response: string;
  messages: DebateDisplayMessage[];
  timestamp: Date;
}