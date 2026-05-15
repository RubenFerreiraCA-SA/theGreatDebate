export interface DebateParty {
  id: Exclude<DebatePartyId, 'user'>;
  name: string;
  displayName: string;
  provider: DebateProvider;
  model: string;
  temperature: number;
  systemPrompt: string;
}

