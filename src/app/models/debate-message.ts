import { DebateMessageType } from "./debate-message-type";
import { DebatePartyId } from "./debate-party-id";

export interface DebateMessage {
  partyId: DebatePartyId;
  content: string;
  round: number;
  messageType: DebateMessageType;
  timestamp: Date;
}