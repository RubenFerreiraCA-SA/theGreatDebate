export interface DebateApiRequest {
  party: DebateParty;
  question: string;
  messages: DebateMessage[];
}