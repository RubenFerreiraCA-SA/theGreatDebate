import { DebateParty } from "./debate-party";

export interface DebateApiResponse {
  partyId: DebateParty['id'];
  response: string;
  timestamp: Date;
}