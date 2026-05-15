export interface DebateResponse {
  question: string;
  response: string;
  messages: DebateDisplayMessage[];
  timestamp: Date;
}