export interface DebateMessage {
  partyId: DebatePartyRole | 'user';
  content: string;
  round: number;
  timestamp: Date;
}