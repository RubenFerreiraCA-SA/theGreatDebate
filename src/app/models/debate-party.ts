export interface DebateParty {
  id: DebatePartyRole;
  name: string;
  provider: 'openai' | 'anthropic' | 'google';
  model: string;
  temperature: number;
  systemPrompt: string;
}
