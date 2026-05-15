import { DebatePartyId } from "./debate-party-id";
import { DebateProvider } from "./debate-provider";

export interface DebateParty {
  id: Exclude<DebatePartyId, 'user'>;
  name: string;
  displayName: string;
  provider: DebateProvider;
  model: string;
  temperature: number;
  systemPrompt: string;
}

