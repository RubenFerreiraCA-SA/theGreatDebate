/**
 * Core models for the debate orchestration system
 */

export interface DebateParty {
  id: string;
  name: string;
  provider: string;
  model: string;
  temperature: number;
  systemPrompt: string;
}

export interface DebateMessage {
  partyId: string;
  content: string;
  round: number;
  messageType?: 'question' | 'answer' | 'summary' | 'clarification';
  timestamp: Date;
}

export interface DebateApiRequest {
  party: DebateParty;
  question: string;
  messages: DebateMessage[];
  context?: {
    roundNumber?: number;
    previousSummary?: string;
    disagreements?: string[];
  };
}

export interface DebateApiResponse {
  partyId: string;
  response: string;
  timestamp: Date;
}

export interface RoundSummary {
  roundNumber: number;
  expertResponses: {
    expertId: string;
    expertName: string;
    response: string;
  }[];
  narratorSummary: string;
  consensusAreas: string[];
  disagreementAreas: string[];
  hasFullConsensus: boolean;
}

export interface DebateRound {
  roundNumber: number;
  promptQuestion: string;
  messages: DebateMessage[];
  summary?: RoundSummary;
}

export interface DebateSession {
  question: string;
  clarification: string;
  rounds: DebateRound[];
  finalConsensus: string;
  isComplete: boolean;
  timestamp: Date;
}
