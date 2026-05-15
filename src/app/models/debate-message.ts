export interface DebateMessage {
  partyId: DebatePartyId;
  content: string;
  round: number;
  messageType: DebateMessageType;
  timestamp: Date;
}